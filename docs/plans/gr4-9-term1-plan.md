# Thinka Studio: a ground-up Term 1 2027 plan for Grades 4–9

Status: proposal for Malcolm, 25 Dec 2026. Planning only. No app code has changed and nothing is committed.
Companion mock-ups: `gr4-9-preview.html` (open in Chrome; five 1366×900 frames, tabs at the top).
Read with: `design-language.md` (Signal & Paper), `term1-2027-plan.md` (whole-school Term 1 plan, still right for Grades 1–3), `reboot-revamp.md` (Fix-it Depot).
Grounded in the code at `term1-plan-docs` = `origin/master` a242bc56.

---

## 0. Summary

- **Direction: the class is a game studio.** Every Grade 4–9 child spends Term 1 building **their own game, "a cart"**, one piece per week. Each week's topic is the tool needed for that week's piece. W1 you spec the machine it runs on. W2 you draw your hero with precision mouse work. W3–4 you name, write and type it. W5 you sequence the first level. W6 you give the enemy an algorithm. W7 you add the game loop. W8 you debug it and **launch it to the class Arcade**, where classmates (including the Grade 1–3 children in the same room) play it.
- **Two band tracks share one engine.** Grades 4–6 are the **Arcade Crew** and build with blocks in **Studio Blocks**. Grades 7–9 are the **Studio Crew** and type JavaScript in **Signal Console**, an in-house fantasy console with a TIC-80-style API. Both save the same cart format (`thinkaCart_t1`), which follows the child between laptops through the existing sync.
- **Decisions, not trivia.** No more "tap the glowing part". The W1 exercise is **Fix-it Bench**: repair tickets with symptoms, a limited number of probes, and real fixes to choose. You work out the fault by deduction. Every week after that has a mechanic where the child *chooses*: fewest clicks, fewest keystrokes, fewest instructions, the best query, the best plan.
- **Score is separate from stars.** Mastery stars keep the fixed rule (3★ = ≤1 wrong and ≤1 hint, 2★ = ≤4 wrong, else 1★) and are counted only over the required rounds. **Score**, personal bests, par and splits drive the competition. A fast child cannot buy stars, and a careful child is never shamed by score.
- **CAT for Grades 8–9 is built into the project.** A 3–4 minute **CAT Desk** segment each week runs on in-house tools: a storage and file-manager bench (W1–W2), **Doc Lab** word processing (W3), **Market Ledger**, a mini spreadsheet (W4), a **Network Lab** that shows the real class hub (W5), **Seed Bank**, a database query game (W6), a **Survey Loop** for information management (W7) and a **Safe Launch** inbox triage (W8). Each one serves the child's game, and each is mapped to its Grade 10 CAT area (§6).
- **Class energy.** Team races on the projector (**Market Dash**, a typing race normalised to each child's own grade so a Grade 4 and a Grade 9 count equally), a **weekly 2-minute projector moment**, **Tower Run** splits in W8, and **Arcade Night** at launch. Leaderboards are **teams by default**. Names appear only if the child opts in *and* the facilitator turns them on from the live board. Named lists are bracketed by grade and show the top 5 only.
- **What stays.** Lesson ids `t1w1`…`t1w8`, the world for each week, the 20-minute Hook/Explainer/Exercise/Share parts, the no-stop hand-off, XP and badges, mastery stars, Keep going → Depot Bonus → Reboot, parent reports and the live board. Grades 1–3 keep their current modules untouched: the outline gains a per-grade `tracks` switch so the same week opens a different module for Grades 4–9.
- **Cost.** About **80 build-days** for the full plan, of which **≈19** must land before Week 1 (Mon 1 Feb 2027). The cut line in §9.3 brings it to about **68**. Even then, February–March has about 49 days of work for 7 weeks, so this needs a second builder from February, or the lean Studio fallback.

---

## 1. Why the current Grades 4–9 lessons fail (verified in code)

Each finding names the line of code that causes it, so the new build does not repeat it.

| Problem | Cause in code | Rule for the new build |
|---|---|---|
| Same lesson as Grade 2, different words | `lessons/computer.js` `scenes(band)` uses one scene list with `cap(band, young, mid, older)` copy only. `huntBank(band)` holds 10 fixed rounds per band in a fixed order | Grades 4–9 get their **own modules** (one per week), chosen per **grade**, not per band |
| The answer is given away | `setupHunt()` calls `markHot(ctx.root, item.part, 'is-want')` and adds `is-target` to the answer, and `huntTray()` prints the part's name and job in a side card | Never highlight or name the answer. Hints narrow the search (half the chain, then one area) and cost score |
| Drag-and-drop labels don't land (only tapping works) | `enableDrag()` moves the chip under the pointer with `transform`, then calls `document.elementFromPoint()` on `pointerup`, which returns **the chip itself**, so `closest('.ws-hot')` is null | One shared drag helper (`lessons/kit.js`): set `pointer-events:none` on the dragged ghost during the drag, hit-test drop zones by their rectangles, use pointer capture, and keep a click-then-click fallback. Covered by a CDP drag test |
| Lid slider below a 768 screen | `.ws-lid-play` puts the `<input type=range>` *after* a 1040×620 SVG inside a stage that already sits below the header and caption | A **layout contract** (§2.3). Every control sits inside a fixed 1366×657 safe frame. `build/test_layout_768.js` fails the build if anything marked `data-critical` falls outside it |
| Signal drawn through Thinka Bot; labels overlap; laptop bottom cut off | Fixed SVG coordinates (`.ws-signal` `M300 400 C…`), a `viewBox` taller than its box, and labels placed on the art | Signal paths are computed between node anchors and routed around a `no-go` rectangle for Thinka Bot. Labels live in a legend rail, never on top of the art. The layout test checks that label rectangles never overlap |
| A round asks for a cloth that isn't drawn | Senior `huntBank` round `{type: 'care', part: 'vents', prompt: 'A cloth is covering the vents…'}` with no cloth in `laptopSvg()` | Every generated ticket is data that must render. `build/test_bench.js` checks that every prop a ticket mentions exists in the art kit |
| W1 exercise stars are never saved | `ThinkaPlayer.finishExercise()` only sets `thinkaLesson_t1w1_exercise = '1'`. `persistExplainer()` returns early when `part === 'exercise'`. So `lesson_metrics()` in `build/class_store.py` falls back to *explainer* stars, and `reward_summary()` gives no exercise XP. Counters also carry over from the explainer because `startExercise()` doesn't reset them | `finishExercise(result)` resets counters at `startExercise()` and calls `ThinkaMetrics.exerciseDone()`, writing `thinkaMetric_t1wN_exercise` with its own stars |

---

## 2. Overall direction

### 2.1 The idea in one line
**Eight weeks, one game of your own.** The weekly topic is never the point by itself. It is the tool you need for this week's piece of your game, and that piece stays yours.

### 2.2 Design principles for 10–15 year olds
1. **Decisions over trivia.** Every round has a choice with a trade-off: which part to probe, which fix, fewer clicks or fewer keystrokes, size or speed.
2. **Escalation inside 10 minutes.** Each exercise has 4 difficulty tiers. A child moves up a tier after two first-try successes and drops back after two misses. The required rounds always include tiers 1–3. Tier 4 is the overtime ("Rush").
3. **Procedural and seeded.** Each round is generated from `seed = hash(studentId, lessonId, attemptNo)`. The seed is stored in the metric, so a facilitator can replay a child's exact run, and two children at the same table never see the same tickets.
4. **Stars measure mastery; score measures play.** Stars use the fixed rule. Score, par, splits and personal bests are for status.
5. **Made for them.** Senior and intermediate type tokens (`body[data-band=intermediate|senior]` in `thinka-tokens.css`). Denser screens, real terminology with tooltips, dry humour in ticket text ("Mr Mokoena says it sounds like a hairdryer"), Night Shift where it fits, no baby talk, no big cartoon prompts. Thinka Bot is a 64px HUD companion who makes jokes, not a narrator.
6. **Minimal reading.** One line of task text, at most 14 words. The rest is shown, not said.
7. **No stops.** Scenes advance by themselves 600ms after success (new `ctx.advance()`). There is no Next button, no celebration screen and no tap-through. The explainer's last scene is the first real round.
8. **Mistakes are purple and cheap.** `bump → encourage`, the item bounces back, and the score drops a little. Never red, never "wrong", never a lock-out.

### 2.3 The 1366×768 layout contract
On a 1366×768 school laptop running Chrome on Windows, the usable page is about **1366×657** (the taskbar and the browser frame take about 111px). Every Grades 4–9 screen is designed for that frame:

| Region | Size | Contents |
|---|---|---|
| HUD bar | 1366×48 (y 0–48) | Lessons link, title, track chip ("Gr 5 · Arcade Crew"), round pips, score, streak, timer, Help, Sound |
| Stage | 1366×561 (y 48–609) | Left rail 300 (task card), centre 718 (play area), right rail 300 (tools/drawer), 24px gutters |
| Status strip | 1366×48 (y 609–657) | One line of verbs ("Probe a part · drag a fix onto the bench"), and the hint button |

Rules: no scrolling inside the lesson; anything at `y > 657` is decoration only; Thinka Bot has a reserved 88×88 slot in the HUD or a rail corner and nothing is drawn through it; `data-critical` goes on every interactive or answer-bearing element. The test (`build/test_layout_768.js`, using the existing `build/chrome_cdp.js`) opens every Grades 4–9 scene at 1366×657 and at 1280×640, and checks three things: critical elements are in view, label rectangles do not overlap, and a synthetic drag lands on its target.

### 2.4 Mixed-grade classes
- **Same world, same week.** Grade 2 and Grade 8 at the same table are both in Market Lane. The Grade 2 child serves letters at a stall. The Grade 8 child types the stall's ledger formulas.
- **Older children make things younger children use.** In W8 the Arcade is open to the whole class. A Grade 2 playing a Grade 8's cart earns the cart the **Made for Minis** badge. That is status for the older child and delight for the younger one.
- **Projector moments include everyone.** Market Dash races normalise to each child's own grade target, so Grade 1–3 children join their table's team with their own Keys passages.
- Grades 1–3 modules (`computer`, `pointer`, `keyboard`, `typing`, `sequence`, `algorithm`, `loops`, `debug`) are not changed.

---

## 3. The term arc

### 3.1 Shared spine (both bands)
| Week | World (unchanged) | Topic | Piece of the cart | Cart version |
|---|---|---|---|---|
| W1 | The Workshop | Knowing Your Computer | **The machine** (spec, budget, limits) | — |
| W2 | Firefly Veld | Mouse & Trackpad | **The hero sprite** (+ project folder for Gr 7–9) | — |
| W3 | Market Lane | Keyboard | **Title and controls** | — |
| W4 | Market Lane · Evening Rush | Typing | **Story card / code skeleton** | v0.0 |
| W5 | Karoo Trails | Sequencing | **Level 1 + intro sequence** | v0.1 |
| W6 | Fynbos Garden | Algorithms | **Enemy rule / scoring function** | v0.2 |
| W7 | Tidepool Coast | Loops | **Game loop, spawns, animation** | v0.3 |
| W8 | Fix-it Depot → Signal Tower | Debugging + Checkpoint | **Bug fix, playtest, launch** | v1.0 |

### 3.2 Arcade Crew: Grades 4–6 (Studio Blocks)
The cart is a one-screen grid game (12×8 tiles, 16×16 hero, one enemy type, one collectible, one goal). It is built with Blockly blocks that compile to the shared cart runtime.

| Grade | Flavour across the term | Ceiling by W8 |
|---|---|---|
| 4 | Input–process–output thinking, one-step decisions, sequences with numbers. Gentle timers (Rush is off by default) | Hero walks a programmed path; one `if touching` rule; `repeat` for a patrol |
| 5 | Adds memory vs storage, shift-click lines and flood fill, parameters, `if/else`, `forever` | A playable chase game with a score |
| 6 | Adds hardware vs software faults, two-frame animation, nested loops, and a **"Peek at the code"** toggle (blocks → read-only JavaScript, as Pond Tutor does) | A game with waves, a timer and a win/lose screen. Ready for Grade 7 text code |

### 3.3 Studio Crew: Grades 7–9 (Signal Console)
The cart is a 240×136 Signal Console program (`function TIC(){…}` at 30 fps; `cls`, `spr`, `rect`, `circ`, `print`, `btn`, `sfx`), edited in Ace. Pond already bundles Ace and JS-Interpreter (`make deps`).

| Grade | Flavour across the term | Ceiling by W8 |
|---|---|---|
| 7 | Architecture and bottlenecks, editor shortcuts, symbol typing, **Relay Station** puzzles (Human Resource Machine-style instructions), first text code from a blueprint | Hero moves with `btn()`, one enemy with a chase rule, a score |
| 8 | Everything in Gr 7 + **CAT Desk**: storage units and file management, Doc Lab, Market Ledger, Network Lab, Seed Bank queries, a survey, a safe launch | A game with arrays of entities and collisions, and a manual written in Doc Lab |
| 9 | Grade 8 CAT topics at greater depth (client–server tickets on the real hub, multi-criteria queries, `IF`/`COUNTIF`, a typed project spec). Option to port the cart to real TIC-80 (Lua) as an extension | A spec'd, versioned, playtested game with a bug log and a one-page spec |

---

## 4. Week by week

Each week has the same structure. **Hook** (2 min, facilitator, laptops paused through the existing `today.paused`) → **Explore** (5 min, in-module, auto-advancing) → **Exercise** (10 min: required rounds, then the cart step) → **Share** (3 min, projector moment). Fast finishers always get the existing chain `ThinkaBonus.offerKeepGoing()`: **Keep going** (overtime rounds at tier 4, in `thinkaBonus_t1wN`) → **Depot Bonus** (the week's job from `common/reboot_bonus.js`) → **Reboot** (`reboot.html`, the Fix-it Depot's 52 jobs). Grades 4–9 also get a **Work on my cart** card through `ThinkaBonus.addExtra()`.

---

### W1 Knowing Your Computer · The Workshop · module `bench` (FULL BUILD DETAIL)

**The idea:** you are the new tech at Thinka's repair bench. Tickets come in with symptoms. You probe, deduce, fix and test, and then you spec the machine your own game will run on.

#### W1.1 Minute by minute (20 min)
| Clock | Part | Learner screen | What the child does |
|---|---|---|---|
| 0:00–2:00 | Hook | Paused: "Eyes on your facilitator" | Facilitator presses **Projector → Ticket 0** on the live board. The projector shows: *"Screen black. Fan spinning. Caps Lock light comes on. What do you check first?"* Hands up. There is no single right answer; the point is that the class guesses before it tests |
| 2:00–2:40 | E1 Open her up | Underside of a laptop, cut-paper style | **Drag** 4 screws (Gr 4–6: 2) out to the screw tray. The cover lifts off by itself |
| 2:40–4:10 | E2 Follow the keypress | The board inside, with chips as nodes | **Press any real key.** The Ember signal runs keyboard → processor → memory → screen, and the letter appears on the drawn screen. Then **press Ctrl+S**: the signal runs processor → storage, and a file icon lands on the drive. Gr 7–9 see a hop log with times ("keyboard 1 ms · CPU 0.001 ms · display 16 ms") |
| 4:10–6:00 | E3 Pull a part | Same board | Thinka Bot pulls the memory chip out. **Press a key**: the signal stops at the gap and turns purple. **Drag** the chip back. Then the **probe tool** appears on the cursor: **tap** any chip and the signal runs from the source to that chip and reports ✓ or ✗. Two free probes to try it |
| 6:00–7:00 | E4 Ticket 0 | The full bench layout (§W1.3) | The hook ticket, now for real, with a single fault. Fixing it plays the 600ms signal wipe straight into Ticket 1. There is no Next button |
| 7:00–14:30 | Exercise: tickets 1–6 | Bench | About 75 s per ticket: read, probe, fix, test. After each success the next ticket slides in automatically |
| 14:30–16:30 | Exercise: your machine | Machine builder | Spec the machine your game will run on, within a budget (§W1.5) |
| 16:30–17:00 | Overtime | Bench, Rush tickets | Anyone still working continues. Finishers see Keep going → Depot Bonus ("Laptop in pieces") → Reboot |
| 17:00–20:00 | Share | Share card | Projector: **Shift report** (class total tickets, fewest-probe fix, team totals, gallery of machines). Children tap **I'm done** (`ThinkaClass.finishAndSignOut()`) |

#### W1.2 Explore scenes in detail
| Scene id | Mouse / keyboard | Success | Wrong (purple) | Grade differences |
|---|---|---|---|---|
| `open` | Pointer-drag each screw (min. 40px movement) to the tray rectangle. Click a screw, then the tray, works too | All screws in the tray → the cover slides off (360ms) → `ctx.advance()` | Dropping outside the tray: the screw slides back, with no wrong attempt (it's motor practice) | Gr 4–6: 2 big screws. Gr 7–9: 4 screws, and there is also a ribbon cable to unclip (drag up) |
| `keypress` | Any key (keydown on `window`, ignoring held repeats), then Ctrl+S (`preventDefault` works in Chrome) | Both traces have run → advance | — | Gr 4–6 nodes are labelled **Input · Process · Memory · Output · Storage**. Gr 7–9 labels are **Keyboard controller · CPU · RAM · GPU · Display · SSD**, plus the hop log |
| `pull` | Drag the memory chip back into its socket, then probe 2 chips by tapping | Chip seated + 2 probes → advance | Dropping the chip on the wrong socket: it bounces back, `recordAttempt(false)` | Gr 8–9: a second pull, of the SSD; Ctrl+S now fails with "nowhere to save" |
| `ticket0` | Probe, then drag the fix card onto the bench | Test passes → `ctx.finish()` → wipe → exercise | Wrong fix: the card bounces back with a purple "That part tested fine" | Same mechanic for every grade, with that grade's ticket text |

Counts for explainer stars: drops and probes are not wrong attempts. Only the `pull` misdrop and a `ticket0` wrong fix count.

#### W1.3 Exercise screen layout (1366×657)
- **HUD (48):** `Lessons` · **W1 Fix-it Bench** · chip `Gr 5 · Arcade Crew` · 6 ticket pips + machine pip · score `1 240` · streak `×3` · shift clock `06:12` (counts up, information only) · **Help** (Protea, the existing `#xpHelp`) · Sound.
- **Left rail (300): Ticket card.** Who it's from (an initial avatar and an SA name and place), the complaint in one line, a symptom strip (icons with ✓/✗ for what works), a probe budget (3 dots), and a **Bench manual** hint button.
- **Centre (718): The bench.** The open laptop as a node graph on cut card. Nodes are buttons (`data-critical`). The signal routes between anchors and around Thinka Bot's slot. Probe results show as small tags *in the legend rail under the bench*, not on the art.
- **Right rail (300): Fix drawer.** 4–6 fix cards: parts to swap (hardware), settings to change (software), and actions (save, close apps, charge, reconnect). Drag a card onto the bench, or click the card then click the bench.
- **Status strip (48):** "Probe a part · then drag a fix onto the bench · press any key to test".

#### W1.4 Ticket mechanics
State machine per ticket: `read → probe* → fix → test → (pass → next | fail → fix)`.

- **Probe:** tap a node. The signal animates from the nearest working source to that node (≤700ms) and reports `arrives ✓`, `stops here ✗`, or a reading (Gr 7–9: "RAM 3.7 / 4.0 GB"). The probe budget is 3 (Gr 7–9: 2, plus free log reading). Probing past the budget is allowed but costs −50 score. **A probe is never a wrong attempt**, because gathering information is the skill.
- **Fix:** drag a fix card onto the bench, or onto a node for part swaps.
  - Right fix → **Test** prompt: press any key (or click **Run test**). The full chain lights up, a check badge appears, the score tallies (900ms), and the next ticket slides in.
  - Wrong fix → the card bounces back to the drawer, the node says "That one tested fine", Thinka Bot plays `bump → encourage`, and the attempt counts as a wrong attempt (`recordAttempt(false)`).
- **Hint ladder** (the **Bench manual** button; each press counts as a hint): ① shade the half of the chain where the fault is (this teaches binary search); ② name the area ("between memory and storage"); ③ after 3 wrong fixes on one ticket, offer **Show me**, which plays the probe sequence an expert would use, without dragging the fix in.
- **Score:** base 300 · +100 per unused probe · up to +200 time bonus against a per-grade par (Gr 4: 90 s … Gr 9: 60 s) · streak multiplier for consecutive first-try fixes (×1.2, ×1.5, ×2.0) · Rush tickets (tier 4, opt-in ribbon "Rush? 45 s for ×1.5") in overtime only.
- **Escalation:** tickets 1–2 are tier 1 (one fault, a clear symptom); 3–4 tier 2 (one probe needed to tell two causes apart); 5–6 tier 3 (a misleading symptom, or two faults that must both be fixed). After two first-try successes the next ticket is drawn one tier up; after two misses, one tier down, with a floor of tier 1 and a ceiling of tier 3 inside the required six.

#### W1.5 Your machine (the cart starts here)
- **Gr 4–6, "Build your cabinet":** budget **T$2 000** (Thinka dollars). Choose a screen (small T$300 / big T$700), controls (2 buttons / joystick + 4 buttons / keyboard), speaker (none / mono / stereo), cartridge (8 / 16 / 32 sprite slots) and a colour wrap. A stat card updates live: *battery hours*, *how many enemies the game can have*, *sound*. Going over budget turns the total purple and Done stays disabled. Any valid build counts. The point is the trade-off, so there is no "right" machine.
- **Gr 7–9, "Spec your dev machine":** budget **R6 500**. Choose CPU (2/4/8 cores), RAM (4/8/16 GB), storage (HDD 500 GB / SSD 128 / 256 / 512 GB) and screen (HD / FHD). A benchmark bar shows boot time, "console start" time and how many tabs it can hold. The choice **sets real limits on the cart**: storage tier → cart size limit (16/32/64 KB) and sprite slots; RAM → maximum entities in W7. Gr 8–9 also see the cost per GB, and a "will it fit?" check against the Studio install (6.0 GB).
- Saved to `thinkaCart_t1.machine`. The machine appears on the term map, on the Arcade Night card, and on the parent report ("Built a game machine within a budget").

#### W1.6 Per-grade ticket banks (`lessons/bench-faults.js`)
Ticket kinds: `chain` (probe the node graph), `space` (file manager, free some space), `spec` (Task Manager-style readout), `files` (rebuild a folder tree), `net` (class network). Every template has 3–8 random variables (which port, which key, which app, sizes, names from a South African name pool, places).

| Grade | Required 6 tickets (kinds) | Example faults (tier) | Copy density |
|---|---|---|---|
| 4 | 6 × `chain` (nodes: keyboard, trackpad, processor, screen, speaker, battery/charger) | Mouse unplugged (1) · sound muted vs speaker broken (2: probe the speaker) · brightness at 0 vs screen cable (2) · dead battery *and* charger not in the wall (3: two faults) | 3–5 word labels |
| 5 | 5 `chain` + 1 `space` (simplified) | "Essay gone after a power cut" → never saved: the probe shows memory ✓, storage ✗ (2) · "Laggy with 14 tabs" → memory full, close apps (2) · "Can't save: disk full" (3) | 3–5 words |
| 6 | 5 `chain` + 1 `files`, plus a **hardware or software?** card before probing (a decision step) | USB stick not showing: port vs stick vs needs formatting (2) · headphones silent: jack vs output device setting (2) · app crashes, laptop fine → software (3) | One short sentence |
| 7 | 3 `chain` + 3 `spec` | CPU 98% from a runaway process (2) · RAM 3.8/4 GB, paging (2) · disk at 100% on an HDD → recommend SSD (3) · overheating with blocked vents, **drawn**: a jersey over the vents (3) | One sentence + term tooltips |
| 8 | 2 `chain` + 1 `spec` + 2 `space` + 1 `files` (**CAT: systems technologies**) | Free 6.0 GB for the Studio install from a list with mixed units (KB/MB/GB), with traps (someone's PAT spreadsheet, the only copy of a project) (2–3) · "Will 2 400 photos at 4 MB fit on a 8 GB stick?" (2) · put 12 files into a project tree by extension (`.docx .xlsx .png .mp3 .zip`) and read a path `C:\Users\Thandi\Documents\Studio\hero.png` (2) · OS vs application vs utility software (1) | One sentence + terms |
| 9 | 2 `chain` + 1 `spec` + 2 `net` + 1 `space` (**CAT: systems + networks**) | "This laptop says *Not saving*": probe Wi-Fi on → joined the class network → hub reachable (the **real** round-trip time to `/class/api/ping`) → signed in (2–3) · "The class hub opens but the internet doesn't": LAN without a WAN link, *nothing is broken* (3) · a shared password on a sticky note → change it and turn on a lock screen (2) | One sentence + terms |

**Unit convention (Gr 8–9):** 1 KB = 1 024 bytes, matching the way school CAT textbooks usually teach it. A tooltip notes that drive makers use 1 000. (See open decision 4.)

#### W1.7 Randomisation
- `seed = ThinkaBonus.rng`-compatible mulberry32 of `hash(studentId + ':t1w1:' + attemptNo)`. The player gains `ctx.rng` and `ctx.seed`.
- `BenchFaults.shift(grade, seed)` → 6 tickets: a tier plan, no template twice in one shift, variables drawn from the seed, and names from `lessons/bench-names.js` (60 first names and 30 places across South Africa).
- Overtime tickets (`BenchFaults.next(grade, seed, n)`) never repeat a template within 10 tickets.
- **Fairness test:** for every template and every variable draw, the faults consistent with the symptom strip must be narrowable to one by at most the probe budget (BFS over probe outcomes). Every prop or file named in the ticket text must exist in the art kit.

#### W1.8 Data keys
| Key | Shape | Writer |
|---|---|---|
| `thinkaLesson_t1w1_explainer` / `_exercise` | `"1"` | player (existing) |
| `thinkaMetric_t1w1_explainer` | existing `saveExplainer` payload | player (existing) |
| `thinkaMetric_t1w1_exercise` | `{attempts, wrongAttempts, hintsUsed, stars, timeSec, completedAt, finishedLesson: true, game: 'bench', track: 'g4-9', grade, seed, meta: {tickets: 6, probesUsed, probesSaved, score, firstTryRate, kinds: {chain: 4, space: 2}, faults: ['mute', 'ram-full', …]}}` | `ThinkaMetrics.exerciseDone()` (new caller) |
| `thinkaBest_bench` | `{score, fastestSec, fewestProbes, at}` | `bench.js` via new `ThinkaMetrics.saveBest()` |
| `thinkaRuns_bench` | ring buffer of the last 20 shifts `[ts, score, stars, wrong, hints, seed]` | `bench.js` |
| `thinkaCart_t1` | `{v: 1, grade, machine: {...}, …}` (§8.3) | `common/thinka_cart.js` (new) |
| `thinkaCat_t1` (Gr 8–9) | `{systems: 3}` (stars per CAT strand) | `bench.js` |
| `thinkaLive` | existing; `scene: 'Ticket 3/6'` | player |
| `thinkaBonus_t1w1` | existing; overtime tickets count as bonus rounds | `ThinkaBonus` |

Stars: the fixed rule over the **6 required tickets plus Ticket 0** (wrong = a wrong fix or a misdropped part; hint = a Bench manual press or Show me). The machine builder cannot produce a wrong attempt.

#### W1.9 Files to add or change
| File | Change |
|---|---|
| `appengine/lessons/outline.js` | Add `tracks` to each lesson: `{early: {grades: [1, 3], player: 'computer', bands: …}, studio: {grades: [4, 9], player: 'bench', label: 'Fix-it Bench'}}`. `bandForGrade()` stays. New `trackForGrade(lesson, grade)` |
| `appengine/lessons/load.js` | `resolveSlug()` picks `track.player` by `ThinkaClass.session.grade`. With no session, the `#xpBand` select becomes a grade select (1–9) and is remembered in `thinkaLessonGrade`. Pass `grade` and `seed` to `exercise()` |
| `appengine/lessons/player.js` | `ctx.rng`, `ctx.seed`, `ctx.grade`, `ctx.advance()` (auto-next after 600ms, which hides `#xpNext`), `ctx.score` (HUD), counters reset in `startExercise()`, `finishExercise(result)` → `ThinkaMetrics.exerciseDone({...result, stars, finishedLesson: true})` |
| `appengine/lessons/kit.js` (new) | Shared drag (ghost with `pointer-events:none`, rectangle hit-test, pointer capture, click-click fallback), `routeSignal(svg, fromEl, toEl, avoidRect)`, `legend()`, `hud()`, `layoutGuard()` (adds `data-critical` and warns in the console when outside 1366×657) |
| `appengine/lessons/bench.js` + `bench.css` (new) | Module `ThinkaModules.bench`: `scenes(band, grade)`, `exercise(band, grade, rng)`, ticket engine, machine builder |
| `appengine/lessons/bench-faults.js` (new) | Pure data + generator, loadable in Node for tests |
| `appengine/lessons/bench-names.js` (new) | Name and place pools |
| `appengine/lessons/art/bench-art.js` (new) | Cut-paper SVG strings: laptop underside, board, nodes, cables, jersey-over-vents, file manager window. ≤ 40 KB total |
| `appengine/common/thinka_metrics.js` | `saveBest(game, data)`, `saveRun(game, row)` |
| `appengine/common/thinka_cart.js` (new) | `ThinkaCart.read() / patch(path, value) / version(tag)`. Writes `thinkaCart_t1` (it fits well under `_MAX_VALUE = 200000` in `class_store.py`) |
| `appengine/lessons/bonus-computer.js` | Grade ≥ 4: overtime = `BenchFaults.next()` tickets instead of the multiple-choice questions |
| `appengine/lesson-play.html` | Load `kit.js`, `thinka_cart.js` |
| `appengine/common/progress_catalog.json` | `t1w1` gains `tracks` metadata, used by the roster and reports |
| `build/class_store.py` | `live_status()` passes `scene` through as-is (already does). `reward_summary()` gains the new badges (§8.2). The CSV gains `t1w1_score_best` |
| `build/test_bench.js` (new) | Deterministic shifts per seed; tier plan; no repeated template; BFS solvability within the probe budget; every mentioned prop exists; star rule over required tickets; the machine budget can't be exceeded |
| `build/test_layout_768.js` (new) | CDP at 1366×657 and 1280×640: critical elements in view, no label overlap, a synthetic drag lands, no `#xpNext` shown on Grades 4–9 |
| `build/test_lessons_play.js` | Add Gr 5 and Gr 8 W1 runs: the explainer reaches the exercise with no tap-through, and `thinkaMetric_t1w1_exercise` is written |
| `Makefile` | Add `node build/test_bench.js` and `node build/test_layout_768.js` to `test:` |

---

### W2 Mouse & Trackpad · Firefly Veld · module `precision`

- **Hook:** The facilitator renames and moves 5 files on the projector using only menus, then again with shortcuts. "Which was faster? How much faster?"
- **Explore (5 min, auto-advance):**
  - Gr 4–6 **Gesture gym:** precision taps on shrinking fireflies (the Arcade Pop judgement), drag-paint, shift-click to draw a straight line, right-click to erase, scroll to zoom, Ctrl+Z.
  - Gr 7–9 **Selection mastery:** double-click a word, triple-click a line, shift-click a range, Ctrl-click to pick several, drag-select (lasso), Ctrl+C/X/V/Z/Y.
- **Exercise:**
  - **Gr 4–6, Pixel Forge.** Three **Blueprint** rounds: recreate a target sprite from a bank of 40 (Gr 4: 8×8 with 3 colours; Gr 5: 12×12 with the line and fill tools; Gr 6: 16×16 with the mirror tool and select-move). Each round has a **click par**: the fill and line tools beat pixel-by-pixel clicking, so efficiency is the decision. Press **Check** to compare. Then **Forge your hero** (3 min, free). Gr 6 makes frame 2 by copy-paste-edit. Saved to `thinkaCart_t1.hero`.
  - **Gr 7–9, Desk Speedrun.** An in-page "Signal OS" desktop (a window kit in `lessons/kit-os.js`) runs a seeded sequence of 10 tasks with **splits** and a ghost of your personal best: select files 3–7 and move them into `/Studio/art`; rename `HERO.PNG` → `hero.png`; undo a delete; find "TODO" in `notes.txt` and replace it; sort by size; drag a window to an exact snap zone; zoom a sprite to 400%. A **keyboard-only segment** disables the mouse for 3 tasks (Gr 8–9). The last task sets up your project folder (`/Studio/<title>/art`, `/code`, `/docs`) and draws your hero in the console's sprite editor (the same sprite tool as Pixel Forge).
  - Only browser-capturable shortcuts are used: Ctrl+A/C/X/V/Z/Y/F/S/B/I/U, arrows, Shift/Ctrl+arrows, Home/End, F2, Delete, Enter, Esc. Never Ctrl+W/T/N/Tab, Alt+Tab, Alt+F4 or the Windows key, because Chrome doesn't let a page block them. `build/test_shortcuts.js` asserts the whitelist.
- **Per grade:** Gr 4 blueprints with 3 colours, no timer. Gr 5 line and fill. Gr 6 mirror and 2 frames. Gr 7 a 10-task run with mouse and keys. Gr 8 the run plus file-management tasks (**CAT**). Gr 9 a harder run with a longer keyboard-only segment and a folder-structure brief that must match a naming convention.
- **CAT touchpoint (Gr 8–9), file management:** folders and paths, file extensions and types, sort and search by size/date/type, compressing a folder to `.zip` and comparing sizes, naming conventions. Feeds `thinkaCat_t1.files`.
- **Fast finisher:** Keep going = new seed ("any% run", or harder blueprints) → Depot Bonus "Firefly lantern" → Reboot chapters 5–6 (multi-select and clipboard jobs).
- **Metrics/stars:** wrong = **Check** on a blueprint below 100%, or a wrong action in the speedrun (selecting the wrong file, a wrong target folder). Hint = the ghost overlay (blueprint) or a "show the shortcut" tip (speedrun). Score = accuracy × click par (Forge) or time + 5 s per wrong action (Speedrun). `thinkaBest_forge`, `thinkaBest_speedrun {bestSec, splits[]}`.
- **Projector moment:** **Hero wall**, a grid of every hero sprite (no names unless opted in). The class votes for "best use of 3 colours" with a show of hands.

### W3 Keyboard · Market Lane · module `keyline`

- **Hook:** "Type your full name with your eyes closed. How many mistakes?"
- **Explore:**
  - Gr 4–6: home-row lock-in, using the on-screen keyboard that mirrors real keys (from `lessons/keyboard.js`). A card cover slides over the on-screen keys ("no peeking"), then Shift and the number row.
  - Gr 7–9: text navigation in a code snippet: Ctrl+←/→, Shift+Ctrl+←, Home/End, Ctrl+Backspace, Tab indentation.
- **Exercise:**
  - **Gr 4–6, Stall Rush:** customers queue at your stall with orders (words, then prices like `R12.50`, then short sentences) drawn from a new `keys/src/words.js` pool with South African names, foods and places. Type an order before the customer's patience bar runs out. Streaks give a combo. The tier rises from lowercase to capitals to numbers to punctuation. Last step: **name your game**. The title is painted on your stall sign (`cart.title`) and you pick your controls (arrows or WASD, `cart.controls`).
  - **Gr 7–9, Edit Golf:** 6 holes. Each shows *before* and *after* text or code; make it match in as few keystrokes as possible. Every hole has a **par** (strokes counted, the mouse is disabled), shown as birdie/par/bogey. Holes are generated from templates (rename a variable, swap two lines, fix the brackets, re-indent, delete a word in the middle).
- **Per grade:** Gr 4 home-row-heavy pools and a slower patience bar. Gr 5 full-keyboard words. Gr 6 sentences and numbers. Gr 7 golf on plain text, then JS. Gr 8 golf, then **Doc Lab**. Gr 9 golf at tighter par, then Doc Lab with a longer document.
- **CAT touchpoint (Gr 8–9), word processing: Doc Lab** (`cat/doclab.js`, a contenteditable mini word processor with styles Heading 1/2, Normal and List, plus bold/italic/underline, find & replace, word count and a page-break marker). Task: format the Studio's draft game manual to match a target thumbnail. The rule is **styles, not manual formatting**: Doc Lab checks that headings use the Heading style, not big bold text. Feeds `thinkaCat_t1.docs`.
- **Fast finisher:** Keep going = more customers / more holes → Depot Bonus "Stall sign" → Reboot.
- **Metrics/stars:** wrong = a customer leaves unserved, or a golf hole checked while it doesn't match. Hint = "flash the key" (Rush) or "show the first stroke" (Golf). Score = served × accuracy × combo, or strokes under par. `thinkaBest_stall`, `thinkaBest_golf`. Missed keys merge into `thinkaMetric_keys.missedKeys`.
- **Projector moment:** **Market Dash** practice round (team typing race, §5.1).

### W4 Typing · Market Lane · Evening Rush · module `rush`

- **Hook:** "Is a Grade 9 who types 40 words a minute with 20 mistakes faster than one who types 25 with none?" (Net words per minute.)
- **Explore:** the **benchmark**, a 60-second run on a grade passage. The result is written to `thinkaMetric_keys.baselineWpm`, `baselineAt` and `accuracyPct` (the reports already read `thinkaMetric_keys`). Then "beat your baseline" against a ghost.
- **Exercise:**
  - **Gr 4–6, Evening Rush + Story card:** bigger customer waves (the Stall Rush tier 3–4 at evening speed), then type your game's **story card** (2–3 sentences) and its help text, shown on your cart's title screen. Accuracy matters more than speed: words with typos stay highlighted purple until fixed.
  - **Gr 7, Blueprint typing:** type the cart's **code skeleton** from a printed-style blueprint (`function TIC(){ cls(0); spr(hero,x,y) }`, `init`, `update`, `draw`). Symbol accuracy is scored separately. The skeleton becomes cart v0.0 and runs.
  - **Gr 8, Blueprint (3 min) + Market Ledger (5 min).**
  - **Gr 9, Project spec in Doc Lab (4 min: Goal, Player, Inputs, State, Win/Lose, using Heading styles) + Market Ledger (4 min).**
- **CAT touchpoint (Gr 8–9), spreadsheets: Market Ledger** (`cat/ledger.js`, a 10×20 grid with a formula parser for `+ - * /`, `SUM AVERAGE MIN MAX COUNT IF COUNTIF ROUND`, relative and `$`absolute references, and fill-down). Tasks are generated from the stall's evening takings: line totals `=B2*C2`, `=SUM(D2:D9)`, the best seller `=MAX(...)`, `=IF(D2>100,"Top","")`, and a what-if ("vetkoek goes up to R8, what is the new total?"). The final task balances your own game: points per coin and coins per level, giving a target score for level 1 (`cart.balance`). Feeds `thinkaCat_t1.sheets`.
- **Fast finisher:** Keep going = more rush waves / ledger what-ifs → Depot Bonus "Shop till" → Reboot.
- **Metrics/stars:** wrong = a benchmark-free round under the grade's accuracy floor (Gr 4 85% … Gr 9 95%), or a ledger cell checked with the wrong value. Hint = "show the formula shape" (`=SUM(?:?)`). The benchmark itself never counts as wrong. `thinkaBest_rush`, `thinkaBest_ledger`.
- **Projector moment:** **Market Dash finals**: 3-minute team race (§5.1).

### W5 Sequencing · Karoo Trails · module `route`

- **Hook:** "Give me directions from this classroom to the tuck shop. I'll follow them *exactly*." The facilitator walks into a wall.
- **Explore:**
  - Gr 4–6: Studio Blocks basics in Karoo: a drone delivers water to the windpump using `move`, `turn` and `say` blocks. The signal highlights each block as it runs.
  - Gr 7–9: **Parsons problem**: drag shuffled code lines into order (`init` before `update` before `draw`) and run. The wrong order shows the signal stopping at the line that runs too early.
- **Exercise:**
  - **Gr 4–6, Studio puzzles + Level 1.** Three generated trails (from the new `Maze.Generator`-style generator in `studio/levels.js`, with par blocks), then **Apply**: paint level 1 of your cart on the 12×8 grid (path, koppie, aloe, windpump goal, water drops) and program the intro sequence. Cart → **v0.1**.
  - **Gr 7, Relay Station** (`relay/`, a Human Resource Machine-style puzzle): packets arrive in an INBOX at the Karoo relay. Program the relay worker with `IN`, `OUT`, `COPYTO`, `COPYFROM`, `ADD`, `SUB`. Puzzles: pass-through, swap pairs, add pairs, triple. Each puzzle shows two pars: **size** (instructions) and **speed** (steps). Then cart v0.1: hero moves with `btn()`.
  - **Gr 8–9, Relay (1 puzzle, 2 min) → Network Lab (4 min) → cart v0.1 (4 min).**
- **CAT touchpoint (Gr 8–9), network technologies, internet and e-communication: Network Lab** (`cat/netlab.js`). It draws the **real class network**: the hub laptop as server, every signed-in laptop as a client (from the live report), and this laptop highlighted. Press **Ping** and a packet animates to the hub and back, showing the real round-trip time. Tasks: put the steps of a progress save in order (client → Wi-Fi access point → hub server → reply), sort LAN vs WAN examples, take a URL apart (protocol, domain, path), and trace how an email travels from sender to inbox. Feeds `thinkaCat_t1.networks`.
- **Fast finisher:** Keep going = more trails / relay puzzles → Depot Bonus "Windpump" → Reboot.
- **Metrics/stars:** wrong = a Run that doesn't reach the goal or produces the wrong outbox. Hint = "highlight the first wrong block/line". Par (blocks, size and speed) drives score, never stars. `thinkaBest_relay_<puzzle>` `{size, steps}`.
- **Projector moment:** **Relay par board**: the smallest solutions per puzzle by team, with the facilitator able to show one solution (opt-in names).

### W6 Algorithms · Fynbos Garden · module `planner`

- **Hook:** "Find the tallest person in the class without measuring everyone twice." Then the **Higher/Lower** binary-search game on the projector (the class guesses a number from 1–100 in 7 tries).
- **Explore:**
  - Gr 4–6: **Sorting network** (CS Unplugged): seed packets travel along lines and swap at each comparator. Race it against sorting one by one.
  - Gr 7–9: linear vs binary search on the Seed Bank, counting steps, with the signal visiting each record.
- **Exercise:**
  - **Gr 4–6, Garden bot puzzles + Enemy rule.** Three puzzles where two plans both work and the shorter one scores (water every protea; a bee that follows a rule). Then **Apply**: give your cart's enemy a rule with `if hero is left of me → move left`, and so on. Gr 5 uses `if/else`. Gr 6 combines two rules and peeks at the JavaScript. Cart → **v0.2**.
  - **Gr 7, Relay with `JUMP`/`JUMPZ`** (max of two, countdown, filter zeros), then write `chase(e)` in Signal Console. Cart v0.2.
  - **Gr 8–9, Seed Bank (5 min) + `score()` function in Signal Console (5 min).**
- **CAT touchpoint (Gr 8–9), database thinking: Seed Bank** (`cat/query.js`). There is a table of 60–120 generated fynbos seed records with typed fields (`species Text`, `colour Text`, `height_cm Number`, `water Text`, `region Text`, `in_stock Yes/No`, `collected Date`). A customer request card ("pink or red, under 60 cm, low water, tallest first") is answered by building a query from chips: **field · operator · value · AND/OR · sort by**. **Run** shows the matching records and a count. **Send to customer** checks the answer. Gr 8 uses one or two criteria and a sort. Gr 9 adds OR, ranges, `contains`, counting, and a "design a field" round (choose the data type). Mistakes like comparing a Number field to text are explained in purple. Feeds `thinkaCat_t1.databases`.
- **Fast finisher:** Keep going = more requests / puzzles → Depot Bonus "Watering robot" → Reboot.
- **Metrics/stars:** wrong = a run that fails the goal, or **Send** with a wrong result set. Hint = "show which record shouldn't be there". Score = par (plan length) or query edits under par. `thinkaBest_planner`, `thinkaBest_query`.
- **Projector moment:** **Higher/Lower rematch**: the whole class against the facilitator.

### W7 Loops · Tidepool Coast · module `tides`

- **Hook:** Clap six times as six instructions, then "repeat 6: clap". "Now do it 600 times."
- **Explore:**
  - Gr 4–6: fold six repeated blocks into `repeat 6` (drag the chunk into the loop), then `forever` and `every 1 second`, using the lighthouse beam.
  - Gr 7–9: the **game loop made visible**: `TIC()` runs 30 times a second and a signal ring pulses per frame. Then a `for` loop draws 10 crabs from an array.
- **Exercise:**
  - **Gr 4–6, Tide puzzles + Game loop.** Three puzzles with par blocks (patrols, crab waves, nested loops for tile patterns in Gr 6), then **Apply**: the enemy patrols `forever`, crabs spawn every 3 s, and the hero has a 2-frame walk. Cart → **v0.3**.
  - **Gr 7, Relay with loops (jump back) + an entity array and a collision loop in the console.** Cart v0.3.
  - **Gr 8–9, collision loop in the console (5 min) + Survey Loop (5 min).** The machine you specced in W1 caps the number of entities.
- **CAT touchpoint (Gr 8–9), information management: Survey Loop** (`cat/survey.js` plus a class hub endpoint). Follow the cycle **question → collect → process → present → decide**: write 3 playtest questions for your cart and choose each answer type (Yes/No, 1–5, a choice). Classmates answer them in W8. Today you practise on a supplied dataset (200 tide-pool sightings) in Market Ledger with `COUNTIF`, `AVERAGE`, fill-down ("a formula filled down is a loop") and a bar chart. Feeds `thinkaCat_t1.info`.
- **Fast finisher:** Keep going = harder loop puzzles → Depot Bonus "Lighthouse lamp" → Reboot, and the Turtle night-sky board (`turtle.html`) for loop art.
- **Metrics/stars:** wrong = a run that fails the goal (or a crash in the console: an uncaught error counts as a wrong run). Hint = "highlight the repeating chunk". `thinkaBest_tides`.
- **Projector moment:** **Loop golf**: the smallest block count for today's hardest puzzle, by team.

### W8 Debugging + Term 1 Checkpoint · Fix-it Depot → Signal Tower · module `launch`

- **Hook:** the CS Unplugged **parity card trick**. The facilitator "detects" which card a child flipped. "How did I find the bug?"
- **Explore (3 min): the Gremlin.** A copy of **your own cart** gets one seeded bug from a catalogue: a swapped sequence step, a loop count off by one, a wrong comparison, a missing block, or for Gr 7–9 `x -= 1` where it should be `+=`, or a misspelled variable. Run it, and the signal stops purple at the first wrong behaviour. **Step mode** (JS-Interpreter, line or block highlight) finds it. Fix it, run, done.
- **Exercise (10 min):**
  1. **Tower Run (6 min).** Eight lamps, one seeded challenge per week, each from that week's generator at the child's grade: a bench ticket, a mini blueprint, a golf hole, a ledger cell or a typing burst, a relay or trail, a plan or query, a loop fold, and a bug. This is **timed with splits** and a personal best, and it is the Term 1 checkpoint evidence (`thinkaTower_t1.lamps`, already read by `reward_summary()`). For Gr 8–9, lamp 8 is **Safe Launch** (below).
  2. **Launch (4 min).** Fix one bug from your own testing, write the bug log line, and press **Launch v1.0**. The cart is copied to the class Arcade (`POST /class/api/carts`). Play two classmates' carts and leave one structured bug report each (*I did… / I expected… / It did…*) or a kind-feedback chip.
- **CAT touchpoint (Gr 8–9), social implications, online safety and solution development: Safe Launch** (`cat/inbox.js`). Triage a 4-email inbox ("Your Studio account is locked, click here" vs a real classmate's playtest note): phish or legit, and spot the clue (sender, link, urgency, spelling). Then a launch checklist: credit remixed sprites (copyright), no personal information in the cart (digital footprint), and a strong passphrase for a pretend account. The playtest survey from W7 opens to classmates, and results arrive in your Ledger. Feeds `thinkaCat_t1.safety` and `thinkaCat_t1.solution`.
- **Share (extended to 5 min, taken from the exercise): Arcade Night** on the projector: carts rotate, the facilitator picks one to play live, and kind awards follow ("Most played", "Best bug report", "Made for Minis").
- **Fast finisher:** keep playing and reviewing carts → Depot Bonus "PATCH program" → Reboot.
- **Metrics/stars:** Tower stars use the rule over 8 lamps (wrong = a failed lamp attempt, hint = a lamp hint). Launch is a completion flag (`thinkaCart_t1.launchedAt`). Bug reports count for the **Kind Reviewer** badge only when the facilitator confirms them.

### 4.9 Per-grade summary
| Gr | W1 | W2 | W3 | W4 | W5 | W6 | W7 | W8 |
|---|---|---|---|---|---|---|---|---|
| 4 | Bench (6 chain) + cabinet | Forge 8×8 + hero | Stall Rush (home row) + title | Rush + story card | Trails + level 1 | Garden bot + `if` enemy | `repeat` patrol | Gremlin + Tower + launch |
| 5 | Bench (+ memory vs storage) + cabinet | Forge 12×12 line/fill + hero | Stall Rush + title | Rush + story | Trails (+ numbers) + level 1 | `if/else` enemy | `forever` + spawns | Same |
| 6 | Bench (+ hardware/software) + cabinet | Forge 16×16 mirror + 2 frames | Stall Rush (sentences) | Rush + story + help | Trails + Peek JS | Two rules + Peek JS | Nested loops, waves | Same |
| 7 | Bench (+ spec) + dev machine | Speedrun | Edit Golf (text → JS) | Blueprint typing v0.0 | Relay + `btn()` v0.1 | Relay jumps + `chase()` v0.2 | Relay loops + arrays v0.3 | Gremlin + Tower + launch |
| 8 | Bench (+ space, files) **CAT systems** | Speedrun + **CAT files** | Golf + **Doc Lab** | Blueprint + **Ledger** | Relay + **Network Lab** + v0.1 | **Seed Bank** + `score()` v0.2 | Collisions + **Survey Loop** v0.3 | Tower (+ **Safe Launch**) + launch |
| 9 | Bench (+ net) **CAT systems/networks** | Speedrun (more keyboard-only) + **CAT files** | Golf (tight par) + **Doc Lab** | **Spec in Doc Lab** + **Ledger** | Relay + **Network Lab** + v0.1 | **Seed Bank** (OR, ranges, types) + v0.2 | Collisions + **Survey Loop** v0.3 | Same + optional TIC-80 port |

### 4.10 Stars, score and metrics, week by week
| Week | Required set (stars counted over this) | Wrong attempt | Hint | Score / personal best key |
|---|---|---|---|---|
| W1 | Ticket 0 + 6 tickets | Wrong fix, misdropped part | Bench manual, Show me | `thinkaBest_bench` |
| W2 | 3 blueprints / 10 speedrun tasks | Check below 100%, wrong action | Ghost overlay, show shortcut | `thinkaBest_forge`, `thinkaBest_speedrun` |
| W3 | 8 customers / 6 holes (+ Doc Lab target) | Customer lost, hole checked unmatched, style check failed | Flash key, first stroke | `thinkaBest_stall`, `thinkaBest_golf` |
| W4 | 2 rush waves / blueprint / ledger 5 cells | Round under accuracy floor, wrong cell | Formula shape | `thinkaBest_rush`, `thinkaBest_ledger` |
| W5 | 3 trails / 3 relays (+ netlab order) | Failed run, wrong order | First wrong block | `thinkaBest_relay_<id>` |
| W6 | 3 puzzles / 3 queries | Failed run, wrong result sent | Odd record out | `thinkaBest_query` |
| W7 | 3 puzzles / console loop | Failed run, runtime error | Repeating chunk | `thinkaBest_tides` |
| W8 | 8 lamps | Failed lamp | Lamp hint | `thinkaBest_tower {sec, splits}` |

The cart step and the creative steps (machine, hero, title, level, launch) **never** create wrong attempts. All exercise metrics are written through `ThinkaMetrics.exerciseDone()` with `track: 'g4-9'`, `grade`, `seed` and `meta.score`.

---

## 5. Class energy

### 5.1 Team races: Market Dash (W3–4, reused in W8 Tower Run)
- **Built on the existing Race hub** (`build/race_hub.py`, `race_ws.py`, `race_rules.py`, `appengine/race.html`, the WebSocket at `/race/ws`, started by Start Class). Additions: a `team` on each connection, rooms per class, and `rules.normalise(grade, cps)`.
- **Teams = tables**, set on the live board (**Teams** panel: auto-balance by grade, or drag names between 4 colour lanes: Sky, Fynbos, Protea, Sun). Saved to `classes[cid].teams`.
- **Fair for mixed grades:** each racer types their **own grade's passage** (Gr 1–3 use Keys lesson letters). Their contribution is **percent of personal par**, where par = max(grade target, 1.05 × their W4 baseline). Each person is capped at 150%, so one fast typist can't carry a team, and a Grade 2 at 100% counts as much as a Grade 9 at 100%. The existing streak rules (`SPEED_AT`, `SHIELD_AT`, `KNOCK_AT`) stay as team power-ups.
- **Projector view** (`race.html?host=1&view=projector`): 4 lanes of market carts along Market Lane, team %, member dots, streak flames, a live feed ("Protea Table: 30-key streak!"), and the join address and QR code (already built, `race/qr.js`). Mock-up: tab **Team race**.
- **Rounds:** 60 s practice in W3, 3 × 60 s finals in W4. The winning team lights a lamp on the class Signal Tower.

### 5.2 A projector moment every week (2 min of Share)
A new `appengine/projector.html` (opened from the live board's **Projector** button on the teacher laptop, fullscreen) polls `GET /class/api/classes/<id>/projector`. Views: W1 Shift report + machine gallery · W2 Hero wall · W3–4 Market Dash · W5 Relay par board · W6 Higher/Lower · W7 Loop golf · W8 Arcade Night. Each view uses only team names and opted-in first names.

### 5.3 Opt-in leaderboards: kind, private, facilitator-controlled
| Board | Default | Who sees it | What it shows |
|---|---|---|---|
| **Personal best** | On | The child only (hub and end of exercise) | Your score vs your best, ghost splits, "+12% on last week" |
| **Team board** | On | Class (projector, hub) | Team totals of personal-par % or the week's score. No individual names |
| **Named board** | **Off** | Projector, when the facilitator turns it on | Top 5 **per grade bracket** (4–6, 7–9). First name + initial. Only children who opted in. Never a bottom list, never a rank number below 5 |
| **Most improved** | Off | Projector | 3 opted-in children with the biggest personal-best gain this week |

- **Child opt-in:** on the hub profile chip, "Show my name on class boards" → progress key `thinkaPref_showName = "1"` (it syncs like any key). The default is off. Grades 1–3 never see the switch.
- **Facilitator control:** the live board's **Boards** panel has the modes Off / Teams / Teams + names, a per-child **Hide** (`students[sid].boardsHidden`, server-only, overrides the opt-in), and **Show on projector**. The facilitator can hide a name but can never force one on.
- **Privacy:** nothing leaves the teacher laptop. Boards never appear on parent reports. Arcade carts show the opted-in name or "A Studio Crew dev".

---

## 6. CAT for Grades 8–9

Each CAT Desk segment is 3–5 minutes inside the lesson, hands-on and offline, in our own tools. Progress lands in `thinkaCat_t1` (stars per strand) and in one plain-language line on the parent report ("Explored Computer Applications Technology foundations: spreadsheets, databases, networks and online safety"). The words are written out in full because `build/test_report_copy.js` rejects acronyms.

| Week | CAT touchpoint | In-house tool | Gr 8 | Gr 9 | Prepares for Grade 10 CAT |
|---|---|---|---|---|---|
| W1 | Hardware, software, storage units (bits → bytes → KB → MB → GB → TB) | Fix-it Bench `space`, `spec`, `files` tickets | Mixed units, will-it-fit, OS vs application vs utility | Plus cost per GB, upgrade advice | **Systems Technologies** (hardware, software, storage and memory, computer management) |
| W1 (Gr 9) | LAN, client–server on the real hub, safe credentials | Bench `net` tickets | — | Not-saving diagnosis, LAN without WAN | **Network Technologies** |
| W2 | File management | Desk Speedrun (Signal OS) | Paths, extensions, sort/search, zip | Naming conventions, folder brief | **Systems Technologies**: file management |
| W3 | Word processing | Doc Lab | Styles, find & replace, word count | Longer document, page breaks | **Word Processing** (Solution Development) |
| W4 | Spreadsheets | Market Ledger | `SUM`, `AVERAGE`, `MAX`, cell references, fill-down | `IF`, `$` absolute references, what-if | **Spreadsheets** (Solution Development) |
| W4 (Gr 9) | Planning a solution | Project spec in Doc Lab | — | Goal, inputs, state, win/lose | **Solution Development** (planning) |
| W5 | LAN/WAN, client–server, internet, URLs, email | Network Lab (the real class hub) | Request order, LAN vs WAN, URL parts | Plus the email path | **Network Technologies**, **Internet Technologies** (e-communication) |
| W6 | Database thinking | Seed Bank | Fields, records, 1–2 criteria, sort | OR, ranges, data types, count | **Databases** (Solution Development) |
| W7 | Information management | Survey Loop + Ledger | Question → collect → process → present | Plus chart choice and conclusions | **Information Management** (the skills the CAT practical assessment task uses) |
| W8 | Social implications, online safety | Safe Launch inbox + checklist | Phishing clues, passphrases, credit | Plus digital footprint | **Social Implications** |
| W8 | Testing and evaluating a solution | Launch + bug reports + survey results | Bug log | Evaluate against the spec | **Solution Development** (testing) |

Grade 7 gets the non-CAT versions of the same tickets and tasks (architecture, editor workflow, relay), so the Grade 8 CAT layer feels like a step up rather than a separate subject. **Check before building:** the Grade 10 area names above follow the CAPS CAT structure as I understand it. Malcolm or a CAT teacher should confirm them against the current CAPS document (see open decision 4).

---

## 7. Borrowed from

| Mechanic | Borrowed from | Where we use it |
|---|---|---|
| Input → process → output → storage as a visible pipeline | Code.org *How Computers Work*, CS Discoveries Unit 2 | W1 signal chain, E2 keypress trace |
| Blocks ↔ text toggle, sprite-based games | Code.org Game Lab / App Lab | Studio Blocks "Peek at the code" (Gr 6), the shared cart runtime |
| Typed code driving a hero through levels | CodeCombat | Signal Console carts, Gr 7–9 W5–W8 |
| Inbox/outbox workers, tiny instruction set, size and speed par | Human Resource Machine / 7 Billion Humans | Relay Station W5–W7 |
| Make, share, play and remix a classmate's project, with credit | Scratch | Arcade gallery, remix with a credit line, Made for Minis |
| Sorting networks, binary search guessing, parity card trick | CS Unplugged | W6 explore, W6 projector, W8 hook |
| Projector question, everyone answers on a device, team points and power-ups | Kahoot / Blooket | Projector moments, Higher/Lower, Market Dash streak power-ups |
| One shared class world that everyone contributes to | Minecraft Education | Class Signal Tower lamps lit by team wins; term map |
| WPM/accuracy, ghost racing, streak boosts | TypingClub / Nitro Type | W4 benchmark and ghost, Market Dash |
| Guided puzzles first, then a free-build mode | Tynker | Each week: required puzzles → "Apply to your cart" |
| Fewest keystrokes with par | VimGolf | Edit Golf W3 |
| Splits and a personal-best ghost | Speedrunning timers | Desk Speedrun W2, Tower Run W8 |
| Deduction with limited probes | Mastermind-style deduction puzzles | Fix-it Bench probes |
| Put shuffled lines of code in order | Parsons problems (CS education research) | W5 Gr 7–9 explore |
| TIC-80 API shape (`TIC()`, `spr`, `btn`, 240×136) | TIC-80 | Signal Console, and the Gr 9 port extension |

All art, names and worlds are our own. We borrow mechanics only.

---

## 8. Fitting into the existing systems

### 8.1 Lesson ids, stars, bonus chain
- Ids stay `t1w1`…`t1w8`. Grades 4–9 write the same `thinkaLesson_t1wN_*` flags and `thinkaMetric_t1wN_*` metrics, plus `track: 'g4-9'`. `lesson_flags()` and `lesson_metrics()` in `class_store.py` need no logic change, only the new exercise metric being written (§1, last row).
- Stars come from the existing `ThinkaMetrics.explainerStars()` rule, reused for exercises over the required set.
- After the required set, `ThinkaPlayer.finishExercise()` → `ThinkaBonus.offerKeepGoing()` (existing) → Keep going (tier-4 rounds) → Depot Bonus (`reboot_bonus.js` `JOBS[week]`, already Grades 4–9) → Reboot. `ThinkaBonus.addExtra()` adds **Work on my cart**. The bonus keeps its rule: it never writes lesson stars.

### 8.2 XP and badges
XP is unchanged (`reward_summary()`: explainer 10, exercise stars × 5, bonus XP). Because the exercise metric is now written, Grades 4–9 earn exercise XP properly for the first time. New badges in `common/thinka_rewards.js` `BADGES` and `reward_summary()`:

| Badge | How |
|---|---|
| Bench Tech | 6 tickets in a shift with no wrong fix |
| Pixel Perfect | 3 blueprints at par clicks or better |
| Speedrunner | Beat your own speedrun or Tower Run best 3 times |
| Under Par | Any golf hole, relay or puzzle under par |
| Shipped | Launch cart v1.0 |
| Playtested | Your cart played by 5 classmates |
| Made for Minis | Your cart played by a Grade 1–3 classmate |
| Kind Reviewer | A bug report the facilitator marks helpful |
| CAT Desk (Gr 8–9) | All 8 CAT strands at 1★ or more (stitched with 8 segments) |

### 8.3 The cart (`thinkaCart_t1`, synced progress key, ≤ 40 KB)
```json
{"v": 1, "grade": 8, "title": "Dune Dash", "controls": "arrows",
 "machine": {"cpu": 4, "ramGb": 8, "storage": "ssd256", "cartKb": 32, "sprites": 32, "maxEntities": 24},
 "hero": {"w": 16, "h": 16, "palette": 16, "frames": ["<base36 pixels>", "<frame 2>"]},
 "story": "…", "balance": {"pointsPerCoin": 10, "target": 300},
 "level": {"w": 12, "h": 8, "tiles": "…"},
 "code": {"kind": "js", "src": "function TIC(){…}"},
 "versions": [{"tag": "v0.1", "week": 5, "at": 1772450000}],
 "bugs": [{"week": 8, "found": "…", "fixed": true}],
 "credits": [], "launchedAt": 0}
```
Launch copies the cart to the server (`data['carts'][classId]`, the same shape and limits as `add_pattern()`: 40 per class, newest kept). Plays and bug reports are counted there.

### 8.4 Live board (`live.html`, `live.js`)
New panels: **Teams** (auto-balance by grade, drag names), **Boards** (Off / Teams / Teams + names, per-child Hide), **Projector** (open the projector view for this week), **Arcade** (hide a cart, mark a bug report helpful). Tiles show the track (`Gr 8 · Ticket 4/6`), which `live_status()` already passes through as `scene`.

### 8.5 Parent report (`report.js`, `common/report-copy.js`)
Two new lines for Grades 4–9: **Term project** ("Built and launched a game called Dune Dash, version 1.0, played 14 times by classmates") and, for Grades 8–9, **Computer Applications Technology foundations** (the strands reached). Sentences go into the sentence bank and pass `build/test_report_copy.js` (no acronyms, ≤ 30 words, the child's first name, never a pronoun).

### 8.6 API additions (`build/class_api.py`, `build/class_store.py`)
`GET|POST /class/api/classes/<id>/teams` · `GET|POST /class/api/classes/<id>/boards` · `GET|POST /class/api/classes/<id>/projector` (teacher-gated, like `/today`) · `POST /class/api/carts` · `GET /class/api/carts` · `POST /class/api/carts/<id>/play` · `POST /class/api/carts/<id>/report` · `POST /class/api/survey` · `GET /class/api/survey?cartId=` (learner, token-gated like `/patterns`). The Race hub gains team rooms. If new Python modules are added, they also go on the copy line in `build/pack_offline.sh` (line 58).

---

## 9. Reused vs new, build checklist and estimates

### 9.1 Reused as-is or nearly
Lesson player and loader (`player.js`, `load.js`), `ThinkaMetrics`, `ThinkaBonus` + `reboot_bonus.js` + Reboot, `ThinkaBot`, `thinka-sfx.js`, tokens and fonts (Bricolage, Andika, JetBrains Mono are already bundled), class sync and tap sign-in, live board `today`/control, Race hub + QR, Keys (`keys/src/levels.js`, `thinkaMetric_keys`), the Arcade Pop judgement (W2 explore), Ace + JS-Interpreter (Pond), Turtle night-sky board, the patterns store pattern (`add_pattern`) for carts, report page and copy test, `chrome_cdp.js` for browser tests.

### 9.2 New
Shared kit (`lessons/kit.js`, `kit-os.js`), eight Grades 4–9 lesson modules, `studio/` (cart runtime, Studio Blocks, Signal Console, sprite editor, tile editor, level generator), `relay/`, `cat/` (doclab, ledger, netlab, query, survey, inbox), `projector.html`, board/team/cart/survey APIs, new badges.

### 9.3 Checklist (sizes in build-days, one Claude-assisted builder)
**M** = must for the arc · **S** = should · **C** = could (cut first).

| # | Due | Step | Files | Tests | Days | Tier |
|---|---|---|---|---|---|---|
| K1 | 22 Jan | Kit + player upgrades (drag fix, `ctx.advance/rng/grade/score`, exercise metric, counter reset) | `lessons/kit.js`, `player.js`, `thinka_metrics.js` | `test_lessons_play.js`, `test_layout_768.js` | 3 | M |
| K2 | 22 Jan | Grade tracks in outline/loader, grade select fallback | `outline.js`, `load.js`, `progress_catalog.json` | `test_lessons.js` | 1 | M |
| K3 | 22 Jan | 768 layout + drag CDP test | `build/test_layout_768.js`, `Makefile` | itself | 1.5 | M |
| W1a | 29 Jan | Fix-it Bench: engine, faults, names, art, CSS, overtime | `lessons/bench*.js`, `bench.css`, `art/bench-art.js`, `bonus-computer.js` | `test_bench.js` | 6 | M |
| W1b | 29 Jan | Machine builder + `ThinkaCart` | `bench.js`, `common/thinka_cart.js` | `test_bench.js`, `test_class_sync.js` | 2 | M |
| B1 | 29 Jan | Teams + Boards panel + opt-in pref + projector page (W1 view) | `live.*`, `projector.html`, `class_api.py`, `class_store.py`, hub chip | `test_class.py`, `test_class_browser.js` | 4 | M |
| R1 | 29 Jan | New badges + report lines | `thinka_rewards.js`, `class_store.py`, `report-copy.js` | `test_rewards.js`, `test_report_copy.js` | 1.5 | S |
| **P0** | | **Before Week 1** | | | **19** | |
| W2a | 5 Feb | Sprite editor + Pixel Forge | `studio/sprite.js`, `lessons/precision.js` | `test_precision.js` | 3.5 | M |
| W2b | 5 Feb | Signal OS kit + Desk Speedrun + CAT file tasks + shortcut whitelist | `lessons/kit-os.js`, `precision.js` | `test_shortcuts.js` | 4 | M |
| W3a | 12 Feb | Stall Rush + word pools | `lessons/keyline.js`, `keys/src/words.js` | `test_keys.js` | 2 | M |
| W3b | 12 Feb | Edit Golf | `keyline.js` | `test_golf.js` (par solvable) | 2.5 | M |
| W3c | 12 Feb | Doc Lab | `cat/doclab.js` | `test_cat.js` | 3 | S |
| W3d | 12 Feb | Market Dash teams + normalisation + projector lanes | `race_hub.py`, `race_rules.py`, `race/client.js`, `race.html` | `test_race.py` | 3.5 | M |
| W4a | 19 Feb | Benchmark, story card, blueprint typing | `lessons/rush.js` | `test_keys.js` | 2 | M |
| W4b | 19 Feb | Market Ledger (formula parser, fill-down) | `cat/ledger.js` | `test_ledger.js` | 4.5 | M |
| W5a | 26 Feb | Cart runtime + Studio Blocks + tile editor + level generator | `studio/engine.js`, `studio/blocks.js`, `studio/tiles.js`, `studio/levels.js`, `lessons/route.js` | `test_studio.js` (BFS-checked levels) | 8 | M |
| W5b | 26 Feb | Signal Console (Ace, sandboxed iframe runner for play, JS-Interpreter step mode) | `studio/console.js`, `studio/runner.html` | `test_studio.js` | 4 | M |
| W5c | 26 Feb | Relay Station | `relay/relay.js`, `relay/puzzles.js` | `test_relay.js` | 4.5 | S |
| W5d | 26 Feb | Network Lab | `cat/netlab.js` | `test_cat.js` | 2 | S |
| W6 | 5 Mar | Planner puzzles + sorting network + Seed Bank | `lessons/planner.js`, `cat/query.js` | `test_query.js` | 5.5 | M |
| W7 | 12 Mar | Tide puzzles + console arrays + Survey Loop | `lessons/tides.js`, `cat/survey.js`, API | `test_cat.js`, `test_class.py` | 5 | M/S |
| W8 | 19 Mar | Gremlin, Tower Run 4–9, Launch + Arcade + bug reports, Safe Launch | `lessons/launch.js`, `cat/inbox.js`, carts API, `projector.html` | `test_launch.js`, `test_class.py` | 7.5 | M |
| **P1** | | **Weeks 2–8** | | | **≈ 61.5** | |
| | | **Total** | | | **≈ 80** | |

Each step must pass `make test` (with the new tests added to the `test:` target), `make games` (only Closure-compiled games are affected: none of the new modules need compiling, because they load as plain scripts like `lessons/*.js`), and `make offline`, then be checked on a real 1366×768 laptop over the class hub before it goes into the Drive ZIP.

**Cut line (≈ 68 days in total, ≈ 49 of them in February–March):** drop W3c Doc Lab (Gr 8–9 do Edit Golf on a manual instead), W5c Relay Station (Gr 7 uses Parsons problems + the console), W5d Network Lab (folded into Gr 9 W1 `net` tickets), Survey Loop (W7 uses the supplied dataset only) and Most improved. The arc, the cart, W1 Bench, Ledger, Seed Bank, Market Dash and Arcade Night all survive. P1 after the cuts is still about 7 days of work per class week, which is more than one builder can do while supporting live classes. If there is no second builder, Studio Blocks can ship W5 with move/turn/say only and add `if`/loops in W6–W7.

### 9.4 Risks
| Risk | Mitigation |
|---|---|
| JS-Interpreter is too slow for a 30 fps game loop on cheap laptops | Play carts in a sandboxed `<iframe sandbox="allow-scripts">` running native JS, with a frame budget. Use JS-Interpreter only for step mode and debugging. Cap entities from the W1 machine spec |
| Studio is a lot of new code in a short time | Lean block set first. Weekly tests with BFS-checked levels. The cut line above |
| Mixed-grade team races feel unfair | Personal-par normalisation, a 150% cap, and the Teams panel's auto-balance by grade |
| Children see their name ranked | Names off by default, opt-in only, top 5 per grade bracket, facilitator Hide, no bottom lists |
| Browser-reserved shortcuts close the lesson tab (Ctrl+W) | Whitelist test; never ask for reserved shortcuts |
| A child misses a week and the cart has a gap | Each week's Apply step has a **starter part** ("use a Studio hero") so the cart always runs; the Catch up card fills it in later |

---

## 10. Open decisions for Malcolm

1. **Grade 7–9 coding engine: in-house Signal Console or real TIC-80?** TIC-80 needs installing on every laptop, saves carts on that laptop only (so the project wouldn't follow the child), runs Lua, and gives us no telemetry or stars. **Default: in-house Signal Console** with a TIC-80-style API, and TIC-80 as an optional Grade 9 port (facilitator check-off) in W7–W8.
2. **Build capacity.** P0 is ≈19 days before Mon 1 Feb. The full plan is ≈80 days, and ≈68 with the cut line. **Default:** ship K1–K3, W1 Bench, the machine builder and Teams/Boards by 29 Jan, take the cut line, and add a second builder for February–March. Without one, use the lean Studio fallback (move/turn/say blocks in W5, `if` in W6, loops in W7) and drop Relay Station entirely.
3. **Names on leaderboards.** **Default:** teams and personal bests only for Grades 4–6. Opt-in named top 5 per grade bracket for Grades 7–9, off until the facilitator switches it on for a lesson.
4. **CAT depth and conventions for Grades 8–9.** **Default:** 3–5 minute CAT Desk segments inside the existing 20 minutes (no extra lesson), Grade 7 gets the non-CAT versions, 1 KB = 1 024 bytes, and the Grade 10 area mapping in §6 is checked against current CAPS by a CAT teacher before W3.
5. **Do Grade 1–3 children join team races and Arcade Night?** **Default: yes.** They race on their own Keys passages through personal-par normalisation and can play the older children's carts (Made for Minis). The facilitator can leave a Grade 1–3 table out of a race from the Teams panel.
