# Thinka Bot's 3D Maze: one world for Term 1 coding weeks (W5–W8)

Status: proposal, 29 Dec 2026, plus a first playable slice (Cycle 9). Nothing existing was removed or replaced yet.

> **Decision (29 Dec 2026):** Malcolm previewed 3D Maze Level 3 and approved **replacing the 2D Maze with the 3D Maze everywhere**. The full migration (lesson links, Games page, progress keys, tests) is a **later queued item**. It is not part of Cycle 9, so the 2D Maze still runs today. See §5.1.
> **Name (Cycle 13):** the 3D world is now called **Thinka Quest** on student screens (page header, Games card). Files and progress keys keep the `maze3d` name.
> **Levels (Cycle 13):** every Thinka Quest level is proven completable by the level checker (`build/quest_check.js`; `make test-quest`, also run by `make test-levels`). How to add and check a level: `thinka-quest-levels.md`.

Slice: `appengine/maze3d.html` (Games page → Logic & Puzzles → **Thinka Quest**; also Teacher Dashboard → Open Games).
Read with: `term1-2027-plan.md` (whole school, Grades 1–3 detail) and `gr4-9-term1-plan.md` (Thinka Studio, Grades 4–9).

---

## 1. The idea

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

Today, nothing changes in the lessons. The 3D Maze is a separate game on the Games page, gated by the same lock as every other game (lesson first, or Teacher pass / Teacher view / Open Games).

- **Grades 1–3** do W5–W8 inside the lesson player, with exercises that link into the 2D Blockly Maze stages (`term1-2027-plan.md` per-grade table).
- **Grades 4–6** build their own game, a cart, one piece a week (Thinka Studio). Each exercise has a few puzzles first (Karoo trails, Fynbos garden bot, tide puzzles), then the cart step.
- **Grades 7–9** do deeper code (Relay Station, Signal Console), and Grades 8–9 also have the CAT Desk.

### 5.1 Decided: the 3D Maze replaces the 2D Maze (queued, not done)

On 29 Dec 2026 Malcolm previewed Level 3 and approved replacing the 2D Maze (Maze Worlds and the Blockly Maze stages that lessons link to) with the 3D Maze everywhere. This is queued as its own piece of work, after this slice. It covers:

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
3. **2D Maze Worlds:** decided, it goes (§5.1). Until the migration lands, both cards stay on the Games page.
4. **Week gating:** today every level is open once the Games page is open. Should levels unlock by week (W5 → levels 1–2, W6 → 3–5 …)? That needs a week→level map in `lessons/outline.js`.
5. **School laptops:** the 3D view needs WebGL. There is a "simple view" fallback and the game pauses when the tab is hidden, but it needs a test on the real classroom laptops before any lesson depends on it.
6. **Content budget:** about 6 levels × 4 weeks × 3 bands is roughly 70 levels, about 6–8 build days including tuning and tests.

## 6. What the slice proves (Cycle 9)

- Offline three.js r188 is vendored at `third-party/three/` (VERSION.txt, MIT licence). `make three/games/deps` copy it, `make offline` packs it, and `verify_offline.py` checks it.
- Tilted 3D toy world (Bright Toybox colours), with a cream-and-coral Thinka Bot that blinks, breathes, looks around, walks, squashes into a jump, bumps, teeters and celebrates. Ambient life: trees sway, stars bob, water shimmers, clouds drift, the flag waves.
- The shared guided flow: Level 1 coach, "New block!" cards, one-line mission, three hints, "?", run highlights, violet nudges, and the win card with the one star rule, auto-advance, and "What's next →" at the end.
- `build/test_cycle9_maze3d.js` proves each level with its stored solution, checks par with a solver, and checks that the debugging level starts unsolved. It also covers layout at 1366×768, gating, both fallbacks and the offline bundle.
