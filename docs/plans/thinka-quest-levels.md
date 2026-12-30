# Thinka Quest levels: how to add one and how it is checked

Thinka Quest is the 3D world that used to be called "Thinka Bot's 3D Maze" (`appengine/maze3d.html`). Every level is proven completable by a machine before it ships. Nobody has to write a test for a new level.

## Where levels live (Cycle 15: plain text per section)

- `quest/sections.txt` lists every section in world-map order (name, concept, look, lesson weeks, status `built` / `started` / `planned`, planned size, sources).
- `quest/<section>.txt` holds that section's levels, in the order children meet them (`karoo`, `fynbos`, `tidepool`, `depot`, `cloudhop`, `firefly`, `safari`, `market`, `space`). Mix similar levels: the checker fails a section where a grade gets more than 2 straight walks in a row.
- `make quest-levels` (`build/pack_quest.js`; also run by `make games`) packs them into `appengine/maze3d/quest-data.js`, a plain script the pages load before `maze3d/levels.js`, so levels work offline. Commit the packed file. `make test-quest` fails if it is stale, or if a text file has a typo (the message gives the file and line).
- `appengine/maze3d/levels.js` holds **the rules** (`act()` decides what each block does, `simulate()` runs a whole program) and reads the packed levels into `LEVELS` / `SECTIONS`. The page and the checker both use this one file.

## A level, field by field

```
level 22 karoo-two-bends          number (progress key maze3d22; never reuse one,
                                   new levels take the next number) and a stable
                                   name starting with the section (maze3d.html?id=karoo-two-bends)
  title: Two bends
  grades: 1-3                     who sees it (1-3, or 1, 2, 3); a signed-in child sees their grade
  lessons: t1w5                   lesson weeks it reinforces (Term 1 Week 5), for after-lesson links
  concepts: sequencing turns      lower-case words
  ports: 2d:1/turns/3             optional: the 2D maze level it replaces (one for one)
  challenge: build                build (empty program, the default) or debug (fix the starter)
  type: grid3d                    optional: the section's map type (grid3d; platform2d is refused until built)
  mission: 🏁 Follow the trail to the flag      icon, then one short line on the game screen
  story: Two bends this time. Turn at each one.  one line for the "?" card
  blocks: forward left right      the palette (forward left right jump pickup press repeat until if ifelse)
  new: jump                       optional: the "New block!" card
  par: 8                          the 3-star target (fewest blocks); the checker proves it is honest
  solution: F F L F F R F F       reference solution: F L R J P B; N[ ... ] Repeat N times;
                                   U[ ... ] Repeat until the flag; ?L[ ... ] ?A[ ... ] ?R[ ... ]
                                   If path left / ahead / right; ?A[ F | R ] If ... else
  starter: F F R F F L F F        debug levels: the buggy program
  bugs: 2                         debug levels: how many changes the fix needs (default 1)
  goal: start                     optional: the flag sits where Thinka Bot starts
  home: yes                       optional: Thinka Bot's home stands behind the flag
  nest: yes                       optional: loops may go inside loops (3 deep); levels with
                                   Repeat until or If allow 2 deep, others 1 (a block inside a Repeat)
  hints:
    - Where does the trail bend?
    - Walk to the bend. Then turn.
    - [left] At the first bend, turn left.      [block] makes that block glow
  map:
    ######. | .......             ground | things, row 0 is the far side
    ###000# | .....F.             ground: # bush, . water, 0-4 path height, = bridge (lifted by the button)
    ##.0.## | .......             things: > < ^ v Thinka Bot facing east/west/north/south,
    #000### | .>.....                     F flag, * star, R rock, B button, . nothing,
    #.#.##. | .......                     K key, D door, 1 1 / 2 2 a pair of warp pads
```

**The blocks and things (Cycle 16), as the game runs them** (`act()` and the runner in `levels.js`):

| Block / thing | What it does |
|---|---|
| Repeat until 🏁 | Runs the blocks inside again and again until Thinka Bot is on the flag (checked before each pass, like the 2D maze). Never reaching it stops with "Thinka Bot kept going and never reached the flag." |
| If path (left / ahead / right) | Thinka Bot looks that way (a glance and a sparkle on a path); the blocks inside run only if Move forward could walk there now (no water, bush, rock, locked door or big step). It starts with no way picked: the child taps an arrow. |
| If / else | The same look; the first part runs if there is a path, the "else" part if not. |
| Loops inside loops | A Repeat inside a Repeat, on `nest: yes` levels (Safari Trail). |
| Key (K) | Picked up by walking onto it; it opens every door (D) at once. One key per level. |
| Warp pads (1 1, 2 2) | Stepping onto a pad pops Thinka Bot out on the other pad of its pair (orange for 1, blue for 2), still facing the same way. |
| Stars | Every star needs Pick up. (The 2D maze picked gems up by walking; Maze Worlds stars were optional, so their ports keep them only where Pick up fits the level's idea.) |
| Wait | Thinka Bot stays put. Foes still take their step, so a child can wait until the path is clear. |
| Bubble (A) and Freeze | Walking onto a bubble unlocks Freeze. Freeze stops the foe on the square ahead. Foes (`E`) walk the `foes:` path, one step per block. |
| Pop orb (O) and Pop | Walking onto a pop orb unlocks Pop. Pop sends the friend on the square ahead away in a burst of bubbles. Program token `Q`. |

Lines starting with `#` in column 1 are comments; map rows are indented. Directions: north is away from you.

**Porting a 2D level:** `node build/quest_ports.js --port 2d:2/repeat/1 --num 39 --key tidepool-first-loop` prints a ready level block (cropped map with bushes and ponds shuffled by the level number, palette from the 2D toolbox, the shortest program as the solution and target, hint stubs; `--nest` for loops inside loops, `--stars drop` for Maze Worlds' optional stars, `--blocks "forward left right repeat"` to choose the palette). Paste it into the section file, write the title, story and hints, run `make quest-levels`, then `node build/quest_ports.js --write-doc` to refresh the porting table. `build/test_quest_ports.js` checks the port is one for one.

## Child-made levels (Maze Maker, Cycle 17)

`quest-maker.html` builds small grid3d levels (path, bush, water, stars, Thinka Bot, flag). `appengine/maze3d/maker.js` turns a made maze into a level and checks it with **the same rules** as this checker: the data checks and the solver live in `appengine/maze3d/check-core.js`, which `build/quest_check.js` requires too. A made maze can be shared only when it passes, and the game checks it again before anyone plays it. A new tile or block the maker offers must be in `check-core.js` (and so in the checker) first.

## Check it

```
make test-quest                  # every level, plus the checker's self-test (well under a second)
make test-quest LEVEL=10         # one level (or LEVEL=karoo/10, or LEVEL=karoo-two-bends)
make test-quest THEME=karoo      # one section
make test-levels                 # every level source in the repo, including this checker
```

The report names each failing level and says why, for example:

```
  ✗ Level 10 · Two bridges  [garden, grid3d/build]
      ✗ the target is too easy: 5 blocks win (forward, jump, left, forward, forward), but the target says 6
```

## What the checker proves (build/quest_check.js)

1. **The data is sound.** The packed file is fresh and the text files have no typos; a stable name, grades, lesson weeks and concepts; the section exists and is not "planned"; rows all the same width, only known tiles, start / goal / stars / rocks / button on the right kind of square, bridge squares over water, no mistyped fields, ids unique and 1..N, every palette block known and shown on the page, the target within the block limit, the Games page level count and any `maze3d.html?level=N` link pointing at real levels.
2. **The level can be completed, found independently.** A solver plays the game's own `act()` rule using only the palette, the Repeat numbers the page allows (2-9) and the block limit (24). It finds the shortest plain program and the shortest program with Repeats up to the target. With Repeat until, If, If / else or loops inside loops (Cycle 16) the structured search builds those blocks as the page does (as deep as the level allows) and runs each through the game's own runner, smallest programs first. Keys, doors and warp pads are part of the state it searches.
3. **The reference solution wins** through the game's `simulate()`, uses only the palette, and meets the target.
4. **The target is honest.** If the solver beats the target, the target is too easy. If nothing meets it, it is too hard. If the reference uses a Repeat, Repeat until or If, plain blocks must not meet the target (otherwise that block is not needed).
5. **Nothing wins for free.** An empty program never wins, and Thinka Bot must not start on the flag with nothing to do.
6. **Debugging levels**: the starter must not win and must stop on a block the page can mark. With `bugs: 1` (the default) a one-block change must win: change a block (another action, Repeat number or If arrow), take one away or add one anywhere, inside blocks too (the solver tries every one). The reference fix makes exactly `bugs` changes (counted inside blocks too), and a level that says 2+ bugs must not be fixable with one change.
8. **Similar levels are mixed.** In every section, for Grades 1-3 and for Grades 4-9, at most 2 straight walks (only Move forward blocks) come in a row.
7. **When a full search is too big** (very large advanced levels), the reference solution run through the game rules is the proof, and the report says "proved by the reference solution". A level with neither proof fails.
9. **Surprise badges** (`appengine/common/quest_surprise.js`): each hidden badge names a level, a feat (`par`, `gems`, `loop`, `nest`, `spot`, `clean`) and a proof program. The checker runs that proof through the game rules and fails if the badge cannot be earned.

## Types: adding a new map or challenge

`MAP_TYPES` and `CHALLENGES` in `build/quest_check.js` are tables. A level whose `mapType` or `challenge` has no entry fails ("unknown map type …: no checker for it"). `platform2d` (the side-view 2D platformer, Cycle 18) is built: rules and drawing live in `appengine/maze3d/platform.js`, maps are `#` platform / `.` air / `>` `<` Thinka Bot / `F` flag / `*` star, and the checker uses that file's `simulate()`. A new block or mechanic in grid3d goes into `act()` in `levels.js` (the game and the checker pick it up together) and into the self-test. **Never ship an unverified level.**
