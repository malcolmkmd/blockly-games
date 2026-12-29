# Thinka Quest levels: how to add one and how it is checked

Thinka Quest is the 3D world that used to be called "Thinka Bot's 3D Maze" (`appengine/maze3d.html`). Every level is proven completable by a machine before it ships. Nobody has to write a test for a new level.

## Where levels live

- `appengine/maze3d/levels.js` holds the levels (`LEVELS`) **and** the rules (`act()` decides what each block does, `simulate()` runs a whole program). The page and the checker both use this one file.
- A new level file under `appengine/maze3d/` or `appengine/quest/` works too, if it:
  1. has the marker `@thinka-quest-levels` in a comment,
  2. exports `LEVELS` and the same rule functions (the easy way: `Object.assign({}, require('../maze3d/levels.js'), {LEVELS: [...]})` in Node, and the matching `<script>` in the page), and
  3. is loaded by `maze3d.html`.

  The checker fails a file that holds level maps but has no marker, or a marked file that the page does not load.

## A level, field by field

```js
{
  id: 10,                         // whole number; ids run 1..N with no gaps (progress key maze3d10)
  title: 'Two bridges',
  theme: 'garden',                // a group of levels; `make test-quest THEME=garden`
  mapType: 'grid3d',              // which checker plays it (see "Types" below)
  challenge: 'build',             // 'build' (empty program) or 'debug' (fix the starter)
  concept: 'Loops',
  story: 'One line for the "?" card.',
  mission: ['🌉', 'Cross both bridges'],      // icon + one short line on the game screen
  map: ['#.00#',                  // row 0 is the far side of the board
        '00.0.',                  // '.' water, '#' grass with a tree (blocks the way),
        '#.0#.'],                 // '0'-'4' a path square at that height (half steps)
  start: [0, 1, 1],               // x, y, facing: 0 north (away), 1 east, 2 south, 3 west
  goal: [3, 0],
  stars: [[2, 0]],                // optional: every star must be picked up
  rocks: [[1, 1]],                // optional: on path squares; Jump over them
  switchAt: [3, 1], bridge: [[2, 1]],   // optional: a button lifts bridge squares over water
  palette: ['forward', 'left', 'right', 'jump', 'pickup', 'repeat'],
  newBlock: 'repeat',             // optional: the "New block!" card
  par: 6,                         // the 3-star target (fewest blocks)
  solution: [...],                // optional reference solution (strongly recommended)
  starter: [...], debug: true,    // debugging levels only: the buggy program
  hints: ['...', '...', {say: '...', glow: 'repeat'}]
}
```

Blocks in a program: `{type: 'forward'}`, `left`, `right`, `jump`, `pickup`, `press`, and `{type: 'repeat', count: 2-9, body: [...]}` (no Repeat inside a Repeat: the page cannot build one).

## Check it

```
make test-quest                  # every level, plus the checker's self-test (well under a second)
make test-quest LEVEL=10         # one level (or LEVEL=garden/10)
make test-quest THEME=garden     # one theme
make test-levels                 # every level source in the repo, including this checker
```

The report names each failing level and says why, for example:

```
  ✗ Level 10 · Two bridges  [garden, grid3d/build]
      ✗ the target is too easy: 5 blocks win (forward, jump, left, forward, forward), but the target says 6
```

## What the checker proves (build/quest_check.js)

1. **The data is sound.** Rows all the same width, only known tiles, start / goal / stars / rocks / button on the right kind of square, bridge squares over water, no mistyped fields, ids unique and 1..N, every palette block known and shown on the page, the target within the block limit, the Games page level count and any `maze3d.html?level=N` link pointing at real levels.
2. **The level can be completed, found independently.** A solver plays the game's own `act()` rule using only the palette, the Repeat numbers the page allows (2-9) and the block limit (24). It finds the shortest plain program and the shortest program with Repeats up to the target.
3. **The reference solution wins** through the game's `simulate()`, uses only the palette, and meets the target.
4. **The target is honest.** If the solver beats the target, the target is too easy. If nothing meets it, it is too hard. If the reference uses a Repeat, plain blocks must not meet the target (otherwise the loop is not needed).
5. **Nothing wins for free.** An empty program never wins, and Thinka Bot must not start on the flag with nothing to do.
6. **Debugging levels**: the starter must not win and must stop on a block the page can mark. A one-block change must win (the solver tries every one), and the reference fix changes exactly `bugs` blocks (default 1).
7. **When a full search is too big** (very large advanced levels), the reference solution run through the game rules is the proof, and the report says "proved by the reference solution". A level with neither proof fails.

## Types: adding a new map or challenge

`MAP_TYPES` and `CHALLENGES` in `build/quest_check.js` are tables. A level whose `mapType` or `challenge` has no entry fails ("unknown map type "platform2d": no checker for it"). To add the 2D platformer, add a `platform2d` entry with `validate`, `programErrors`, `run` (the platformer's own simulate), `search` and `wonAtStart`, using the platformer's own rule file. Then add a self-test case that proves a broken platformer level is caught. A new block or mechanic in grid3d goes into `act()` in `levels.js` (the game and the checker pick it up together) and into the self-test. **Never ship an unverified level.**
