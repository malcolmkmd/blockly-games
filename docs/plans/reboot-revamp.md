# Reboot revamp: easier, more interactive, and a weekly bonus for older learners

Status: proposal for Malcolm, 25 Dec 2026. Planning only. No code has changed.
Read with `design-language.md` (Signal & Paper), `term1-2027-plan.md`, and the mock `reboot-preview.html` (open it in Chrome at 1366×900).
Inputs: `appengine/reboot.html` and the bonus framework (`common/thinka_bonus.js`, `thinka_bonus.css`, `lessons/bonus-computer.js`, `build/test_bonus.js`, `thinka_metrics.js`, `build/class_store.py`, `class.js`) as of `origin/master` 96161fa8, then rechecked against the two later master commits **db8cb2a2** ("Ship the Term 1 Week 1 classroom slice") and **b420c6fe** ("Ship Term 1 Week 2 Firefly Veld mouse lessons and games"). PR #9's restyled `reboot.html` was read from the copy that used to sit in `docs/plans/reference/pr9/`. That copy has since been deleted from master; the source of truth is the branch `origin/cursor/thinka-visual-upgrade-32d1`. Tinka's outline is the last input.

> **Note on the recheck.** This planning worktree could not be fast-forwarded (no git access in this pass), so the files it holds are still the 96161fa8 versions. Two of them changed in db8cb2a2 / b420c6fe in ways this plan depends on: `thinka_bonus.js` now owns the exercise-done key (`exerciseKey(week)` → `'thinkaMetric_' + lessonId(week) + '_exercise'`, so `thinkaMetric_t1wN_exercise`), and the week ids moved to the term-scoped `t1wN` form. The plan below is written against that newer contract. Every rule that needs a lesson key goes through **one helper** (`RebootBonus.classTaskDone(week)`, §5.2) so a builder only has to point it at whatever master names the key. RB2 starts by rereading `thinka_bonus.js`, `thinka_metrics.js`, `lessons/outline.js` and `class_store.py` on current master and updating this section if anything else moved.

> Malcolm, 25 Dec 11:55: *"Revamp it, make it a bit easier (maybe just add more levels) and more interactive. Maybe for older kids a reboot level per week if they finish the class task."*

---

## 0. Summary

- **Same game, smaller steps.** Reboot's 10 acts stay as **10 chapters** with the same skills and story beats, but its 26 long tasks are split into **52 short "jobs"** of 45–120 seconds. Each job teaches one idea. The hub still counts 10 chapters (`reboot1`…`reboot10`), so the Term 1 targets "Reboot 1–4 / 4–7 / 8–10" keep their meaning.
- **Easier by default.** No countdown timers in normal play (timers move to an optional "Rush" ribbon). The health meter that drains goes away, and so does the 7-second "LET US TRY AGAIN" lock-out. Mistakes get a soft wobble, a Thinka Bot `bump → encourage`, and a hint ladder that ends in "Show me". Story text shrinks from a typewriter log to one-line speech chips.
- **More interactive.** Machines on a workbench with parts you actually touch. A live on-screen keyboard that lights up the keys you are holding (so Ctrl + Shift + Enter stops being a mystery). Seeded random content every attempt. Real choices (keep or bin, which job next, how the story ends). A **Workbench sandbox** with a "Make a job for a friend" mode.
- **Signal & Paper restyle in the Fix-it Depot world** (`data-world="depot"`, Night Shift ground with paper-card chrome), replacing the green CRT terminal. Thinka Bot is the guide, and PATCH and NANA become the two machines being repaired.
- **Weekly Depot Bonus for Grades 4–9.** After a child finishes that week's class task, a **Depot Bonus job** themed on the week's concept unlocks (W1 parts through W8 debugging). It plugs into `ThinkaBonus` as a second card next to "Keep going", writes only `thinkaBonus_t1wN` (XP 15, badges), never stars or score columns, and shows **Bonus** on the live board.
- **Fixes a live data bug.** Reboot opened from the hub today writes the Week 1 exercise metric (`thinkaMetric_w1_exercise`, or `thinkaMetric_t1w1_exercise` after the `t1wN` rename; §1.5), which overwrites a real lesson score. The revamp only reports lesson metrics when `?lesson=` is set.
- **Build: about 26 build-days** (14.5 for the revamp, 11.5 for the weekly bonus), mostly in February. Only 5 days fall in January: the bug fix, the bonus framework extension and the W1 bonus job. Later bonus jobs ship one week ahead of each class (§7).

---

## 1. What Reboot is today, and why it is hard or boring

### 1.1 The game in one paragraph
`appengine/reboot.html` (5,270 lines, about 180 KB) is "PROJECT REBOOT // P.A.T.C.H. OS v2.7": a green-on-black CRT terminal (`--green: #33ff33`, Courier New, scanlines, a rolling bright bar). You are a helper sent to switch off PATCH, the Helios building's computer, which does not want to be switched off. **Part 1** (acts I–IV, `TIMELINE_1`) ends in a choice: erase PATCH or save it to a drive. **Part 2** (acts V–X, `TIMELINE_2`) wakes NANA, a 1984 tape machine downstairs. Finishing all ten acts earns a printable certificate. Music is a synthesised D-minor score (`Music`, `REBOOT_BPM = 96`), and there is an Easy / Hard choice (`HARD_LIVES = 3`).

### 1.2 Every task today
The header comment promises "a 12–15 minute single-file … game". The title screen says "Part 1 takes about twenty minutes" (`titleScreen()`), and `startClock('20:00')` then `startClock('30:00')` set the clocks for Parts 1 and 2.

| Act | Task (`TASKS.*`) | What the child does | Timer (`time`) | How it fails |
|---|---|---|---|---|
| I Morning check | `connect` | Click CONNECT | — | — |
| | `calibrate` | Click **16** shrinking shapes (34–56px down to 26px) before each one fades (2.3s down to 1.15s) | 84s | 4 misses |
| | `quarantine` | Drag **10** files into a bin | 110s | timer |
| | `command1` | Type `run check --all`, `show report --now` | 90s | timer |
| II Something goes wrong | `leaks` | Click **10** drifting bubbles that speed up | 55s | 4 escape |
| | `popups` | Close **12** popups: green ones with X, red "RUNAWAY" ones only with Esc. A new one every 1.5s | 62s | 10 open at once |
| | `modalQuiz` | Mouse is locked out. Tab / Shift+Tab to an answer about PATCH's identity | 70s | timer |
| | `transcribe` | Retype two corrupted lines | 80s | timer |
| III Everything breaks | `pressureType` | Three lines, **13–15s each** | per line | each line |
| | `sectors` | Mouse off. Arrows + Space to fix 6 red cells on a 10×5 grid | 60s | timer |
| | `defrag` | Drag 6 blocks into 6 orange slots | 75s | timer |
| | `abortReset` | Esc three runaway programs before their bar fills (3.6s, then 3.2s, then 2.8s), then Ctrl+Enter | 65s | a bar fills |
| IV The big choice | `gauntlet` | Type 6 commands while clicking drifting PROC boxes. Five or more on screen drains health | 110s | timer |
| | `decision` | Tab to erase or save, then Ctrl+Shift+Enter | — | — |
| V Who turned this on? | `folders` | Double-click through folders, breadcrumb back, find 2 files | 100s | timer |
| | `multiSelect` | Click, Shift+click, Ctrl+click, then drag 6 files at once | 110s | timer |
| | `rename` | Enter to rename 2 files | 110s | timer |
| VI Make a backup | `clipboardDrill` | Ctrl+A, C, V, Z, V, S in order | 140s | timer |
| | `copyChosen` | Ctrl+click 3 tapes, copy, click the drive, paste, save | 140s | timer |
| VII The old manual | `scrollFind` | Scroll a 49-line manual to section 7, type `NANA-7741` | 140s | timer |
| | `findBox` | Use FIND for "pump", answer `12` | 120s | timer |
| VIII The keypad | `serials` | Type `7841-2209-0063`, `14/03/1984`, `08:45 and 21:30` | 150s | timer |
| | `password` | Type `tea#1984`, `Nana@Helios!`, `room_12 (knocking)` | 150s | timer |
| IX Fix the message | `fixText` | Edit three lines in place (Home, End, arrows, Backspace) | 160s | timer |
| X Both machines | `finalGauntlet` | Click a code, Ctrl+C, Ctrl+V, Enter, ×3, while popping NOISE boxes | 180s | timer |
| | `goodnight` | Ctrl+Shift+Enter | — | — |

That is **26 tasks in 10 acts**. Many are excellent skill drills: the drag code (`makeDraggable`) is forgiving, with overlap drops and a click-pick-up fallback, and the shortcut, file-browser and manual widgets are real teaching tools. The problems are in pacing, failure and presentation.

### 1.3 Why it is hard
1. **Almost everything is on a clock.** 21 of 26 tasks have a countdown (`runTimer`). The meter turns amber, then red, and the text shows tenths of a second (`left.toFixed(1) + 's'`). For a Grade 3–4 child on a sticky trackpad that is a stress meter, not a goal.
2. **Tasks are long and stack several new ideas at once.** `calibrate` asks for 16 hits. `popups` introduces "green = mouse, red = Esc" *and* spawns one every 1.5s *and* fails at 10 open. `multiSelect` needs click, Shift+click, Ctrl+click *and* a group drag in one go. `abortReset` teaches Esc under a 2.8–3.6s bar, then a two-key combo.
3. **Failure is a punishment screen.** `resync()` plays `Sfx.crash()` and a fail stinger, then shows a glitching "LET US TRY AGAIN" with a **7-second countdown** (`RESYNC_SECONDS = 7`) and restarts the whole task. `damage()` drains a HEALTH bar on every slip, and the screen shakes in Act III (`#crt.shake`, `shake-hard`). Design language §9.1 rules out shake and red on mistakes.
4. **Hard mode rewinds a whole act** (`outOfLives` → `i = actStart`), replaying every line of dialogue (sped up with `fastDialogue`).
5. **Modifier combos are invisible.** "Hold CTRL + SHIFT + ENTER" is shown as text chips (`HOT()`), but nothing shows which keys the computer thinks are held. A child pressing Enter alone just gets a buzz and a 380ms shake.
6. **Caps Lock and similar traps go undiagnosed.** `typingTask` colours wrong letters red, but never says *why* (Caps Lock on, a space at the end, a dash typed as an underscore).

### 1.4 Why it is boring
1. **Reading load.** Every act is a stream of typewriter lines in the side log (`say()`, 16ms per character with key-clack sounds). Many are ALL CAPS system lines ("SYS> JOB #4417 - SWITCH OFF PATCH SO IT CAN HAVE A CHECK-UP."). Part 1 has about 30 dialogue lines before the choice. For Grade 3–5 readers that is the slowest part of the game, and it sits between every task.
2. **Repetition of the verb.** Within one task the action is the same 10–16 times (16 clicks, 10 drags, 10 bubbles, 12 popups). The anti-repetition rule in the Term 1 plan (§b) says children get bored when the *verb* repeats.
3. **No variety between attempts.** Almost all content is fixed: the same file names, commands, codes (`D-4417`, `F-2209`), manual answers (`NANA-7741`, `12`) and folder tree (`DRIVE`). A retry, or a second child on the same laptop, sees exactly the same thing. Only target positions and which popups are red are random (`Math.random()`, unseeded).
4. **Chunks are too big for a 20-minute lesson.** One act takes 5–8 minutes. Progress is only saved when the *next* act card appears (`markActDone(currentAct)` in `runTimeline`), so a child who stops mid-act loses the act. In a 10-minute exercise slot, "Reboot 1–4" (Tinka, Gr 4 W8) cannot be finished.
5. **The look.** Green CRT, monospace, scanlines. It is a fun pastiche, but it reads "hacker movie", not Thinka. It ignores every Signal & Paper rule (paper cards, ink outlines, Ember signal, Andika text) and looks like a different product next to Firefly Pop and Maze.
6. **The emotional frame is heavy for younger players.** PATCH asks "If you switch me off tonight … am I still the same me?" (`modalQuiz`) and the Part 1 ending can be "The erase takes four seconds. PATCH says 'oh' one time …" (`showCelebration`). Seniors enjoy this. Grade 3s playing "Reboot 1–2" can find it sad.

### 1.5 Technical findings that matter for the plan
- **Lesson score overwrite (bug).** `noteRebootMetric_` calls `ThinkaMetrics.exerciseDone({week: ThinkaMetrics.lessonWeek() || 1, …})`. Opened from the hub with no `?lesson=`, the week is **1**, so finishing any act writes the **Week 1 exercise metric** and sets `thinkaLive` to `done` at act 10. At 96161fa8 that key is `thinkaMetric_w1_exercise` (the sequencing pilot, Term 1 plan §1 row 3). After the `t1wN` rename it is `thinkaMetric_t1w1_exercise`, the score for the real Week 1 classroom slice that shipped in db8cb2a2. Either way, free play in Reboot overwrites a child's real lesson score, and since Week 1 is now live in classrooms, the overwrite is more likely, not less. (Check on current master that Reboot's inline fallback and `ThinkaMetrics.exerciseDone` still default to week 1; if Reboot now reaches `exerciseDone` with `week: 0`, the same defaulting happens in `weekNum()`.) The stars also come from `actRestarts`, which only Hard mode increases, so Easy always reports 3★.
- **Progress keys.** `reboot1`…`reboot10` (one per act), plus `reboot_ending`, `reboot_part`, `reboot_name` and `reboot_music`. The hub counts 10 levels (`storageNames('reboot')` in `index/hub.js`) and clears the extras (`REBOOT_EXTRA_KEYS`). The catalog has `{"id": "reboot", "tracks": [{"name": "reboot", "levels": 10}]}`. `build/test_reboot.js` locks all of this down.
- **Single file by rule.** `test_reboot.js` asserts one `<script>`, one `<style>`, no `<script src>` and no stylesheet links. The class sync scripts are pulled in by a synchronous XHR + `eval` only over HTTP. PR #9 already loosened this rule to allow `common/thinka-fx.js/.css`, so a local shared file is acceptable.
- **Low-spec costs.** A full-screen scanline overlay (`#scanlines`, z-index 80) and a rolling bar that animates `top` (`@keyframes roll`) both run all the time. `startClock` runs a `requestAnimationFrame` loop forever just to update an `mm:ss` label. Bubbles and PROC boxes move by writing `style.left/top` every frame. Design language §16.1 rules out all of these (animate only transform and opacity, one rAF loop per page).
- **PR #9's restyle** (branch `origin/cursor/thinka-visual-upgrade-32d1`; the docs copy under `reference/pr9/` was removed from master) is a navy-and-yellow repaint of the same CSS variables plus `thinka-fx`. It changes no mechanics. Like the rest of PR #9's visuals, it is superseded by the tokens and should not be merged.
- **What is worth keeping as-is:** the `Sandbox` teardown class, `makeDraggable` (overlap drops, tap-carry), `createSelection` (click / Shift / Ctrl selection), `makeDocPanel` (a real scrollbar thumb, PageUp/PageDown/Home/End), `makeCopyDesk` and the clipboard tray, `typingTask` and `editTask`, the CTRL/CMD detection (`isMac`, tested), and the whole music engine (`REBOOT_MUSIC_PURE_START…END`, tested).

---

## 2. A gentler curve with many more, smaller levels

### 2.1 Shape
- **10 chapters = the 10 old acts**, same order and skills, so `reboot1`…`reboot10` and the Term 1 targets keep working. A chapter is done when its **core** jobs are done (optional jobs do not block).
- **52 jobs** in total, 3–7 per chapter. A job is **45–120 seconds**, teaches **one new idea**, and repeats its verb **3–6 times** (not 10–16). Eleven of the jobs are optional variety or "stretch" jobs, marked ◇ below.
- **Every job saves on finish** (`reboot_jobs`, §5.6), so stopping is never a loss.
- **A job map** (the level select, see the mock): each chapter is a bench on the depot floor, and its jobs are tickets joined by the Ember signal trace. Done tickets are stamped, the current one pulses, and locked ones are dashed outlines that still show their name.
- **Two-ticket choice at each chapter's midpoint:** after the first core job, the next two tickets unlock together and the child picks the order (Term 1 plan §b.5: agency is the cheapest anti-boredom tool).

### 2.2 The ladder
Band column: **G** = Gentle track (Grade 3–4), **S** = Standard (Grade 5–6), **F** = Fast lane (Grade 7–9, see §2.4). "Split from" names the old task the job was cut out of.

| # | Job | Goal (what the child does) | New idea | Split from | Band |
|---|---|---|---|---|---|
| **1** | **Morning check** (PATCH arrives at the depot) | | | | |
| 1.1 | Power up | Click the big power button on PATCH's panel | Click | `connect` | G S F |
| 1.2 | Tighten the bolts | Click 6 bolts that sit still (64px). Each one spins tight | Aim and click | `calibrate` | G S |
| 1.3 | Loose bolts ◇ | 8 bolts that wobble and slowly shrink. Misses cost nothing | Speed | `calibrate` | S F |
| 1.4 | One cable | A ghost hand demonstrates, then the child drags one plug into its socket (hold or click-click) | Press, hold, drag | `quarantine` | G S |
| 1.5 | Keep or bin | 6 parts: bugs (friendly beetles) go to the bin, good parts to the shelf | Drag to one of **two** targets | `quarantine` | G S F |
| 1.6 | First command | Type `run check` and press Enter (no timer) | Typing plus Enter | `command1` | G S F |
| **2** | **Something goes wrong** | | | | |
| 2.1 | Loose sparks | Catch 6 slow floating sparks. Ones that drift away come back | Moving targets | `leaks` | G S F |
| 2.2 | Close the notes | 5 popups. Click each X | Close a window | `popups` | G S |
| 2.3 | Stubborn notes | 4 locked popups that ignore the mouse. Press Esc | Esc | `popups` | G S F |
| 2.4 | Note storm ◇ | 8 mixed popups. A pile just slows things down; it never fails | Choose mouse or Esc | `popups` | S F |
| 2.5 | Tab down | Mouse switched off. Tab to option 3, Enter | Tab | `modalQuiz` | G S F |
| 2.6 | Shift+Tab up | Tab back up to option 1 | Shift + Tab | `modalQuiz` | G S F |
| 2.7 | Fix the label | Retype 2 smudged labels | Copy-typing | `transcribe` | G S |
| **3** | **Overheat** | | | | |
| 3.1 | Arrow walk | Steer the spanner to one cracked tile on a 5×3 grid | Arrow keys | `sectors` | G S F |
| 3.2 | Space to fix | Fix 3 cracked tiles with Space | Space | `sectors` | G S F |
| 3.3 | Sweep the board ◇ | 6 tiles on a 10×5 grid | Planning a route | `sectors` | S F |
| 3.4 | Numbered blocks | Drag 4 numbered blocks into slots **in order 1-2-3-4** | Order matters (links to W5) | `defrag` | G S F |
| 3.5 | Stop the spinners | Three runaway fans, each with a slow 8s bar. Esc stops one | Esc under gentle pressure | `abortReset` | G S |
| 3.6 | Restart combo | Hold Ctrl, press Enter. The on-screen keyboard shows both keys | Two-key combo | `abortReset` | G S F |
| 3.7 | Emergency words ◇ | 3 lines. "Rush" ribbon for finishing under the time | Typing under time (optional) | `pressureType` | S F |
| **4** | **The core** | | | | |
| 4.1 | Type and pop | 3 commands, with one slow drifting box at a time | Switching mouse and keys | `gauntlet` | G S F |
| 4.2 | Big test ◇ | 6 commands, boxes every 2.5s, nothing drains | Multitasking | `gauntlet` | S F |
| 4.3 | Your choice | Tab to "Repair in place" or "Back up first", then Ctrl+Shift+Enter (§3.5) | Three-key combo | `decision` | G S F |
| **5** | **NANA's drive** | | | | |
| 5.1 | Open a folder | Double-click one folder | Double-click | `folders` | G S F |
| 5.2 | Back out | Click the path to go back up | Breadcrumb | `folders` | G S F |
| 5.3 | Find the files | Find 2 files in a generated tree | Navigating | `folders` | G S F |
| 5.4 | Take a run | Click the first file, Shift+click the last | Shift + click | `multiSelect` | S F |
| 5.5 | Add one more | Ctrl+click to add one file to a selection | Ctrl + click | `multiSelect` | S F |
| 5.6 | Move them all ◇ | Select 6 and drag them in one go | Group drag | `multiSelect` | S F |
| 5.7 | Rename | Pick a file, press F2 (or Enter), type a name | Rename | `rename` | G S F |
| **6** | **Make a backup** | | | | |
| 6.1 | Select all | Ctrl+A | Ctrl + A | `clipboardDrill` | G S F |
| 6.2 | Copy and paste | Ctrl+C, click the safe drive, Ctrl+V | Clipboard | `clipboardDrill` | G S F |
| 6.3 | Undo | NANA changes her mind: Ctrl+Z | Undo | `clipboardDrill` | G S F |
| 6.4 | Save | Ctrl+S | Save | `clipboardDrill` | S F |
| 6.5 | Just the tapes ◇ | Ctrl+click 3 of 6, copy, paste, save, with no checklist | Putting it together | `copyChosen` | S F |
| **7** | **The old manual** | | | | |
| 7.1 | Wheel down | Scroll to a highlighted section with the wheel or two fingers | Scrolling | `scrollFind` | G S F |
| 7.2 | Grab the bar | Drag the scrollbar thumb | Scrollbar | `scrollFind` | S F |
| 7.3 | Jump keys ◇ | Page Down and End | Page keys | `scrollFind` | S F |
| 7.4 | Find it | Ctrl+F opens FIND, then look up a word | Find | `findBox` | G S F |
| 7.5 | Look it up | Answer a question drawn from a pool of 8 | Reading for an answer | `findBox` | S F |
| **8** | **The keypad** | | | | |
| 8.1 | Number row | Type three short numbers | Number keys | `serials` | G S F |
| 8.2 | Dates and times ◇ | `14/03/1984`, `08:45` | / and : | `serials` | S F |
| 8.3 | Shift symbols | `@`, `#`, `!` one at a time, then in a word | Shift for symbols | `password` | G S F |
| 8.4 | The password | Two generated passwords | Putting it together | `password` | S F |
| **9** | **Fix the message** | | | | |
| 9.1 | Move the cursor | Use ← → to reach a missing letter and add it | Arrow keys in text | `fixText` | G S F |
| 9.2 | Home and End | Fix the first and last word | Home / End | `fixText` | S F |
| 9.3 | Rub out | Backspace one extra letter, Delete another | Backspace vs Delete | `fixText` | G S F |
| 9.4 | Tidy fixes ◇ | Three lines, with a "tidy fix" key-press par | Efficient editing | `fixText` | S F |
| 9.5 | Word jumps ◇ | Ctrl + ← / → to jump whole words | Word jumps | (new) | F |
| **10** | **Both machines** | | | | |
| 10.1 | Copy a code | Click a code, Ctrl+C, click the box, Ctrl+V, Enter | Copy between places | `finalGauntlet` | G S F |
| 10.2 | Three codes | Three codes with slow "static" boxes to pop | Everything at once | `finalGauntlet` | S F |
| 10.3 | Goodnight | Ctrl+Shift+Enter puts both machines to sleep | Finale | `goodnight` | G S F |

Counts: Gentle plays 33 jobs. Standard plays 41 core jobs plus 10 ◇ extras. Fast lane plays 36 core jobs plus 11 ◇ extras. Job 10.3 also opens the Workbench and the certificate.

### 2.3 Hints and retry (all bands)
- **No countdowns in normal play.** `task.time` becomes `rushSeconds`: a small Sun "Rush" ribbon on the end card for finishing under it. It never fails the job. Hard mode (kept, senior opt-in) turns real timers back on.
- **A job only fails if it has a natural fail state** (a spinner bar fills, sparks all drift away). Then it **resets in place within 600ms**: no overlay, no countdown, no crash sound. Most jobs simply cannot fail: a wrong action gets feedback and you keep going.
- **Mistake feedback:** the touched thing wobbles (≤ 8px, ≤ 200ms, Jacaranda outline), Thinka Bot plays `bump → encourage`, and the soft `pff` sound plays. No red, no shake, no health loss.
- **Hint ladder** (the Help button, or automatic after 2 wrong actions or 20s idle):
  1. **Nudge:** a one-line chip next to Thinka Bot in `hint` pose ("Hold the button down while you move").
  2. **Show:** a ghost hand or ghost key-caps act out the next step on screen (no reading needed).
  3. **Do it with me:** the next step is done for the child at half speed, then they repeat it.
  Each rung counts as a hint for stars.
- **Diagnosed mistakes** turn a buzz into a reason (detection uses data the events already carry):

| What the child did | Detected by | Chip |
|---|---|---|
| Clicked a folder once and waited | `pointerdown` on a folder tile, no `dblclick` within 900ms | "Two quick clicks opens it" |
| Pressed Enter without Ctrl | `key === 'Enter' && !ctrlKey && !metaKey` in a combo job | "Hold Ctrl first, then tap Enter" (the Ctrl key-cap pulses) |
| Caps Lock is on | `e.getModifierState('CapsLock')` | "Caps Lock is on. Tap it to switch it off" |
| A space at the end of typed text | `value !== value.trimEnd()` | "There's an extra space at the end" |
| Dragged but let go too early | `makeDraggable` `onDrop(null)` within 150ms of `begin()` | "Keep holding until it's over the box" |
| Clicked a locked popup | `pointerdown` on `.win.stubborn` | "This one only listens to Esc" |

- **Stars per job** (mastery rule from the brief): 3★ = ≤ 1 wrong and ≤ 1 hint, 2★ = ≤ 4 wrong, else 1★. The Rush ribbon is a separate medal and never a star.
- **Replay** is always one click from the map and keeps the best result.

### 2.4 How the curve differs per band
The band comes from `ThinkaClass.session.grade` through `bandForGrade()` in `lessons/outline.js`, then the saved `thinkaLessonBand`. If neither exists (a solo laptop), a one-time "Who's playing? Younger / Older" card picks Gentle or Standard. Reboot has no Foundation track: Grades 1–2 never get it, and Grade 3 uses Gentle.

| Dial | Gentle (Grade 3–4) | Standard (Grade 5–6) | Fast lane (Grade 7–9) |
|---|---|---|---|
| Jobs | Core jobs only (◇ hidden, unlock after the chapter) | All core jobs, ◇ shown as "extra" | All jobs. **Skip test**: each chapter opens with its capstone. 3★ on it marks the earlier jobs "skipped" (still playable, no stars invented) |
| Targets | ≥ 64px, 12px gaps | ≥ 52px | ≥ 44px |
| Moving things | Half speed, never more than 3 at once | Standard | Standard, Rush ribbons shown |
| Hints | Auto-nudge after 1 wrong or 12s idle | After 2 wrong or 20s | Only when asked |
| On-screen keyboard | Always shown in key jobs | Shown for combo jobs | Toggle (off by default) |
| Copy | 3–5 words a chip | Short sentence | One sentence, plus the job ticket's "why it matters" line |
| Story | Chips only | Chips plus chapter card | Chips, chapter card, and the optional "Read the job sheet" panel |
| End card | Stars + Next | Stars + accuracy | Stars, time, attempts, accuracy, Rush ribbon |
| Hard mode | Hidden | Hidden | Opt-in: timers on, 3 lives per *job* (not per act) |

---

## 3. Making it more interactive

### 3.1 Machines you touch, not windows you clear
The stage becomes a **workbench** in the depot: the machine being repaired sits on it as a cut-paper object with touchable parts. Each job dresses the same mechanic in that machine.
- **PATCH** (chapters 1–4) is a building-control panel: a paper screen with a face, rows of bolts, cable sockets, fan grilles and a tile grid.
- **NANA** (chapters 5–10) is a 1984 tape deck: two reels, square-eyed screen, a tape shelf that *is* the file browser, and a manual in a drawer.
- Bolts **spin tight** when clicked (a 160ms rotate). Cables **snap** into sockets with a stamp. Fans **wind down** when Esc stops them. Tapes **slide** onto shelves. Each success has one clear motion that says what changed (design language §9.1: motion explains).

### 3.2 Moment to moment, by input
| Input | What the child does | Feedback |
|---|---|---|
| Click | Bolts, sparks, popup X, folder tiles | Card presses within 1 frame; bolt spins; `tap` sound rises a pentatonic step per hit (pitch ladder) |
| Drag | Cables, parts to keep/bin, numbered blocks, file groups | The target outlines in Ember while hovered (already in `makeDraggable` as `.hot`); a snap-stamp on drop. Click-click always works too |
| Double-click | Folders | First click shows a small "1" pip, second opens. Slow double-clicks get the diagnosed chip |
| Scroll | Manual | The scrollbar thumb is chunky (existing `makeDocPanel`); a "you're here" marker on a mini-map of sections |
| Keys | Typing, Tab, Esc, arrows, Space | Each correct character stamps; the word turns Fynbos when done; wrong characters turn Jacaranda with the reason chip (§2.3) |
| Combos | Ctrl+Enter, Ctrl+Shift+Enter, Ctrl+A/C/V/Z/S/F | **Live key strip**: a row of paper key-caps (Ctrl, Shift, Alt, Enter, and the letter) that press down while held (`keydown`/`keyup`, `e.ctrlKey`, `e.shiftKey`). The target combo is outlined; held keys fill Ember; when all are down the strip glows and the action fires. This turns "hold all three together" into something you can see |

### 3.3 Thinka Bot's reactions
Thinka Bot (`common/thinka-bot.js`, `ThinkaBot.svg` / `setPose`) stands at the bottom-left of the bench at 96px (Gentle 120px).
- `wave` on the job map, then `point` towards the first target at job start (the SVG flips to face it).
- `think` while a combo is being held but is not complete yet.
- `bump → encourage` on every mistake (`setPose` already chains `bump` to `encourage` after 600ms).
- `hint` with the card when a hint shows.
- `cheer` on job done; `proud` on 3★ or a personal best.
- In Part 2 it hands the bench to NANA with a `wave`. NANA's square-eyed screen face (today's `FACES.nana*` ASCII) becomes 4 SVG expressions on the tape deck.
- Never more than one pose change per 400ms (enforced in `setPose`).

### 3.4 Variety and randomness
Every attempt gets a seed (`ThinkaBonus.rng(seed)` is already a Mulberry32 generator; reuse it as `Reboot.rng`). The seed is stored with the result, so a facilitator can replay a child's exact job.
- **Name pools** for files, tapes and folders, mixing depot words with local ones: `braai_list.txt`, `netball.doc`, `soweto_trip.jpg`, `karoo_map.png`, `tuckshop.txt`.
- **Generated folder trees** (2–3 levels, 3–5 items each) for chapter 5, so "find the file" is a real search every time.
- **Code and command pools** for typing and copy jobs (`D-4417` becomes one of 30 generated codes; commands are drawn from a pool of short verb-noun pairs).
- **Manual question pool** (8 questions over the existing `MANUAL` text) for 7.5.
- **Layouts**: bolt positions, which popups are stubborn, cracked-tile positions and spark paths.
- **Two-ticket choice** (§2.1) and **optional ◇ jobs** change the route through each chapter.

### 3.5 Choices that matter, kindly
- 1.5 **Keep or bin**: the child decides per part. Binning a good part is a gentle "Hmm, that one works" with a slide back, not a failure.
- 4.3 **Your choice**: "Repair in place" or "Back up first" replaces "Erase" vs "Save". Both endings are warm: PATCH is never deleted. The branch lines in `TIMELINE_2` (`branchLine`) keep working with the new keys (`reboot_ending`: `repair` | `backup`, with `wipe`→`repair` and `upload`→`backup` mapped on load). The original "erase" wording stays available to seniors only if Malcolm wants it (§8, D4).
- Chapter midpoints: **which job next** (two tickets).

### 3.6 The Workbench sandbox and "Make a job"
Unlocked after chapter 2, always one tap from the map, no stars and no fail:
- **Key tester**: press any key and its paper key-cap lights with its name and one line on what it does ("Tab: jump to the next box"). Seniors see `e.key` / `e.code` (a real developer's view).
- **Popup lab**: spawn normal and stubborn popups and close them however you like.
- **Drive sandbox**: NANA's drive with New folder, Rename (F2), Copy / Paste / Undo, and drag. Nothing is saved outside the game.
- **Make a job for a friend**: choose 3 files to hide in a generated tree and a short clue. It is saved as a creation (the same pattern as `ThinkaBonus.recordCreation`: up to 12, `thinkaBonusMake_reboot`), and a friend on the same laptop or the next child can play it from "Try a friend's job". Senior extra: set a combo the friend must press to "lock" the job.

---

## 4. Signal & Paper restyle (Fix-it Depot)

The mock (`reboot-preview.html`) shows all of this.

| Area | Today | Revamp |
|---|---|---|
| World | Helios building, green CRT | **Fix-it Depot**, `body data-world="depot"`: `--w-bg #2A2147`, `--w-1` Ember, `--w-2` Sun, `--w-3` Fynbos, `--w-ground #3A2F5E` (already in `thinka-tokens.css`). Night Shift ground, so chrome stays paper cards (design language §2.6) |
| Scenery | Grid lines | Pegboard wall with hanging spanners and bolts (unoutlined scenery), a workbench strip at the bottom, a depot sign. One SVG backdrop ≤ 40 KB in `appengine/reboot/art.js` |
| Palette roles | Green good, amber hot, red bad | Ember = the signal and primary action; Fynbos = done; **Jacaranda = mistakes and "stubborn" popups** (no red anywhere); Sun = stars, Rush ribbon, sparks; Brick only for "save failed" style system errors |
| Type | Courier New, ALL CAPS | **Bricolage Grotesque 800** for HUD, job names and numbers; **Andika** for all copy, sentence case; **JetBrains Mono** only for what the child types (commands, codes, passwords) and for key names on key-caps |
| Shapes | 1px green borders | Cut cards: `--stroke` ink outline, `--lift` hard shadow, `--r-card`. Senior band gets the crisp 2px / 12px variant |
| Thinka Bot | ASCII face `[ o   o ]` in a side panel | Thinka Bot SVG at the bench. PATCH and NANA get paper screen faces on their machines |
| HUD (64px) | Brand, act label, clock, HEALTH bar, music button | Left: world badge + "Fix-it Depot · Job 3.4 Numbered blocks". Centre: **signal trace** with one node per job in the chapter (done = Ember with check, current pulses). Right: XP chip, Help (`tk-btn--help`), pause, music icon toggle |
| Dialogue | Typewriter log, 27% of the screen | One speech chip next to whoever is talking, max one line, appears in 160ms (no typewriter). "Read the job sheet" opens the longer story for seniors |
| Hint strip | Text with `<kbd>` chips | The live key strip (§3.2) for key jobs; a one-line instruction chip for mouse jobs |
| Footer pips | Grouped squares | Removed (the HUD trace replaces them) |
| End-of-job card | Big text overlays, trophy ASCII, stats table | Design language §8.4: slides up 240ms over a 40% ink dim; the signal trace draws to each star (160ms pop each, 200ms apart); one line of feedback ("Fixed with 1 hint"); Thinka Bot `cheer` / `proud`; **Next** (focused, Enter works) and **Try again**. Senior stats row. XP floats into the HUD chip |
| Chapter card | Full-screen glitch title, 2.6s wait | Chapter end only: a stitched badge patch flips in (§8.6), plus the next bench lighting up on the map. Tap Next to continue. No act-start cards (the map shows where you are) |
| Certificate | Green on black, prints black on white | Paper card with ink outline and the Thinka Bot `proud`. The print path stays (`@media print`, `window.print()`), copy uses "extra-curricular" wording |
| Motion | Glitch text, shakes, rolling bar | Tokens `--t-tap` … `--t-move`, `--ease-snap`. Shake **only** on the chapter badge (≤ 4px). Reduced motion (`prefers-reduced-motion` and `thinkaPref_reducedMotion`) turns poses into instant swaps and slides into fades |
| Sound | `crash`, `alarm`, `buzz`, key clacks per character | `common/thinka-sfx.js` set when it lands (`tap`, `snap`, `stamp`, `pff`, `star`, `badge`); until then, keep Reboot's `Sfx` but delete `crash` and `alarm` and soften `buzz` into a low `pff`. The **music engine stays** (tested), at −14 dB, and defaults **off** when a class server is present or `?lesson=`/`?bonus=` is set (20 laptops in one room), **on** for solo play. It obeys the class Mute control |

**Low-spec performance (design language §16):**
- Delete `#scanlines` and `#rollbar` (two full-screen layers, one animating `top`).
- Move every moving target (sparks, static boxes, fans) to `transform: translate()` inside the one engine `requestAnimationFrame` loop. `Sandbox.raf` becomes a subscription to that loop, and the HUD clock becomes a 1s interval instead of its own permanent rAF.
- At most 8 moving things at once (Gentle 3). Particles ≤ 24, only on job done.
- No `filter`, `backdrop-filter` or blur; the dim is solid ink at 40% alpha.
- Lite mode (`data-lite="1"`, shared detector) removes the idle bob, particles and the trace dash animation.
- The page stays under 150 KB gzipped including the music and art.

---

## 5. The weekly Depot Bonus (Grades 4–9)

### 5.1 What it is
One **Depot Bonus job** per Term 1 week. A machine from *that week's world* arrives at the depot broken, and fixing it uses that week's concept. It is longer and richer than a ladder job (3–5 minutes, 3 stages), it has a senior and an intermediate variant, and it is fully seeded so no two children get the same machine.

| Week | Machine that arrives | What the child does | Concept practised | Intermediate variant (Grade 4–6) | Senior variant (Grade 7–9) |
|---|---|---|---|---|---|
| W1 Knowing Your Computer | **A laptop in pieces** from the Workshop | Rebuild a laptop: drag parts to the right place, then trace a key press from keyboard → processor → screen | Input, processing, output, storage | Place 5 parts, then sort 6 devices into input / output | Place 7 parts including memory vs storage, then route 3 signals (key press, save file, play sound) through the right parts |
| W2 Mouse & Trackpad | **A firefly lantern** from Firefly Veld | Re-wire it: follow a curved wire with a held drag, double-click to test, right-click to open the fuse menu | Precision drag, double-click, right-click | 2 wires, wide follow path | 4 wires, narrow path, a reverse bend, scroll a parts list to find the fuse |
| W3 Keyboard | **A stall sign** from Market Lane with missing letters | Type the missing letters on the painted sign, using Shift for capitals; the live key strip shows home-row fingers | Home row, Shift | 3 short words | A full sign with punctuation, no peeking (key strip hidden) |
| W4 Typing | **A shop till** that has lost its price list | Copy a price list into the till with numbers and symbols (`R12.50`, `2 x`), then fix two typos in place | Numbers, symbols, edit in place | 4 lines | 6 lines with brackets and `=`, plus Ctrl+←/→ word jumps to fix errors |
| W5 Sequencing | **A windpump** from Karoo Trails, out of order | Drag 4–7 repair-step cards into the right order, then press Run and watch Thinka Bot act them out on the pump | Order matters | 5 steps | 7 steps with one step that has to happen twice |
| W6 Algorithms | **A watering robot** from Fynbos Garden | Plan the route on a grid with your finger, then pick the shorter of two plans and count its steps | Plan then run, comparing algorithms | 2 plans to compare | 3 plans, choose by steps *and* by "never steps on a protea" |
| W7 Loops | **A lighthouse lamp** from Tidepool Coast that blinks wrong | Fold a long list of on/off steps into "repeat N" boxes until the lamp blinks the pattern with fewest cards | Spotting repeats | Fold one repeat | Nested repeat (blink 3 × 2), card budget for the third star |
| W8 Debugging | **PATCH's own control program**, with bugs | Run a short card program, watch the signal stop and turn Jacaranda at the bug, fix one card, run again | Test, find, fix | One bug per program, 2 programs | Two bugs, and a "predict where it stops" tap before each run |

The W5–W8 bonus jobs use **step cards** (big paper cards dragged into a vertical slot list, with click-click), not Blockly. That keeps Reboot one small offline page with no Blockly dependency, and the mechanic echoes the lessons' own `order` and `program` scenes.

### 5.2 Unlock rules
A child sees the Depot Bonus card for week N when **all** of these are true:
1. The child's band is intermediate or senior (`bandForGrade(grade)` returns `intermediate` or `senior`). Foundation children never see it (§5.6).
2. The class task for week N is finished, **or** the facilitator tapped "Unlock bonus" for that child on the board (for a child stuck on a slow laptop, or one who spent the lesson helping others). "Finished" is decided by one helper, `RebootBonus.classTaskDone(week)` in `common/reboot_bonus.js`, checked in this order:
   1. **`thinkaBonus_t1wN.unlockedAt` is set.** `ThinkaBonus.offerKeepGoing()` is only called by a lesson or game once its class task is done, so RB2 makes the offer stamp `unlockedAt` (seconds) into the bonus blob the first time it paints. This is the main signal, and it means Reboot never has to guess lesson key names.
   2. **The exercise metric** that `thinka_bonus.js` itself names: `ThinkaBonus.exerciseKey(week)` → `thinkaMetric_t1wN_exercise`. The value is a **JSON object** written by `ThinkaMetrics.saveExercise` (`{attempts, timeSec, stars, needsHelp, completedAt, game, level, …}` plus merged extras such as `finishedLesson`), **not** `'1'`. A game writes it after *every* level, not only the last one (Reboot does this per act today), so the test is `finishedLesson === true`, or `stars >= 1` with `completedAt > 0` when the writer has no `finishedLesson` field.
   3. **Legacy flag** for older laptops that have not migrated: `thinkaLesson_wN_exercise === '1'` (the string `'1'`, written by `maze/src/main.js` `noteLessonExercise_` and `lessons/lessons.js`), and the same under the term-scoped name if master writes one.
   The facilitator unlock writes `thinkaBonus_t1wN.unlockedAt` too, with `unlockedBy: 'facilitator'`.
3. The class's `today.week` is N **or** N is a week the class has already taught (`classes[cid].taught.t1`, proposed in Term 1 plan §g.1). Until those fields exist on master, use the week the child's lesson link carries (`?lesson=N` / `?week=N`) and the hub's term calendar. Bonus jobs for future weeks never appear.
4. The class setting `bonus.reboot` is on (default **on** for Grade 4–9; §8 D1).

Once unlocked, a week's bonus job **stays on the depot's "Bonus shelf"** (a row above the job map) so a child can return to it in a later lesson's free time. A child who missed week 3 sees the W3 bonus as a dashed "locked" ticket that says "Finish Week 3 first", which matches the hub's catch-up cards (Term 1 plan §i.17).

### 5.3 How it plugs into the bonus framework
`thinka_bonus.js` today offers one card ("Keep going? / I'm done") and runs quiz rounds from `ThinkaBonus.register('t1wN', {generate, makeFields})`. The Term 1 plan asks for **two cards** for early finishers, so the Depot Bonus becomes the second card.

**Changes to `appengine/common/thinka_bonus.js`** (small, backwards compatible, covered by `build/test_bonus.js`):
1. **Offer extras.** `register(id, spec)` accepts `spec.extras`, an array of `{id, title, blurb, href, bands, icon}`. A global hook `ThinkaBonus.addExtra(fn)` lets a shared file add extras to every week: `fn({id, week, band, grade}) → extra | null`. `paintOffer()` renders "Keep going" plus up to one extra as two equal `tk-card` choices with an "I'm done" link under them. Choosing an extra calls `liveBonus(week, 'Reboot')` and then navigates to `extra.href`.
2. **`recordLevel(weekOrId, levelId, result)`**, a new writer for richer bonus play. It adds to the same `thinkaBonus_t1wN` blob: `rounds += 1`, `correct += result.ok ? 1 : 0`, `xp += 15` the first time a level is finished (Term 1 plan §d "Bonus or Golden trail: 15") and `+2` on replays (cap 25 per week), and awards badges (§5.5). It also stores `levels[levelId] = {done, tries, hints, seed, at, best}`.
3. **`readBonus()` keeps `levels`, `unlockedAt` and `unlockedBy`.** It rebuilds the object from a fixed field list, so any new field would be dropped by the next `recordRound`. Add `levels` (an object, max 8 entries), `unlockedAt` (number) and `unlockedBy` (`''` | `'task'` | `'facilitator'`) to `emptyBonus()` and the copy.
3a. **`offerKeepGoing()` stamps the unlock.** On first paint it sets `unlockedAt = nowSec()`, `unlockedBy = 'task'` if empty (§5.2 rule 2.1). Also expose the existing `exerciseKey` on `root.ThinkaBonus` if master has not already, so `reboot_bonus.js` never builds the key string itself.
4. **`liveBonus(week, scene)`** is unchanged. Reboot calls `ThinkaMetrics.saveLive({week, part: 'bonus', status: 'bonus', scene: 'Reboot · W3 stall sign'})` on open, on each stage, and every 60 seconds as a heartbeat, because `live_status()` in `build/class_store.py` only shows **Bonus** while the update is under 300 seconds old.

**New file `appengine/common/reboot_bonus.js`** (about 3 KB, no game code): the week → job map, the eligibility rule from §5.2, and `ThinkaBonus.addExtra(...)`, which returns
`{id: 'reboot', title: 'Depot Bonus', blurb: 'A broken lantern just arrived', href: 'reboot.html?bonus=t1w2', bands: ['intermediate', 'senior']}`.
It is loaded wherever `thinka_bonus.js` is loaded (`lesson-play.html` and the game pages that call `offerKeepGoing`) and by `reboot.html` itself (for the Bonus shelf).

**Inside Reboot:** `reboot.html?bonus=t1wN` boots straight into that week's bonus job (no title screen, no story). On finish it shows the bonus end card (XP and badge only, **no stars**), then two buttons: **Another machine** (a new seed of the same job, +2 XP) and **I'm done** (back to the lesson's done screen, which calls `liveDone`). `?bonus=` mode **never calls** `ThinkaMetrics.exerciseOpen/Wrong/Done`.

### 5.4 Data keys
| Key | Shape | Written by | Read by |
|---|---|---|---|
| `thinkaBonus_t1wN` | Existing bonus blob, plus `unlockedAt: 1772449990`, `unlockedBy: "task"` and `levels: {"reboot-t1w3": {done: 1, tries: 2, hints: 1, seed: 8812, at: 1772450000, best: {timeSec: 140, acc: 96}}}` | `ThinkaBonus.recordLevel` | Live board, CSV `t1wN_bonusRounds` and `t1wN_bonusXp`, the Rewards engine |
| `thinkaBonusMake_reboot` | Up to 12 "Make a job" creations | Reboot Workbench | Reboot "Try a friend's job" |
| `thinkaLive` | `{part: 'bonus', status: 'bonus', scene: 'Reboot · …', week}` | Reboot (heartbeat 60s) | `live_status()` → **Bonus** |
| `thinkaBadges` | Earned badge ids (Term 1 plan §g.3) | `thinka_rewards.js` once it lands. Until then the badge ids live in `thinkaBonus_t1wN.badges` | Hub, report |
| `reboot_jobs` | Ladder results `{"3.4": {stars: 3, tries: 1, hints: 0, seed: 77, rush: true}}` | Reboot | Reboot job map, hub chapter stars |
| `reboot1`…`reboot10`, `reboot_ending`, `reboot_part`, `reboot_name`, `reboot_music` | Unchanged (chapter done flags and extras) | Reboot | Hub (`storageNames`, `REBOOT_EXTRA_KEYS`) |
| `reboot_band` | `gentle` \| `standard` \| `fast` (only when there is no class grade) | Reboot "Who's playing?" card | Reboot |

`reboot_jobs`, `reboot_band` and `thinkaBonusMake_reboot` are added to `REBOOT_EXTRA_KEYS` in `index/hub.js` (cleared by Clear data) and to the synced keys in `progress_catalog.json`, so a child's ladder follows them to another laptop.

**Never written by bonus play:** `thinkaLesson_*`, `thinkaMetric_*`, `reboot1…10` (bonus jobs are a separate shelf), or any `*_stars` / `*_accuracy` value. `build/test_bonus.js` gets a case that runs a whole Reboot bonus job against a memory store and asserts that the key from `ThinkaBonus.exerciseKey(week)` (`thinkaMetric_t1wN_exercise`), the legacy `thinkaMetric_wN_exercise`, and the done flags `thinkaLesson_wN_exercise` / `thinkaLesson_t1wN_exercise` are byte-for-byte unchanged. `ThinkaBonus.lessonStarsUntouched()` today compares each value with itself, so it is always true. It should snapshot the values before the session and compare after.

### 5.5 Badges and XP
- **XP:** 15 per new Depot Bonus job (Term 1 plan §d), 2 per replay, capped at 25 per week. It appears in the existing `t1wN_bonusXp` CSV column only.
- **Badges** (stitched patches, design language §8.6):
  - **Depot Regular**: tiers by bonus jobs finished (1 stitch at 2, 2 stitches at 4, 3 stitches at all 8).
  - **Clean Fix**: a bonus job with no hints.
  - **Job Maker**: a "Make a job" creation that a friend finished.
  - The existing `bonus-spark` / `bonus-trail` / `bonus-maker` ids from `recordRound` and `recordCreation` keep working.
- Badges and XP never change stars, the rubric or the parent report's star rows. The report may *mention* badges in the "What we did this term" strip (Term 1 plan §f).

### 5.6 Live board and mixed-grade classes
- **Live board:** `live_status()` already returns `{'status': 'bonus', 'label': 'Bonus'}` and `class.js` already counts it (`is-bonus`). Reboot's scene text puts "Reboot · W3 stall sign" on the child's tile. The board's Bonus pill shows Sun with a spanner icon and the word "Bonus" (colour, icon and word). A child in Bonus is never flagged "Needs help" from bonus stuck counts (`saveLive` already forces `needsHelp: false` for bonus).
- **Facilitator controls** (live board child drawer and class settings): "Reboot bonus: on / off" per class, "Unlock bonus" per child, and the existing "Send everyone to…" can pull Bonus children back for Share.
- **Mixed-grade tables:** everyone shares the week's world. A Grade 2 at a Grade 6's table who finishes early gets that week's normal **Keep going** quiz track (the `ThinkaBonus.register('t1wN', …)` generator) and only sees the one card. The Grade 6 sees two cards, Keep going and **Depot Bonus**. Both bonus paths show the same week's machine art, so the table can still talk about the same thing ("did you fix the lantern?").
- **Grade 4 vs Grade 6** in the same intermediate band both get the intermediate variant. Their per-grade class tasks still differ, so the unlock moment differs.

---

## 6. Offline first, and no terminal for teachers

- **Ships automatically.** `build/pack_offline.sh` copies `appengine/.` whole into the ZIP, so the new `appengine/reboot/` folder and `common/reboot_bonus.js` are included with no packaging change. `build/test_offline_first.js` keeps checking that nothing references `http(s)://`.
- **Works on `file://` and over Start Class.** Plain `<script src>` and `<link>` tags to local files work from `file://`. The existing synchronous loader for `class_sync_core.js` / `class_sync.js` stays exactly as it is (HTTP only). Over `file://` the game plays solo, and bonus unlocks use the same local checks as `RebootBonus.classTaskDone()` (§5.2): the `unlockedAt` stamp, then the exercise metric, then the legacy flag. All of them are in this laptop's localStorage.
- **Fonts and art** come from `common/fonts/` and inline SVG. No images are fetched.
- **How facilitators reach it:**
  - Chapters: the hub's Reboot card (unchanged link `reboot.html`), and the W8 exercise targets in `outline.js` (`reboot.html?lesson=8&chapter=1-2` for Grade 3, `1-4` for Grade 4, `4-7` for Grade 5, `8-10` for Grade 6).
  - Bonus: nothing to do. It appears on the child's screen when they finish the class task. The facilitator sees **Bonus** on the board and can switch it off with one toggle.
  - No settings file, no command line, no restart.
- **Size impact.** Today `reboot.html` is about 180 KB raw (about 45 KB gzipped). After the split: shell 6 KB, engine 30 KB, 52 jobs 70 KB, 8 bonus jobs 40 KB, music 25 KB (moved, not grown), CSS 14 KB, depot art 35 KB, `reboot_bonus.js` 3 KB. That is about 225 KB raw, **about 70 KB gzipped**, so the ZIP grows by **about 25 KB**. The shared tokens, fonts and Thinka Bot are already counted in the design language budget.

---

## 7. Build list (ordered)

Sizes as in the Term 1 plan: **S** ≤ 1.5 days, **M** 2–3 days, **L** 4–5 days. Each step is one commit to `master`, passing `make test`, `make games` and `make offline`.

**Dependencies.** Steps RB0–RB1 need the Signal & Paper foundation (`thinka-tokens.css`, `thinka-ui.css`, fonts, `thinka-bot.js`). These are on master in 03dab483 but still settling, so rebase onto it and **do not edit** the token or bot files from Reboot work (add Reboot-specific tokens in `reboot/reboot.css` only). Week 1 (db8cb2a2) and Week 2 Firefly Veld with Firefly Pop (b420c6fe) have now landed. That means the bonus offer is already live in real lesson flows, so RB2 must stay backwards compatible with how those pages call `offerKeepGoing` today. Reboot does not touch `arcade/*`, but the W2 bonus job reuses the follow-slider *idea*, not its code, to avoid a cross-dependency. `thinka-sfx.js` and `thinka_rewards.js` are P1 items in the Term 1 plan. Reboot works without them and switches over when they land (RB9).

| # | Step | Files | Size | Due |
|---|---|---|---|---|
| RB0 | **Fix the metric bug now** (independent, tiny): only call `ThinkaMetrics.exercise*` when `ThinkaMetrics.lessonWeek() > 0`; compute stars from wrong tries and hints, not `actRestarts`. Add a test that loading Reboot without `?lesson=` writes no `thinkaMetric_*` | `appengine/reboot.html`, `build/test_reboot.js` | S · 0.5 | before 29 Jan |
| RB1 | **Split the file** with no behaviour change: `reboot.html` becomes a shell; move CSS to `reboot/reboot.css`, the music block (with its `REBOOT_MUSIC_PURE_START/END` markers) to `reboot/music.js`, engine pieces (`Sandbox`, `makeDraggable`, `createSelection`, `makeDocPanel`, `typingTask`, `editTask`, timeline runner) to `reboot/engine.js`, tasks to `reboot/tasks.js`. Update `test_reboot.js` to read the new files, allow local `<script src>`/`<link>`, and still forbid any `http(s)://` | `appengine/reboot.html`, `appengine/reboot/{reboot.css,music.js,engine.js,tasks.js,main.js}`, `build/test_reboot.js` | M · 2 | 5 Feb |
| RB2 | **Bonus framework extension.** First reread `thinka_bonus.js`, `thinka_metrics.js`, `lessons/outline.js` and `class_store.py` on current master (db8cb2a2 / b420c6fe changed key names and week ids) and update §5.2–5.4 if anything differs. Then: `extras` / `addExtra`; `recordLevel`; `levels`, `unlockedAt` and `unlockedBy` kept by `readBonus`; `offerKeepGoing` stamps `unlockedAt`; `exerciseKey` exposed; a real `lessonStarsUntouched` snapshot; two-card `paintOffer`; `liveDone` stops sending `stars: 0` (D11). Tests first | `appengine/common/thinka_bonus.js`, `thinka_bonus.css`, `build/test_bonus.js` | M · 2 | 29 Jan (with W1) |
| RB3 | **`reboot_bonus.js` + bonus mode shell** (`?bonus=t1wN`: boot, end card, Another machine, I'm done, live heartbeat) + **W1 laptop-in-pieces** job. This is new code in Signal & Paper from day one and does **not** wait for RB1: `reboot.html` gains local `<script src>` / `<link>` tags for `reboot/bonus*.js` and the tokens, and an early branch at the top of `main()` (`if (?bonus) { RebootBonus.boot(); return; }`), so the old game is untouched. `test_reboot.js` is loosened to allow local `src` (as PR #9 did) in this step | `appengine/common/reboot_bonus.js`, `appengine/reboot/bonus.js`, `appengine/reboot/bonus-w1.js`, `lesson-play.html` (load `reboot_bonus.js`), `build/test_bonus.js`, `build/test_reboot.js` | M · 2.5 | 29 Jan |
| RB4 | **Restyle shell**: Depot world, HUD with signal trace, paper cards, Thinka Bot at the bench, speech chips, end-of-job card, live key strip, hint ladder component, reduced motion, remove scanlines/rollbar, one rAF loop, transform-only movement | `appengine/reboot/{reboot.css,engine.js,ui.js,art.js}` | L · 4 | 12 Feb |
| RB5 | **Job ladder chapters 1–4** (24 jobs): job data, seeded content, job map with two-ticket choice, `reboot_jobs` saving, chapter badges, band dials, diagnosed-mistake chips | `appengine/reboot/{jobs.js,map.js,tasks.js}`, `index/hub.js` (`REBOOT_EXTRA_KEYS`), `common/progress_catalog.json` | M · 3 | 19 Feb |
| RB6 | **Job ladder chapters 5–10** (26 jobs), generated folder trees, name / code / question pools, kinder ending keys with the `wipe`/`upload` mapping, certificate restyle | `appengine/reboot/{jobs.js,tasks.js,pools.js}` | M · 3 | 5 Mar |
| RB7 | **Bonus jobs W2–W4** (lantern, stall sign, till), one week ahead of each class | `appengine/reboot/bonus-w2.js`, `bonus-w3.js`, `bonus-w4.js` | M · 2.5 (about 0.8 each) | 5, 12, 19 Feb |
| RB8 | **Step-card kit + bonus jobs W5–W8** (windpump, watering robot, lighthouse, PATCH program). The step-card list is shared by all four | `appengine/reboot/cards.js`, `bonus-w5.js` … `bonus-w8.js` | M · 3 | 26 Feb, 5, 12, 19 Mar |
| RB9 | **Workbench sandbox** + Make a job / Try a friend's job; switch to `thinka-sfx.js` and `thinka_rewards.js` badges once they exist; W8 `outline.js` targets with `&chapter=` | `appengine/reboot/workbench.js`, `lessons/outline.js` | M · 2 | 19 Mar |
| RB10 | **Live board polish**: Bonus pill icon, "Reboot bonus on/off" class setting, per-child "Unlock bonus" (writes `thinkaBonusUnlock_t1wN` through the control API) | `appengine/live.html`/`live.js` (or `class.js` until F4 lands), `build/class_store.py`, `build/class_api.py`, `build/test_class.py` | S · 1.5 | 26 Feb |
| | **Total** | | **≈ 26 days** of which the W1 path (RB0, RB2, RB3) is **5 days** in January | |

Split: core revamp (RB0, RB1, RB4–RB6, RB9) = 14.5 days; bonus track (RB2, RB3, RB7, RB8, RB10) = 11.5 days. **Cut line if February is tight:** ship RB0, RB2, RB3 and RB7–RB8 (the weekly bonus, Malcolm's "per week" ask) on schedule, plus RB1 and RB4 (restyle). Chapters 5–10 (RB6) can keep the old long tasks, restyled, until March. The Workbench (RB9) moves to Term 2.

**Tests to add or change** (all in `make test`):
- `build/test_reboot.js`: the split-file rules; ten chapters still map to `reboot1…10`; every job has `id`, `idea`, `bands`, `rushSeconds` and a `hint` ladder; no job has a hard fail timer outside Hard mode; seeded jobs are deterministic (same seed, same layout); no `#ff4d4d`-style raw hex outside `reboot.css` tokens; no `@keyframes` animating `top`/`left`; the music block still passes its existing tests from `reboot/music.js`.
- `build/test_bonus.js`: extras on the offer card; `recordLevel` XP rules and the 25 cap; `levels` survives a following `recordRound`; bonus play leaves lesson keys untouched; eligibility in `reboot_bonus.js` (Foundation never, untaught weeks never, facilitator unlock works).
- `build/test_class.py`: the Bonus status from a Reboot heartbeat; `t1wN_bonusXp` includes Reboot XP; no Reboot value reaches a `*_stars` column.

---

## 8. Risks and open decisions for Malcolm

⚑ = needs your decision. Each has a default so the build can start.

| # | Item | Risk | Proposed default |
|---|---|---|---|
| D1 ⚑ | **Who gets the weekly bonus** | Grade 4s may find the intermediate bonus jobs a stretch | **Grades 4–9 on** by default, with the intermediate variant for 4–6. The facilitator can switch it off per class |
| D2 ⚑ | **Keep PATCH and NANA's story?** | Thinka Bot is the one guide everywhere; two more characters add reading | Keep them as the *machines being repaired* (not guides), with one-line chips only. Thinka Bot does all the guiding |
| D3 ⚑ | **Split `reboot.html` into a folder** | Breaks the "one self-contained file" rule that `test_reboot.js` enforces | Split (§7 RB1). PR #9 already loosened the rule, and 52 jobs + 8 bonus jobs in one 300 KB file would be hard to maintain or review |
| D4 ⚑ | **The ending choice** | "Erase PATCH" is sad for Grade 3–4 | "Repair in place" vs "Back up first", both warm, for all bands. Seniors may get the original erase wording if you want it |
| D5 | **Hard mode** | Lives and timers contradict "easier" | Keep it, senior-only and opt-in, with lives per *job* (not per act) |
| D6 ⚑ | **Music default** | 20 laptops playing a D-minor score at once | Off in class (server present, `?lesson=` or `?bonus=`), on for solo play, obeys class Mute |
| D7 | Old progress | Children who reached act 6 last term | `reboot1…10` stay valid. A child with `rebootN` set sees chapter N stamped done and its jobs shown "done before the update" (playable, no stars invented) |
| D8 | Bonus pulls children away from Share | A child mid-bonus misses the class discussion | "Send everyone to…" on the board brings them back. The bonus job autosaves every stage, so leaving loses nothing |
| D9 | The metric bug (§1.5) is live now | Free play in Reboot overwrites the Week 1 exercise metric (`thinkaMetric_w1_exercise` / `thinkaMetric_t1w1_exercise`), and Week 1 is now a real classroom lesson | Ship RB0 in January even if the rest waits |
| D10 | `lessonStarsUntouched()` always returns true | The bonus guarantee is untested in practice | Fix in RB2 with a before/after snapshot |
| D11 | `liveDone()` in `thinka_bonus.js` sends `stars: 0` (true at 96161fa8; recheck on master) | When a child taps "I'm done" after bonus, the live tile may show 0 stars for the lesson | In RB2, `liveDone` stops sending `stars`, so `saveLive` keeps the last lesson value |
| D12 | Workload in February | The Term 1 plan already has P1 over one builder's capacity | Use the cut line in §7. The weekly bonus is the priority because Malcolm asked for it by week |
| D13 | Keys and shortcuts the browser owns | Ctrl+F, Ctrl+S, Ctrl+W and F5 can trigger browser actions | Keep `preventDefault()` on handled combos (already done for Ctrl+S). Never teach Ctrl+W or Ctrl+Q. Show "If the browser opened something, press Esc" in the hint |
