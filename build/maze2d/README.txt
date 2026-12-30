The retired 2D maze's level data (Cycle 17, maze3d-replace-2d phase 3).

The 2D Blockly maze (maze.html) and Maze Worlds are retired: every one of
their 89 levels is a Thinka Quest level now (docs/plans/maze3d-term1-plan.md
§0.5), and maze.html only redirects old links to Thinka Quest.

These two files are the frozen originals, kept here (outside appengine/, so
they are never served or packed) only so build/test_quest_ports.js can keep
proving that every 2D level has a one-for-one Quest counterpart, and so
build/quest_ports.js can still print the porting table:

  levels.js       was appengine/maze/src/levels.js (Stages 1-9)
  maze-worlds.js  was appengine/maze-phaser.js (Maze Worlds 1-15 and the old
                  Maze Maker, which Thinka Quest's Maze Maker replaces)

load.js reads them. Do not add levels here; new levels go in quest/*.txt.
