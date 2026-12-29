# Thinka Quest (was "Thinka Bot's 3D Maze"): plan, themed sections and the 2D port

Status: **maze3d-replace-2d, phase 1 done (Cycle 15, 29 Dec 2026).** Phases 2 and 3 follow (§0.3).
Read with: `thinka-quest-levels.md` (how to write and check a level), `term1-2027-plan.md` (whole school) and `gr4-9-term1-plan.md` (Thinka Studio).

> **Decision (29 Dec 2026, Malcolm 08:00 / 08:06):** drop the 2D maze and put everything in the 3D world. Every 2D level is ported one for one; the 3D world becomes its own part of the offering, **Thinka Quest**, a main component of the learning (like Rodocodo) with many levels in themed learning sections. Name from `decisions['mazeAdventureName']` (default "Thinka Quest"). Files and progress keys keep the `maze3d` name.
> **Added 10:20 / 10:21:** 100+ hand-designed levels organised by theme; two map types (the 3D grid world now, a side-view 2D platformer later), each level declaring its challenge type; levels tied to lesson weeks and opened directly after a lesson.
> **Required (10:22):** every level passes the completability checker (`build/quest_check.js`, `make test-quest`, run by `make test-levels`), extended in the same build for each new mechanic, block, challenge type or map type.

## 0. Thinka Quest as its own part of Thinka

### 0.1 Where it lives

- **Home** (`index.html`): a big Thinka Quest tile beside Games, under this week's lesson. It names the world to play next. It is not behind the Games lock (sections are opened by the Teacher instead).
- **Thinka Quest home** (`quest.html`): the world map. One stop per section along a winding trail, each with its own picture. The next section glows and Thinka Bot waves from it ("Tap!"). Closed sections show a padlock, planned ones are faded with "Soon". A section opens its level picker: numbered stones on a trail, done ones teal with stars, the next one pulsing coral with Thinka Bot, later ones locked until the one before is done (a Teacher in preview sees all), and one big **Play ▶**.
- **The game** (`maze3d.html`): "← Map" goes back to the section; the header shows the section name and its level dots; winning the last level of a section shows "Map →".
- **Games page** (`games.html`): Thinka Quest is no longer a game card there (20 games in 4 groups).
- **Teacher Dashboard** (`live.html` → Activities & Reports → **Thinka Quest** → Choose sections): one card per section with Open / Closed (coming-soon sections greyed), "Open Thinka Quest" (Teacher preview) and a note of what children can play. Saved on the class record (`POST /class/api/classes/<id>/quest`, synced to children by `common/class_sync.js` as `ThinkaClass.questSections`) or, on one laptop, in `localStorage.thinkaQuestSections` (`common/quest_gate.js`). Until the Teacher chooses, every section that has levels is open.
- **Grades:** each level carries `grades`. A signed-in child sees only the levels for their grade in each section (the picker, the header dots and "next level"); a Teacher sees all.

### 0.2 Levels as data (built in phase 1)

- One plain-text file per section, `quest/<section>.txt`, plus `quest/sections.txt` (the world-map order, concept, look, lesson weeks, status, planned size, sources). Maps are readable text grids written as `ground | things` (`#` bush, `.` water, `0-4` path height, `=` bridge; `> < ^ v` Thinka Bot, `F` flag, `*` star, `R` rock, `B` button). Programs are short (`F F R 3[F P]`).
- `make quest-levels` (`build/pack_quest.js`, also run by `make games`) packs them into `appengine/maze3d/quest-data.js`, a plain script, so levels work offline with no server. `make test-quest` fails if the packed file is stale or a text file has a typo (with its line).
- Every level has a **stable name** (`karoo-two-bends`, opened with `maze3d.html?id=karoo-two-bends`, for after-lesson suggestions) and a **number** (progress key `maze3d<n>`; never reused, new levels take the next number). The first 9 levels kept their numbers and progress.
- Every level declares its **map type** (`grid3d` now; `platform2d`, the side-view platformer, is declared and refused by the checker until it is built in maze3d-more-levels), its **challenge** (`build` or `debug`), its **grades**, the **lessons** it reinforces (`t1w5` = Term 1 Week 5) and its **concepts** (`sequencing turns`).
- Ported levels name their 2D original (`ports: 2d:1/turns/3`). `build/test_quest_ports.js` (run by `make test`) lists what is still to port and fails if a port is wrong, doubled, not one for one, missing from a unit marked done, or if the table below is stale.

### 0.3 Phases

| Phase | What | Status |
|---|---|---|
| **1** | Own home (Home tile, `quest.html` world map + section picker, out of the Games list, Teacher Dashboard section control), levels as packed text data with ids / map type / challenge / grades / lessons / concepts, open by id, checker extended (tags, sections, platform2d refused, debug fixes by add / remove / change), the porting table and coverage test, **Karoo Trails built end to end** (the 2 sequencing levels + 2D Stage 1 sequencing and turning, 20 levels one for one), 2D Stage 1 debugging (9) ported into Fix-it Depot, the other 7 Cycle 9 levels moved into Fynbos Garden, Tidepool Coast and Fix-it Depot, section looks (Karoo, Fynbos, Tidepool, Depot), bot touch-ups | **done (Cycle 15)** |
| **2** | Port every remaining 2D level one for one (table below), adding what they need, each in the checker in the same build: Repeat until, If path, If / else, nested loops, collecting with Pick up, functions (with inputs), variables, while, and / or / not, keys and doors, teleporters, one program for many mazes (multi-maze solver). Fill Fynbos Garden, Tidepool Coast and Fix-it Depot, then build Firefly Veld, Safari Trail, Robot Lab, Market Lane, Space Station with their looks. Split across cycles. | to do |
| **3** | Point every lesson link that opens the 2D maze at its Quest counterpart (table below), redirect old `maze.html?stage=…` URLs, map 2D progress (`maze_g*`), rewards, live board and CSV to Quest, carry over the Maze Maker and Play-Swap where they still exist, retire the 2D maze and its obsolete tests. Keep the no-WebGL view and keep it light. | to do |

New levels beyond the port (and the 2D platformer) are maze3d-more-levels.

### 0.4 Themed layout for 100+ levels

Each section teaches one concept with its own look. Term 1 worlds first (W5–W8), then the new sections. Planned sizes are in `quest/sections.txt` (136 levels in all); each section is about 12–22 levels, shown as one trail in the picker (8 stones a row). Levels inside a section go from the easiest to the hardest, never several near-identical levels in a row, and each new block arrives with a "New block!" card. Grades 1–3 see the gentle levels of a section; Grades 4–9 see the levels tagged for them (fewer, harder).

### 0.5 The porting table (generated)

Every 2D level in the repo, its Quest section and status. Refresh with `node build/quest_ports.js --write-doc` after porting; `build/test_quest_ports.js` fails if this table does not match the level data.

<!-- quest-port-table:start (generated by node build/quest_ports.js --write-doc) -->
**Sections (world-map order).** Planned levels add up to 136. Built today: 38 levels.

| # | Section | Concept | Look | Status | Levels now | Planned | Where the levels come from |
|---|---|---|---|---|---|---|---|
| 1 | **Karoo Trails** (`karoo`) | Sequencing | karoo | built | 22 | 22 | 2D Stage 1 sequence + turns (20), Quest levels 1-2 |
| 2 | **Fynbos Garden** (`fynbos`) | Algorithms | fynbos | started | 3 | 16 | Quest levels 3-5, 2D Stage 2 long sequences (10), Maze Worlds 1-2, 1 new |
| 3 | **Tidepool Coast** (`tidepool`) | Loops | tidepool | started | 2 | 20 | Quest levels 6-7, 2D Stage 2 repeat (10), Stage 3 collecting (5), Maze Worlds 3-5 |
| 4 | **Fix-it Depot** (`depot`) | Debugging | depot | started | 11 | 15 | 2D Stage 1 debugging (9), Stage 2 debugging loops (4), Quest levels 8-9 |
| 5 | **Firefly Veld** (`firefly`) | Conditions | firefly | planned | 0 | 12 | 2D Stage 4 repeat until (3) + if path (3), Stage 5 if / else (1), Maze Worlds 6-7, new levels |
| 6 | **Safari Trail** (`safari`) | Loops inside loops | safari | planned | 0 | 13 | 2D Stage 3 nested loops (4) + fewer blocks (4), Maze Worlds 8-10, new levels |
| 7 | **Robot Lab** (`robotlab`) | Functions | robotlab | planned | 0 | 12 | 2D Stage 6 functions and Stage 9 functions with inputs (units still empty), new levels |
| 8 | **Market Lane** (`market`) | Variables | market | planned | 0 | 12 | 2D Stage 7 counting + while (units still empty), Maze Worlds bonus 11 and 13 (keys), new levels |
| 9 | **Space Station** (`space`) | Logic and solvers | space | planned | 0 | 14 | 2D Stage 8 and / or / not + wall following (1), Stage 9 solvers, Maze Worlds bonus 12, 14, 15 (teleporters), new levels |

**Every 2D level** (89: 29 ported, 60 to do). Status "ported" means a Quest level names it in `ports:`; `node build/test_quest_ports.js` checks this table against the level data.

| 2D level | What it is | Quest section | Needs | Status |
|---|---|---|---|---|
| `2d:1/sequence/1` | Stage 1 First steps · Sequencing | Karoo Trails | Move forward | ported → `karoo-one-step` (10) |
| `2d:1/sequence/2` | ″ | Karoo Trails | Move forward | ported → `karoo-two-steps` (11) |
| `2d:1/sequence/3` | ″ | Karoo Trails | Move forward | ported → `karoo-long-walk` (12) |
| `2d:1/sequence/4` | ″ | Karoo Trails | Move forward | ported → `karoo-this-way` (13) |
| `2d:1/sequence/5` | ″ | Karoo Trails | Move forward | ported → `karoo-other-way` (14) |
| `2d:1/sequence/6` | ″ | Karoo Trails | Move forward | ported → `karoo-three-steps` (15) |
| `2d:1/sequence/7` | ″ | Karoo Trails | Move forward | ported → `karoo-five-steps` (16) |
| `2d:1/sequence/8` | ″ | Karoo Trails | Move forward | ported → `karoo-short-and-sweet` (17) |
| `2d:1/sequence/9` | ″ | Karoo Trails | Move forward | ported → `karoo-little-trail` (18) |
| `2d:1/sequence/10` | ″ | Karoo Trails | Move forward | ported → `karoo-far-flag` (19) |
| `2d:1/turns/1` | Stage 1 First steps · Turning | Karoo Trails | Move forward, Turn left / right | ported → `karoo-one-bend` (20) |
| `2d:1/turns/2` | ″ | Karoo Trails | Move forward, Turn left / right | ported → `karoo-left-bend` (21) |
| `2d:1/turns/3` | ″ | Karoo Trails | Move forward, Turn left / right | ported → `karoo-two-bends` (22) |
| `2d:1/turns/4` | ″ | Karoo Trails | Move forward, Turn left / right | ported → `karoo-three-bends` (23) |
| `2d:1/turns/5` | ″ | Karoo Trails | Move forward, Turn left / right | ported → `karoo-long-way-round` (24) |
| `2d:1/turns/6` | ″ | Karoo Trails | Move forward, Turn left / right | ported → `karoo-long-then-right` (25) |
| `2d:1/turns/7` | ″ | Karoo Trails | Move forward, Turn left / right | ported → `karoo-long-then-left` (26) |
| `2d:1/turns/8` | ″ | Karoo Trails | Move forward, Turn left / right | ported → `karoo-u-turn` (27) |
| `2d:1/turns/9` | ″ | Karoo Trails | Move forward, Turn left / right | ported → `karoo-tall-u` (28) |
| `2d:1/turns/10` | ″ | Karoo Trails | Move forward, Turn left / right | ported → `karoo-round-the-koppie` (29) |
| `2d:1/debug/1` | Stage 1 First steps · Debugging (fix-it) | Fix-it Depot | Move forward | ported → `depot-one-short` (30) |
| `2d:1/debug/2` | ″ (fix-it) | Fix-it Depot | Move forward | ported → `depot-too-many` (31) |
| `2d:1/debug/3` | ″ (fix-it) | Fix-it Depot | Move forward, Turn left / right | ported → `depot-which-turn` (32) |
| `2d:1/debug/4` | ″ (fix-it) | Fix-it Depot | Move forward, Turn left / right | ported → `depot-mixed-up-turns` (33) |
| `2d:1/debug/5` | ″ (fix-it) | Fix-it Depot | Move forward | ported → `depot-one-too-far` (34) |
| `2d:1/debug/6` | ″ (fix-it) | Fix-it Depot | Move forward | ported → `depot-short-again` (35) |
| `2d:1/debug/7` | ″ (fix-it) | Fix-it Depot | Move forward, Turn left / right | ported → `depot-left-or-right` (36) |
| `2d:1/debug/8` | ″ (fix-it) | Fix-it Depot | Move forward, Turn left / right | ported → `depot-missing-turns` (37) |
| `2d:1/debug/9` | ″ (fix-it) | Fix-it Depot | Move forward, Turn left / right | ported → `depot-swapped-turns` (38) |
| `2d:2/sequence-long/1` | Stage 2 Repetition · Long sequences | Fynbos Garden | Move forward | to do (phase 2) |
| `2d:2/sequence-long/2` | ″ | Fynbos Garden | Move forward, Turn left / right | to do (phase 2) |
| `2d:2/sequence-long/3` | ″ | Fynbos Garden | Move forward, Turn left / right | to do (phase 2) |
| `2d:2/sequence-long/4` | ″ | Fynbos Garden | Move forward, Turn left / right | to do (phase 2) |
| `2d:2/sequence-long/5` | ″ | Fynbos Garden | Move forward | to do (phase 2) |
| `2d:2/sequence-long/6` | ″ | Fynbos Garden | Move forward | to do (phase 2) |
| `2d:2/sequence-long/7` | ″ | Fynbos Garden | Move forward, Turn left / right | to do (phase 2) |
| `2d:2/sequence-long/8` | ″ | Fynbos Garden | Move forward, Turn left / right | to do (phase 2) |
| `2d:2/sequence-long/9` | ″ | Fynbos Garden | Move forward, Turn left / right | to do (phase 2) |
| `2d:2/sequence-long/10` | ″ | Fynbos Garden | Move forward, Turn left / right | to do (phase 2) |
| `2d:2/repeat/1` | Stage 2 Repetition · Repeat loops | Tidepool Coast | Move forward, Turn left / right, Repeat | to do (phase 2) |
| `2d:2/repeat/2` | ″ | Tidepool Coast | Move forward, Turn left / right, Repeat | to do (phase 2) |
| `2d:2/repeat/3` | ″ | Tidepool Coast | Move forward, Turn left / right, Repeat | to do (phase 2) |
| `2d:2/repeat/4` | ″ | Tidepool Coast | Move forward, Turn left / right, Repeat | to do (phase 2) |
| `2d:2/repeat/5` | ″ | Tidepool Coast | Move forward, Turn left / right, Repeat | to do (phase 2) |
| `2d:2/repeat/6` | ″ | Tidepool Coast | Move forward, Turn left / right, Repeat | to do (phase 2) |
| `2d:2/repeat/7` | ″ | Tidepool Coast | Move forward, Turn left / right, Repeat | to do (phase 2) |
| `2d:2/repeat/8` | ″ | Tidepool Coast | Move forward, Turn left / right, Repeat | to do (phase 2) |
| `2d:2/repeat/9` | ″ | Tidepool Coast | Move forward, Turn left / right, Repeat | to do (phase 2) |
| `2d:2/repeat/10` | ″ | Tidepool Coast | Move forward, Turn left / right, Repeat | to do (phase 2) |
| `2d:2/debug-loops/1` | Stage 2 Repetition · Debugging loops (fix-it) | Fix-it Depot | Move forward, Turn left / right, Repeat | to do (phase 2) |
| `2d:2/debug-loops/2` | ″ (fix-it) | Fix-it Depot | Move forward, Turn left / right, Repeat | to do (phase 2) |
| `2d:2/debug-loops/3` | ″ (fix-it) | Fix-it Depot | Move forward, Turn left / right, Repeat | to do (phase 2) |
| `2d:2/debug-loops/4` | ″ (fix-it) | Fix-it Depot | Move forward, Turn left / right, Repeat | to do (phase 2) |
| `2d:3/repeat-collect/1` | Stage 3 Loops and collecting · Collecting (collect) | Tidepool Coast | Move forward, Turn left / right, Repeat, Pick up | to do (phase 2) |
| `2d:3/repeat-collect/2` | ″ (collect) | Tidepool Coast | Move forward, Turn left / right, Repeat, Pick up | to do (phase 2) |
| `2d:3/repeat-collect/3` | ″ (collect) | Tidepool Coast | Move forward, Turn left / right, Repeat, Pick up | to do (phase 2) |
| `2d:3/repeat-collect/4` | ″ (collect) | Tidepool Coast | Move forward, Turn left / right, Repeat, Pick up | to do (phase 2) |
| `2d:3/repeat-collect/5` | ″ (collect) | Tidepool Coast | Move forward, Turn left / right, Repeat, Pick up | to do (phase 2) |
| `2d:3/nested-loops/1` | Stage 3 Loops and collecting · Loops inside loops | Safari Trail | Move forward, Turn left / right, Repeat | to do (phase 2) |
| `2d:3/nested-loops/2` | ″ | Safari Trail | Move forward, Turn left / right, Repeat | to do (phase 2) |
| `2d:3/nested-loops/3` | ″ | Safari Trail | Move forward, Turn left / right, Repeat | to do (phase 2) |
| `2d:3/nested-loops/4` | ″ (collect) | Safari Trail | Move forward, Turn left / right, Repeat, Pick up | to do (phase 2) |
| `2d:3/optimise/1` | Stage 3 Loops and collecting · Fewer blocks | Safari Trail | Move forward, Turn left / right, Repeat | to do (phase 2) |
| `2d:3/optimise/2` | ″ | Safari Trail | Move forward, Turn left / right, Repeat | to do (phase 2) |
| `2d:3/optimise/3` | ″ | Safari Trail | Move forward, Turn left / right, Repeat | to do (phase 2) |
| `2d:3/optimise/4` | ″ | Safari Trail | Move forward, Turn left / right, Repeat | to do (phase 2) |
| `2d:4/until/1` | Stage 4 If blocks · Repeat until | Firefly Veld | Move forward, Turn left / right, Repeat until (new) | to do (phase 2) |
| `2d:4/until/2` | ″ | Firefly Veld | Move forward, Turn left / right, Repeat until (new) | to do (phase 2) |
| `2d:4/until/3` | ″ | Firefly Veld | Move forward, Turn left / right, Repeat until (new) | to do (phase 2) |
| `2d:4/if-path/1` | Stage 4 If blocks · If there is a path | Firefly Veld | Move forward, Turn left / right, Repeat until (new), If path (new) | to do (phase 2) |
| `2d:4/if-path/2` | ″ | Firefly Veld | Move forward, Turn left / right, Repeat until (new), If path (new) | to do (phase 2) |
| `2d:4/if-path/3` | ″ | Firefly Veld | Move forward, Turn left / right, Repeat until (new), If path (new) | to do (phase 2) |
| `2d:5/if-else/1` | Stage 5 Decisions · If / else | Firefly Veld | Move forward, Turn left / right, Repeat until (new), If path (new), If / else (new) | to do (phase 2) |
| `2d:8/wall-follow/1` | Stage 8 True or false · Wall following | Space Station | Move forward, Turn left / right, Repeat until (new), If path (new), If / else (new) | to do (phase 2) |
| `worlds:1` | Straight Trail | Fynbos Garden | Move forward, Turn left / right | to do (phase 2) |
| `worlds:2` | ″ | Fynbos Garden | Move forward, Turn left / right | to do (phase 2) |
| `worlds:3` | ″ | Tidepool Coast | Move forward, Turn left / right | to do (phase 2) |
| `worlds:4` | ″ | Tidepool Coast | Move forward, Turn left / right | to do (phase 2) |
| `worlds:5` | ″ | Tidepool Coast | Move forward, Turn left / right | to do (phase 2) |
| `worlds:6` | ″ | Firefly Veld | Move forward, Turn left / right | to do (phase 2) |
| `worlds:7` | ″ | Firefly Veld | Move forward, Turn left / right | to do (phase 2) |
| `worlds:8` | ″ | Safari Trail | Move forward, Turn left / right | to do (phase 2) |
| `worlds:9` | ″ | Safari Trail | Move forward, Turn left / right | to do (phase 2) |
| `worlds:10` | ″ | Safari Trail | Move forward, Turn left / right | to do (phase 2) |
| `worlds:11` | Key Vault (keys / warps) | Market Lane | keys, doors, teleporters (new) | to do (phase 2) |
| `worlds:12` | ″ (keys / warps) | Space Station | keys, doors, teleporters (new) | to do (phase 2) |
| `worlds:13` | ″ (keys / warps) | Market Lane | keys, doors, teleporters (new) | to do (phase 2) |
| `worlds:14` | ″ (keys / warps) | Space Station | keys, doors, teleporters (new) | to do (phase 2) |
| `worlds:15` | ″ (keys / warps) | Space Station | keys, doors, teleporters (new) | to do (phase 2) |

**2D units with no levels yet** (declared in the 2D curriculum; their Quest sections get new levels instead):

| 2D unit | Quest section |
|---|---|
| `2d:4/debug-conditionals` Stage 4 If blocks · Fixing if blocks | Firefly Veld |
| `2d:5/nested-if` Stage 5 Decisions · Ifs inside ifs | Firefly Veld |
| `2d:5/optimise-decisions` Stage 5 Decisions · Fewer blocks | Firefly Veld |
| `2d:6/function-basic` Stage 6 Functions · Making a function | Robot Lab |
| `2d:6/decompose` Stage 6 Functions · Breaking it down | Robot Lab |
| `2d:6/debug-functions` Stage 6 Functions · Debugging functions | Robot Lab |
| `2d:7/variable-count` Stage 7 Variables · Counting | Market Lane |
| `2d:7/while-condition` Stage 7 Variables · While loops | Market Lane |
| `2d:7/optimise-variables` Stage 7 Variables · Fewer blocks | Market Lane |
| `2d:8/boolean-and-or` Stage 8 True or false · And / or | Space Station |
| `2d:8/boolean-not` Stage 8 True or false · Not | Space Station |
| `2d:9/function-params` Stage 9 Algorithms · Functions with inputs | Robot Lab |
| `2d:9/general-solver` Stage 9 Algorithms · One program, many mazes | Space Station |
| `2d:9/efficiency` Stage 9 Algorithms · Efficiency | Space Station |

**The first 9 Quest levels (Cycle 9)** moved into sections, same numbers and progress keys:

| Quest level | Name | Section |
|---|---|---|
| 1 Walk home | `karoo-walk-home` | Karoo Trails |
| 2 Round the corner | `karoo-round-the-corner` | Karoo Trails |
| 3 Hop the gap | `fynbos-hop-the-gap` | Fynbos Garden |
| 4 Rock and steps | `fynbos-rock-and-steps` | Fynbos Garden |
| 5 Star snacks | `fynbos-star-snacks` | Fynbos Garden |
| 6 Pond loop | `tidepool-pond-loop` | Tidepool Coast |
| 7 Stair tower | `tidepool-stair-tower` | Tidepool Coast |
| 8 Fix the path | `depot-fix-the-path` | Fix-it Depot |
| 9 Bridge home | `depot-bridge-home` | Fix-it Depot |

**Lesson links into the 2D maze** (phase 3 points each at its Quest counterpart):

| Lesson file | Who | Opens | Quest counterpart |
|---|---|---|---|
| `lessons/algorithm.js:166` (Week 6) | Grade 6+ | `2d:1/sequence/1` | `karoo-one-step` |
| `lessons/algorithm.js:167` (Week 6) | Grade 4+ | `2d:4/if-path/1` | not ported yet |
| `lessons/algorithm.js:169` (Week 6) | Grade 2 | `2d:2/sequence-long/6` | not ported yet |
| `lessons/algorithm.js:170` (Week 6) | Grade 1 | `2d:1/turns/1` | `karoo-one-bend` |
| `lessons/loops.js:135` (Week 7) | Grade 4+ | `2d:2/repeat/1` | not ported yet |
| `lessons/loops.js:136` (Week 7) | Grade 3 | `2d:3/nested-loops/1` | not ported yet |
| `lessons/loops.js:137` (Week 7) | Grade 2 | `2d:2/repeat/1` | not ported yet |
| `lessons/loops.js:138` (Week 7) | Grade 1 | `2d:1/turns/6` | `karoo-long-then-right` |
| `lessons/outline.js:123` (Week 5) | early finishers | `2d:1/sequence/2` | `karoo-two-steps` |
| `lessons/outline.js:132` (Week 5) | early finishers | `2d:1/sequence/3` | `karoo-long-walk` |
| `lessons/outline.js:141` (Week 5) | early finishers | `2d:1/sequence/4` | `karoo-this-way` |
| `lessons/sequence.js:329` (Week 5) | Grade 6+ | `2d:1/sequence/1` | `karoo-one-step` |
| `lessons/sequence.js:330` (Week 5) | Grade 3 | `2d:3/repeat-collect/1` | not ported yet |
| `lessons/sequence.js:331` (Week 5) | Grade 2 | `2d:2/sequence-long/1` | not ported yet |
| `lessons/sequence.js:332` (Week 5) | Grade 1 | `2d:1/sequence/1` | `karoo-one-step` |

**Generated and child-made levels:** the 2D maze has no level generator. Maze Worlds has a Maze Maker (`maze.html?maker=1`) and Play-Swap opens classmates' custom mazes (`maze.html?custom=<id>`). These are made by children, so they are not ported one for one: phase 3 carries the maker and Play-Swap over to Quest only where they still exist.
<!-- quest-port-table:end -->

---

## 1. The idea (Cycle 9, kept for history)

Malcolm (29 Dec 2026): *"I think we can teach all of these and other using maze but adding animation better ui will make the game more fun … jump over something … making the world 3D."*

**One toy world that grows every week.** Thinka Bot lives on a floating island garden: path tiles over a pond, steps, rocks, stars, a button that lifts a bridge, and its home. Each coding week adds **one new action** and **one new kind of puzzle** to the same world, so children never start from zero. Every level is proven winnable by the Thinka Quest level checker (`make test-quest`, also `make test-levels`).

The slice already has 9 levels that walk this path: walk home → turn → jump → steps and rocks → pick up stars → loop round a pond → loop up a stair tower → fix a buggy plan → press a button and cross home.

## 2. How actions unlock and the world grows

| Week | Concept | New action(s) | The world grows | Slice levels (today) |
|---|---|---|---|---|
| **W5 Sequencing** (Karoo Trails) | Order matters; one block = one step | Move forward, Turn left, Turn right | Flat path tiles, a bend, half-step stairs | 1 Walk home, 2 Round the corner |
| **W6 Algorithms** (Fynbos Garden) | Plan first; obstacles; the shorter plan | **Jump** (one square of water or a rock), **Pick up** | Gaps, rocks, raised platforms, stars to collect | 3 Hop the gap, 4 Rock and steps, 5 Star snacks |
| **W7 Loops** (Tidepool Coast) | Spot the repeat; fewer blocks | **Repeat** | Long patterned paths: a pond ring, a stair tower | 6 Pond loop, 7 Stair tower |
| **W8 Debugging + checkpoint** (Fix-it Depot) | Run, watch where it stops, change one block | **Press button** (a bridge rises) | Buggy plans left by "someone else"; the bridge home | 8 Fix the path, 9 Bridge home |

Rules stay tiny and visible: a walk or a jump goes up or down at most one half step; trees are too tall to jump; a jump lands two squares ahead. Mistakes are gentle (Thinka Bot teeters at the edge, boops a bush, splashes and pops back) and the block where it stopped turns violet, never red.

## 3. What each band does in the maze each week

The same world, the same blocks. Bands differ in level length, how much help shows, and what they do *around* the maze.

| Week | Grades 1–3 | Grades 4–6 | Grades 7–9 |
|---|---|---|---|
| W5 | 4–6 short levels (≤ 5 blocks). Level 1 coach, hints, tap-to-add | 3 levels with a block target; then their own cart (Studio) | Optional: read the level as code ("Peek at the code": `forward(); right();`) |
| W6 | Jump and pick up; "plan with your finger" before Run | Two-route levels: both work, the shorter plan earns 3 stars | Design a level for a younger child; the solver must prove it can be finished |
| W7 | Repeat with one or two blocks inside | Loops with 3–4 blocks inside; nested pattern challenge (Gr 6) | Loop golf on the projector: fewest blocks for the hardest level |
| W8 | Fix one bug ("one change, then Run") | Fix two bugs that hide each other | Write the bug report line for a level (*I did / I expected / it did*) |

**Grades 8–9 CAT segments:** the maze does not belong in the CAT Desk itself. One small link only: the W7 Survey Loop could use the class's own maze data (tries per level) as its dataset instead of the supplied tide-pool data.

## 4. Later concepts (note only — no content built)

- **Conditionals / sensors:** Thinka Bot's antenna "senses" what is ahead: `if path ahead`, `if star here`, `repeat until home`. Same world, new tiles (a moving log, a gate that is sometimes open).
- **Functions:** "Teach Thinka Bot a new block" (for example *climb one stair*), then use it three times.
- **Variables:** a star counter; "collect exactly 3"; a jump-power number.
- **Events:** "when the button is pressed, the bridge rises" as a block the child writes.
- **Robotics weeks:** print the level as a floor grid; the same program runs Thinka Bot on screen, then the classroom robot (micro:bit, offline MakeCode) on the mat.

## 5. How it relates to the existing Term 1 lessons

Lessons still link to the 2D maze until phase 3. Since Cycle 15 Thinka Quest has its own home (§0.1): a Home tile and `quest.html`, not a Games page card, with sections opened by the Teacher.

- **Grades 1–3** do W5–W8 inside the lesson player, with exercises that link into the 2D Blockly Maze stages (`term1-2027-plan.md` per-grade table).
- **Grades 4–6** build their own game, a cart, one piece a week (Thinka Studio). Each exercise has a few puzzles first (Karoo trails, Fynbos garden bot, tide puzzles), then the cart step.
- **Grades 7–9** do deeper code (Relay Station, Signal Console), and Grades 8–9 also have the CAT Desk.

### 5.1 Decided: the 3D Maze replaces the 2D Maze (now maze3d-replace-2d, §0.3)

On 29 Dec 2026 Malcolm previewed Level 3 and approved replacing the 2D Maze (Maze Worlds and the Blockly Maze stages that lessons link to) with the 3D Maze everywhere. It is now the phased item maze3d-replace-2d (§0.3; phase 1 done in Cycle 15). It covers:

- pointing every lesson link that opens a 2D Maze stage at matching 3D Maze levels;
- moving or retiring the Maze Worlds card on the Games page;
- carrying children's progress across (from `maze_g*` keys to `maze3d*` keys) so nobody loses stars;
- building enough 3D levels per grade to cover what the 2D stages cover today;
- updating the tests that check the 2D Maze.

Grades 1–3 rule for that work and for every new level: one thing at a time, few large words, no extra labels, subtitles or counters.

### 5.2 Product decisions still open for Malcolm

1. **Where in each lesson?** Now that the 3D Maze replaces the 2D Maze, decide for each band:
   - *Grades 1–3:* should the 3D Maze **become the W5–W8 exercise** (replacing the 2D Maze links), **sit beside** it as "Keep going", or both?
   - *Grades 4–6:* should 3D Maze levels **replace the puzzle half** of each exercise (trails, garden and tide puzzles), with the cart step kept? Or stay a free-play game?
   - *Grades 7–9:* should it stay **beside** only (recommended), or become a "design a level / peek at the code" extension?
   - **My suggestion:** Grades 1–3 get the 3D Maze wherever they now get the 2D Maze (that is what the migration does). Grades 4–6 use it for the puzzle half of each exercise and keep the Studio cart. The senior track stays as it is.
2. **Blocks:** the slice uses the shared Thinka code blocks (the tap/drag puzzle blocks used by 10 games and the W5–W8 lessons). It does not use a Blockly workspace. Keep it that way, or move it to Blockly to match the 2D Maze?
3. **2D Maze Worlds:** decided, it goes (§5.1). Until phase 3 lands, its card stays on the Games page; Thinka Quest left the Games page in Cycle 15.
4. **Week gating:** answered in Cycle 15 by Teacher section control (§0.1); every level carries its lesson weeks (`lessons: t1w5`) for after-lesson suggestions (bonus-sequence).
5. **School laptops:** the 3D view needs WebGL. There is a "simple view" fallback and the game pauses when the tab is hidden, but it needs a test on the real classroom laptops before any lesson depends on it.
6. **Content budget:** about 6 levels × 4 weeks × 3 bands is roughly 70 levels, about 6–8 build days including tuning and tests.

## 6. What the slice proves (Cycle 9)

- Offline three.js r188 is vendored at `third-party/three/` (VERSION.txt, MIT licence). `make three/games/deps` copy it, `make offline` packs it, and `verify_offline.py` checks it.
- Tilted 3D toy world (Bright Toybox colours), with a cream-and-coral Thinka Bot that blinks, breathes, looks around, walks, squashes into a jump, bumps, teeters and celebrates. Ambient life: trees sway, stars bob, water shimmers, clouds drift, the flag waves.
- The shared guided flow: Level 1 coach, "New block!" cards, one-line mission, three hints, "?", run highlights, violet nudges, and the win card with the one star rule, auto-advance, and "What's next →" at the end.
- `build/test_cycle9_maze3d.js` proves each level with its stored solution, checks par with a solver, and checks that the debugging level starts unsolved. It also covers layout at 1366×768, gating, both fallbacks and the offline bundle.
