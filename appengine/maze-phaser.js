/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Maze Worlds + Bonus Levels 11–15 + Maze Maker (Phaser 3 Canvas 2D).
 *
 * Wired into appengine/maze.html (with ?phaser=0 fallback to Classic Maze):
 *   - 3 themed worlds: Safari Trail, Robot Lab, Space Station
 *   - Animated Thinka Bot, glowing path trail, collectible stars, 3-star HUD
 *   - 5 Bonus Levels (11–15) with Keys, Locked Doors, and Paired Teleporters
 *   - "Build Your Own Maze" (Maze Maker) visual grid editor with live BFS
 *     solvability validation, instant Test-Play, and "Publish to Play-Swap"
 *
 * 100% offline, Canvas 2D renderer, Signal & Paper palette (jacaranda #8B6CF6
 * for bumps/warnings — NEVER red). Fits 1366x768 with zero scrolling.
 */
(function(root) {
  'use strict';

  var TILE = {
    WALL: 0,
    OPEN: 1,
    START: 2,
    GOAL: 3,
    STAR: 4,
    KEY: 5,
    DOOR: 6,
    WARP_A: 7,
    WARP_B: 8
  };

  var WORLDS = [
    {
      id: 'safari',
      name: 'Safari Trail',
      badge: '🦁 Safari Trail',
      bg: 0xF5E6C8,
      bgCss: '#F5E6C8',
      wall: 0x6B4E31,
      wallTop: 0x3D7A47,
      path: 0xFBF6EC,
      pathStroke: 0xDFC9A6,
      trail: 0xFF5A1F,
      accent: 0xFF5A1F,
      accentCss: '#FF5A1F'
    },
    {
      id: 'lab',
      name: 'Robot Lab',
      badge: '🤖 Robot Lab',
      bg: 0xE6F2F8,
      bgCss: '#E6F2F8',
      wall: 0x2A3B54,
      wallTop: 0x3FA9F5,
      path: 0xFFFFFF,
      pathStroke: 0xB8D8EA,
      trail: 0x14B8A6,
      accent: 0x14B8A6,
      accentCss: '#14B8A6'
    },
    {
      id: 'space',
      name: 'Space Station',
      badge: '🚀 Space Station',
      bg: 0x1B1530,
      bgCss: '#1B1530',
      wall: 0x2E2552,
      wallTop: 0x8B6CF6,
      path: 0x3B3066,
      pathStroke: 0x56488A,
      trail: 0xFFC233,
      accent: 0x8B6CF6,
      accentCss: '#8B6CF6'
    }
  ];

  // 5 deterministic, BFS-verified Bonus Levels (Levels 11–15) with Keys,
  // Locked Doors, Paired Teleporters, and Collectible Stars.
  var BONUS_LEVELS = [
    {
      level: 11,
      id: 'bonus-11-key-vault',
      title: 'Level 11 · Key Vault',
      world: 'safari',
      parBlocks: 6,
      startDir: 1, // EAST
      prompt: 'Grab the golden key to unlock the door, collect both stars, and reach the flag!',
      grid: [
        [0,0,0,0,0,0,0,0],
        [0,2,1,4,1,0,3,0],
        [0,0,0,0,1,0,6,0],
        [0,5,1,1,1,1,4,0],
        [0,0,0,0,0,0,0,0],
        [0,0,0,0,0,0,0,0],
        [0,0,0,0,0,0,0,0],
        [0,0,0,0,0,0,0,0]
      ]
    },
    {
      level: 12,
      id: 'bonus-12-warp-101',
      title: 'Level 12 · First Warp Pad',
      world: 'lab',
      parBlocks: 5,
      startDir: 1,
      prompt: 'Step onto the glowing teal Warp Pad A to teleport across the solid wall!',
      grid: [
        [0,0,0,0,0,0,0,0],
        [0,0,0,0,0,0,0,0],
        [0,2,4,0,0,4,3,0],
        [0,0,1,0,0,1,0,0],
        [0,0,7,0,0,7,0,0],
        [0,0,0,0,0,0,0,0],
        [0,0,0,0,0,0,0,0],
        [0,0,0,0,0,0,0,0]
      ]
    },
    {
      level: 13,
      id: 'bonus-13-key-warp-relay',
      title: 'Level 13 · Key & Warp Relay',
      world: 'space',
      parBlocks: 8,
      startDir: 1,
      prompt: 'Warp to the lower deck to grab the golden key, warp back, and unlock the door!',
      grid: [
        [0,0,0,0,0,0,0,0],
        [0,2,4,1,6,1,3,0],
        [0,0,1,0,0,0,0,0],
        [0,0,7,0,0,0,0,0],
        [0,0,0,0,0,0,0,0],
        [0,0,0,0,7,4,5,0],
        [0,0,0,0,0,0,0,0],
        [0,0,0,0,0,0,0,0]
      ]
    },
    {
      level: 14,
      id: 'bonus-14-double-warp',
      title: 'Level 14 · Double Warp Station',
      world: 'space',
      parBlocks: 6,
      startDir: 1,
      prompt: 'Use Warp Pad A, then Warp Pad B, to hop across three space decks and collect all 3 stars!',
      grid: [
        [0,0,0,0,0,0,0,0],
        [0,2,4,7,0,0,0,0],
        [0,0,0,0,0,0,0,0],
        [0,0,0,0,0,0,0,0],
        [0,7,4,1,8,0,0,0],
        [0,0,0,0,0,0,0,0],
        [0,0,0,0,8,4,3,0],
        [0,0,0,0,0,0,0,0]
      ]
    },
    {
      level: 15,
      id: 'bonus-15-grand-vault',
      title: 'Level 15 · Grand Master Vault',
      world: 'lab',
      parBlocks: 8,
      startDir: 2, // SOUTH
      prompt: 'Master challenge! Use Warp A, grab the Key, use Warp B, then open the Locked Door to win!',
      grid: [
        [0,0,0,0,0,0,0,0],
        [0,2,0,0,0,7,5,0],
        [0,4,0,0,0,0,4,0],
        [0,7,0,0,0,0,8,0],
        [0,0,0,0,0,0,0,0],
        [0,0,0,0,0,0,0,0],
        [0,8,1,6,4,1,3,0],
        [0,0,0,0,0,0,0,0]
      ]
    }
  ];

  // Classic 1–10 Worlds levels (each with stars & optimal block budget)
  var CLASSIC_WORLDS_LEVELS = [
    {
      level: 1, title: 'Level 1 · Straight Trail', world: 'safari', parBlocks: 2, startDir: 1,
      prompt: 'Move Thinka Bot forward along the trail to collect the star and reach the flag!',
      grid: [
        [0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0],
        [0,0,2,4,3,0,0,0],[0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0],
        [0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0]
      ]
    },
    {
      level: 2, title: 'Level 2 · Corner Turn', world: 'safari', parBlocks: 5, startDir: 1,
      prompt: 'Turn left and right around the bend to collect the stars!',
      grid: [
        [0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0],[0,0,0,4,3,0,0,0],
        [0,0,0,1,0,0,0,0],[0,0,2,4,0,0,0,0],[0,0,0,0,0,0,0,0],
        [0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0]
      ]
    },
    {
      level: 3, title: 'Level 3 · Repeat Straight', world: 'safari', parBlocks: 2, startDir: 1,
      prompt: 'Use a Repeat loop to zoom straight across the savanna!',
      grid: [
        [0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0],
        [0,2,1,4,1,4,3,0],[0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0],
        [0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0]
      ]
    },
    {
      level: 4, title: 'Level 4 · Staircase', world: 'lab', parBlocks: 5, startDir: 1,
      prompt: 'Spot the repeating staircase pattern and collect every star!',
      grid: [
        [0,0,0,0,0,0,0,0],[0,0,0,0,0,4,3,0],[0,0,0,0,4,1,0,0],
        [0,0,0,1,1,0,0,0],[0,0,4,1,0,0,0,0],[0,2,1,0,0,0,0,0],
        [0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0]
      ]
    },
    {
      level: 5, title: 'Level 5 · Long Corridor', world: 'lab', parBlocks: 5, startDir: 1,
      prompt: 'Follow the lab hallway around the corner to the goal!',
      grid: [
        [0,0,0,0,0,0,0,0],[0,0,0,0,0,3,0,0],[0,0,0,0,0,4,0,0],
        [0,0,0,0,0,1,0,0],[0,0,0,0,0,1,0,0],[0,2,1,4,1,1,0,0],
        [0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0]
      ]
    },
    {
      level: 6, title: 'Level 6 · Left Sensor', world: 'lab', parBlocks: 5, startDir: 1,
      prompt: 'Use an “if path to the left” block so Thinka Bot turns by itself!',
      grid: [
        [0,0,0,0,0,0,0,0],[0,0,3,4,1,1,0,0],[0,0,0,0,0,1,0,0],
        [0,0,0,0,0,4,0,0],[0,0,0,0,0,1,0,0],[0,2,1,4,1,1,0,0],
        [0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0]
      ]
    },
    {
      level: 7, title: 'Level 7 · Right Turn Lab', world: 'space', parBlocks: 5, startDir: 1,
      prompt: 'Check for a right turn while zooming along the station deck!',
      grid: [
        [0,0,0,0,0,0,0,0],[0,2,1,4,1,1,0,0],[0,0,0,0,0,1,0,0],
        [0,0,0,0,0,4,0,0],[0,0,0,0,0,1,0,0],[0,0,3,4,1,1,0,0],
        [0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0]
      ]
    },
    {
      level: 8, title: 'Level 8 · Twin Corners', world: 'space', parBlocks: 7, startDir: 1,
      prompt: 'Combine left and right checks to steer through the zigzag!',
      grid: [
        [0,0,0,0,0,0,0,0],[0,0,0,0,4,1,3,0],[0,0,0,0,1,0,0,0],
        [0,2,4,1,1,0,0,0],[0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0],
        [0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0]
      ]
    },
    {
      level: 9, title: 'Level 9 · Forked Path', world: 'space', parBlocks: 7, startDir: 1,
      prompt: 'Use If / Else so Thinka Bot keeps going when a wall blocks the way!',
      grid: [
        [0,0,0,0,0,0,0,0],[0,2,1,4,1,1,0,0],[0,0,0,1,0,1,0,0],
        [0,0,0,1,0,4,0,0],[0,0,0,0,0,1,0,0],[0,0,0,3,4,1,0,0],
        [0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0]
      ]
    },
    {
      level: 10, title: 'Level 10 · Deep Station', world: 'space', parBlocks: 8, startDir: 1,
      prompt: 'Find your way through the whole station maze and collect all 3 stars!',
      grid: [
        [0,0,0,0,0,0,0,0],[0,2,4,1,1,1,0,0],[0,0,0,0,0,1,0,0],
        [0,0,3,0,0,4,0,0],[0,0,1,0,0,1,0,0],[0,0,4,1,1,1,0,0],
        [0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0]
      ]
    }
  ];

  var ALL_LEVELS = CLASSIC_WORLDS_LEVELS.concat(BONUS_LEVELS);

  function cloneGrid(g) {
    return g.map(function(row) { return row.slice(); });
  }

  /**
   * State-space BFS solvability checker for Maze Worlds & Maze Maker.
   * Supports walls (0), open (1), start (2), goal (3), stars (4),
   * golden key (5), locked door (6), and paired teleporters A (7) & B (8).
   */
  function solveMaze(grid) {
    var rows = grid.length;
    var cols = rows ? grid[0].length : 0;
    var start = null;
    var goal = null;
    var stars = [];
    var warpA = [];
    var warpB = [];
    var keysCount = 0;
    var doorsCount = 0;

    for (var y = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++) {
        var v = grid[y][x];
        if (v === TILE.START) start = {x: x, y: y};
        else if (v === TILE.GOAL) goal = {x: x, y: y};
        else if (v === TILE.STAR) stars.push({x: x, y: y});
        else if (v === TILE.KEY) keysCount++;
        else if (v === TILE.DOOR) doorsCount++;
        else if (v === TILE.WARP_A) warpA.push({x: x, y: y});
        else if (v === TILE.WARP_B) warpB.push({x: x, y: y});
      }
    }

    if (!start) return {solvable: false, steps: 0, path: [], starsCount: stars.length, reason: 'Place a Start (Thinka Bot) tile.'};
    if (!goal) return {solvable: false, steps: 0, path: [], starsCount: stars.length, reason: 'Place a Goal (Flag) tile.'};
    if (warpA.length === 1) return {solvable: false, steps: 0, path: [], starsCount: stars.length, reason: 'Warp Pads come in pairs. Add a second Warp A pad.'};
    if (warpB.length === 1) return {solvable: false, steps: 0, path: [], starsCount: stars.length, reason: 'Warp Pads come in pairs. Add a second Warp B pad.'};

    function warpTarget(x, y, v) {
      var list = v === TILE.WARP_A ? warpA : (v === TILE.WARP_B ? warpB : null);
      if (!list || list.length < 2) return null;
      for (var i = 0; i < list.length; i++) {
        if (list[i].x !== x || list[i].y !== y) return list[i];
      }
      return null;
    }

    // BFS over (x, y, hasKey)
    var dirs = [
      {dx: 0, dy: -1, dir: 'U'},
      {dx: 1, dy: 0, dir: 'R'},
      {dx: 0, dy: 1, dir: 'D'},
      {dx: -1, dy: 0, dir: 'L'}
    ];
    var queue = [{x: start.x, y: start.y, hasKey: 0, path: [{x: start.x, y: start.y, dir: null}]}];
    var seen = {};
    seen[start.x + ',' + start.y + ',0'] = true;

    while (queue.length) {
      var cur = queue.shift();
      if (cur.x === goal.x && cur.y === goal.y) {
        return {
          solvable: true,
          steps: cur.path.length - 1,
          path: cur.path,
          starsCount: stars.length,
          hasKeyDoor: keysCount > 0 || doorsCount > 0,
          hasTeleporter: warpA.length >= 2 || warpB.length >= 2,
          reason: 'Thinka Bot can finish in ' + (cur.path.length - 1) + ' steps!'
        };
      }
      for (var i = 0; i < dirs.length; i++) {
        var nx = cur.x + dirs[i].dx;
        var ny = cur.y + dirs[i].dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        var cell = grid[ny][nx];
        if (cell === TILE.WALL) continue;
        if (cell === TILE.DOOR && !cur.hasKey) continue;
        var nk = cur.hasKey || (cell === TILE.KEY ? 1 : 0);
        var fx = nx, fy = ny;
        var warped = false;
        if (cell === TILE.WARP_A || cell === TILE.WARP_B) {
          var wt = warpTarget(nx, ny, cell);
          if (wt) { fx = wt.x; fy = wt.y; warped = true; }
        }
        var key = fx + ',' + fy + ',' + nk;
        if (seen[key]) continue;
        seen[key] = true;
        queue.push({
          x: fx,
          y: fy,
          hasKey: nk,
          path: cur.path.concat([{x: fx, y: fy, dir: dirs[i].dir, via: warped ? {x: nx, y: ny} : null}])
        });
      }
    }

    var hint = doorsCount > 0 && keysCount === 0
      ? 'Add a Golden Key so Thinka Bot can unlock the door!'
      : 'Make an open path from Start to the Flag (or use a matching pair of Warp Pads).';
    return {
      solvable: false,
      steps: 0,
      path: [],
      starsCount: stars.length,
      hasKeyDoor: keysCount > 0 || doorsCount > 0,
      hasTeleporter: warpA.length >= 2 || warpB.length >= 2,
      reason: hint
    };
  }

  // Play-Swap custom mazes local store
  var PLAYSWAP_KEY = 'thinka_playswap_mazes';

  function loadPublishedMazes() {
    try {
      var raw = root.localStorage && localStorage.getItem(PLAYSWAP_KEY);
      if (raw) {
        var list = JSON.parse(raw);
        if (Array.isArray(list)) return list;
      }
    } catch (e) {}
    return [];
  }

  function publishMazeToPlaySwap(entry) {
    var list = loadPublishedMazes();
    var id = entry.id || ('maze-' + Date.now() + '-' + Math.floor(Math.random() * 1000));
    var session = root.ThinkaClass && root.ThinkaClass.session;
    var record = {
      id: id,
      title: String(entry.title || 'My Maze').trim().slice(0, 40),
      author: (session && session.name) || 'Student Maker',
      world: entry.world || 'safari',
      grid: cloneGrid(entry.grid),
      steps: entry.steps || 1,
      starsCount: entry.starsCount || 0,
      publishedAt: Date.now()
    };
    list.unshift(record);
    if (list.length > 30) list = list.slice(0, 30);
    try {
      localStorage.setItem(PLAYSWAP_KEY, JSON.stringify(list));
    } catch (e) {}
    // Also send to live class hub if student is signed into a class
    try {
      if (session && session.token && typeof XMLHttpRequest !== 'undefined') {
        var xhr = new XMLHttpRequest();
        xhr.open('POST', '/class/api/carts', true);
        xhr.setRequestHeader('Content-Type', 'application/json');
        xhr.send(JSON.stringify({
          token: session.token,
          cart: {
            kind: 'maze',
            title: record.title,
            tagline: 'Maze Maker · ' + record.world,
            theme: record.world,
            maze: record
          }
        }));
      }
    } catch (e2) {}
    return record;
  }

  function saveStars(levelNum, stars) {
    try {
      var key = 'thinka_maze_worlds_stars';
      var map = {};
      var raw = localStorage.getItem(key);
      if (raw) map = JSON.parse(raw) || {};
      if (!map[levelNum] || stars > map[levelNum]) {
        map[levelNum] = stars;
      }
      localStorage.setItem(key, JSON.stringify(map));
      if (levelNum <= 10) {
        if (!localStorage.getItem('maze' + levelNum)) localStorage.setItem('maze' + levelNum, '<xml></xml>');
      }
    } catch (e) {}
  }

  function loadStarsMap() {
    try {
      var raw = localStorage.getItem('thinka_maze_worlds_stars');
      if (raw) return JSON.parse(raw) || {};
    } catch (e) {}
    return {};
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function(ch) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[ch];
    });
  }

  function getWorld(id) {
    for (var i = 0; i < WORLDS.length; i++) {
      if (WORLDS[i].id === id) return WORLDS[i];
    }
    return WORLDS[0];
  }

  function getLevelDef(num) {
    for (var i = 0; i < ALL_LEVELS.length; i++) {
      if (ALL_LEVELS[i].level === num) return ALL_LEVELS[i];
    }
    return ALL_LEVELS[0];
  }

  /**
   * Build and mount the 1366x768 zero-scroll Maze Worlds + Maze Maker UI on
   * appengine/maze.html, keeping the live Blockly workspace in the right pane!
   */
  function attach() {
    var search = String((root.location && root.location.search) || '');
    if (/[?&]phaser=0/.test(search)) {
      return false;
    }
    var TP = root.ThinkaPhaser;
    if (!TP || !document.body) {
      return false;
    }

    // Grab the existing Blockly workspace container before rebuilding layout
    var blocklyDiv = document.getElementById('blockly');
    if (!blocklyDiv) {
      return false;
    }

    // Check URL params (?level=N, ?world=safari|lab|space, ?maker=1, ?custom=<id>)
    function qParam(name) {
      var m = search.match(new RegExp('[?&]' + name + '=([^&]*)'));
      return m ? decodeURIComponent(m[1]) : '';
    }

    var startLevel = Number(qParam('mwlevel') || qParam('level')) || 1;
    if (startLevel < 1 || startLevel > 15) startLevel = 1;
    var customId = qParam('custom');
    var startInMaker = qParam('maker') === '1';

    var activeLevelDef = getLevelDef(startLevel);
    var activeWorldId = qParam('world') || activeLevelDef.world || 'safari';
    var customPlayDef = null;

    if (customId) {
      var published = loadPublishedMazes();
      var found = published.find(function(m) { return m.id === customId; });
      if (found) {
        customPlayDef = {
          level: 0,
          id: found.id,
          title: 'Play-Swap · ' + found.title,
          world: found.world || 'safari',
          parBlocks: Math.max(4, Math.ceil((found.steps || 6) / 2)),
          startDir: 1,
          prompt: 'Created by ' + found.author + '! Guide Thinka Bot to the flag!',
          grid: cloneGrid(found.grid)
        };
        activeLevelDef = customPlayDef;
        activeWorldId = customPlayDef.world;
      }
    }

    // Maker state (8x8 editable grid)
    var makerGrid = [
      [0,0,0,0,0,0,0,0],
      [0,2,1,4,1,0,3,0],
      [0,0,0,0,1,0,6,0],
      [0,5,1,1,1,1,4,0],
      [0,0,0,0,0,0,0,0],
      [0,0,0,0,0,0,0,0],
      [0,0,0,0,0,0,0,0],
      [0,0,0,0,0,0,0,0]
    ];
    var makerBrush = TILE.OPEN;
    var mode = startInMaker ? 'maker' : 'play'; // 'play' | 'maker'
    var starsMap = loadStarsMap();

    // Hide classic Blockly chrome (header, svgMaze, classic run buttons) cleanly
    // while keeping #blockly and Blockly dialogs intact.
    if (!document.getElementById('mwScopedStyle')) {
      var stEl = document.createElement('style');
      stEl.id = 'mwScopedStyle';
      stEl.textContent =
        '#dialog, #dialogShadow { display: none !important; }' +
        '#mazeWorldsShell button:not(.tt-run) { box-shadow: none !important; text-shadow: none !important; margin: 0 !important; line-height: 1.1 !important; border-radius: 10px !important; font-family: "Bricolage Grotesque","Andika",system-ui,sans-serif !important; background: #FFFFFF !important; color: #241C35 !important; border: 2px solid #241C35 !important; }' +
        '#mazeWorldsShell header button { background: #2A2147 !important; color: #FBF6EC !important; border: 1.5px solid #4B3E72 !important; }' +
        '#mazeWorldsShell header button.mw-on { background: #FF5A1F !important; color: #FFFFFF !important; border-color: #FFC233 !important; }' +
        '#mazeWorldsShell header button.mw-lv-on { background: #14B8A6 !important; color: #241C35 !important; border-color: #FFFFFF !important; }' +
        '#mazeWorldsShell header button.mw-lv-done { background: #1FA463 !important; color: #FFFFFF !important; border-color: #DAF5E6 !important; }' +
        '#mazeWorldsShell header button.mw-lv-bonus { color: #FFC233 !important; border-color: #FFC233 !important; }' +
        '#mazeWorldsShell #mwMakerToggle { background: #FF5A1F !important; color: #FFFFFF !important; border-color: #FFC233 !important; }' +
        '#mazeWorldsShell #mwPublishBtn { background: #1FA463 !important; color: #FFFFFF !important; border-color: #241C35 !important; }' +
        '#mazeWorldsShell #mwRunBtn { margin: 0 !important; padding: 0 18px 0 11px !important; min-height: 50px !important; font-size: 18px !important; border-radius: 14px !important; }' +
        '#mazeWorldsShell #mwDemoBtn, #mazeWorldsShell #mwTestMyMaze { background: #FFC233 !important; color: #241C35 !important; border-color: #241C35 !important; }' +
        '#mazeWorldsShell #mwResetBtn { background: #F2EADB !important; color: #241C35 !important; }' +
        '#mazeWorldsShell [data-brush].mw-brush-on { background: #FFF3CC !important; border: 3px solid #FF5A1F !important; }' +
        '#mazeWorldsShell button:hover { filter: brightness(1.06); }' +
        '#mwBlocklySlot #blockly { position: absolute !important; inset: 0 !important; top: 0 !important; left: 0 !important; right: 0 !important; bottom: 0 !important; width: 100% !important; height: 100% !important; }' +
        '#mwBlocklySlot .injectionDiv { position: relative !important; width: 100% !important; height: 100% !important; }' +
        '#mwPhaserHost canvas { display: block; width: 100% !important; height: 100% !important; }';
      document.head.appendChild(stEl);
    }
    Array.prototype.slice.call(document.body.children).forEach(function(el) {
      if (el.id !== 'blockly') {
        el.style.display = 'none';
      }
    });

    document.documentElement.style.cssText = 'height:100%;overflow:hidden;';
    document.body.style.cssText = 'margin:0;height:100%;overflow:hidden;background:#FBF6EC;display:flex;flex-direction:column;font-family:"Bricolage Grotesque","Andika",system-ui,sans-serif;';

    var session = root.ThinkaClass && root.ThinkaClass.session;
    var playerChip = session && session.name
      ? '<span style="background:#3A2F5E;color:#FFC233;padding:4px 10px;border-radius:999px;font-weight:800;font-size:12px;">' + esc(session.name) + '</span>'
      : '';

    var shell = document.createElement('div');
    shell.id = 'mazeWorldsShell';
    shell.style.cssText = 'display:flex;flex-direction:column;width:100%;height:100vh;overflow:hidden;';

    var worldButtonsHtml = WORLDS.map(function(w) {
      return '<button type="button" data-mw-world="' + w.id + '" style="height:30px;padding:0 8px;border-radius:8px;border:2px solid #3A2F5E;background:#2A2147;color:#FBF6EC;font-weight:800;font-size:11.5px;cursor:pointer;white-space:nowrap;">' + w.badge + '</button>';
    }).join('');

    var levelPillsHtml = ALL_LEVELS.map(function(lv) {
      var isBonus = lv.level >= 11;
      return '<button type="button" data-mw-level="' + lv.level + '" title="' + esc(lv.title) + '" style="min-width:22px;height:26px;padding:0 4px;border-radius:6px;border:1.5px solid ' +
        (isBonus ? '#FFC233' : '#4B3E72') + ';background:' + (isBonus ? '#3A2F5E' : '#2A2147') +
        ';color:' + (isBonus ? '#FFC233' : '#FBF6EC') + ';font-weight:800;font-size:11px;cursor:pointer;">' +
        (isBonus ? '★' + lv.level : lv.level) + '</button>';
    }).join('');

    shell.innerHTML =
      '<header style="height:52px;min-height:52px;display:flex;align-items:center;justify-content:space-between;padding:0 12px;background:#241C35;border-bottom:3px solid #14B8A6;color:#FBF6EC;box-sizing:border-box;gap:8px;">' +
        '<div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">' +
          '<a href="index.html" style="color:#241C35;text-decoration:none;font-weight:800;font-size:12px;padding:6px 10px;border-radius:8px;background:#FFC233;">← Hub</a>' +
          '<strong style="font-size:16px;color:#FBF6EC;white-space:nowrap;">Maze Worlds</strong>' +
          playerChip +
        '</div>' +
        '<div id="mwWorldBar" style="display:flex;align-items:center;gap:5px;flex-shrink:0;">' + worldButtonsHtml + '</div>' +
        '<div id="mwLevelBar" style="display:flex;align-items:center;gap:3px;flex-wrap:nowrap;">' + levelPillsHtml + '</div>' +
        '<div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">' +
          '<button type="button" id="mwMakerToggle" style="height:30px;padding:0 10px;border-radius:8px;border:2px solid #FFC233;background:#FF5A1F;color:#FFFFFF;font-weight:800;font-size:11.5px;cursor:pointer;white-space:nowrap;">🛠 Build Your Own Maze</button>' +
          '<a href="maze.html?phaser=0" style="color:#E6DBC6;text-decoration:none;font-weight:700;font-size:12px;padding:5px 8px;border-radius:7px;border:1px solid #5B5170;">Classic</a>' +
        '</div>' +
      '</header>' +
      '<main style="flex:1;min-height:0;display:flex;width:100%;overflow:hidden;box-sizing:border-box;padding:12px;gap:12px;">' +
        '<section id="mwLeftPane" style="width:518px;min-width:518px;display:flex;flex-direction:column;gap:8px;height:100%;overflow:hidden;">' +
          '<div id="mwPhaserHost" style="width:518px;height:518px;border-radius:16px;overflow:hidden;border:3px solid #241C35;background:#FBF6EC;position:relative;box-sizing:border-box;"></div>' +
          '<div id="mwStatusCard" style="flex:1;min-height:0;background:#FFFFFF;border:3px solid #E6DBC6;border-radius:14px;padding:10px 14px;display:flex;flex-direction:column;justify-content:space-between;box-sizing:border-box;">' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
              '<strong id="mwLevelTitle" style="font-size:16px;color:#241C35;">Level 1 · Straight Trail</strong>' +
              '<span id="mwStarHud" style="font-size:17px;font-weight:800;color:#FF5A1F;letter-spacing:2px;">☆ ☆ ☆</span>' +
            '</div>' +
            '<p id="mwPrompt" style="margin:2px 0;font-size:13px;color:#5B5170;line-height:1.3;"></p>' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:4px;">' +
              '<div id="mwGoalChips" style="display:flex;gap:5px;font-size:11px;font-weight:800;color:#241C35;min-width:0;">' +
                '<span id="mwChipGoal" style="padding:3px 8px;border-radius:999px;background:#F2EADB;">1★ Goal</span>' +
                '<span id="mwChipStars" style="padding:3px 8px;border-radius:999px;background:#F2EADB;">2★ Stars</span>' +
                '<span id="mwChipBudget" style="padding:3px 8px;border-radius:999px;background:#F2EADB;">3★ Max 5 blocks</span>' +
              '</div>' +
              '<div id="mwPlayBtns" style="display:flex;gap:6px;align-items:center;flex-shrink:0;">' +
                '<button type="button" id="mwRunBtn" class="tt-run tt-run--go" style="cursor:pointer;">Run</button>' +
                '<button type="button" id="mwDemoBtn" title="Watch Thinka Bot find the way" style="height:38px;padding:0 11px;border-radius:10px;border:2px solid #241C35;background:#FFC233;color:#241C35;font-weight:800;font-size:13px;cursor:pointer;">⚡ Demo</button>' +
                '<button type="button" id="mwResetBtn" style="height:38px;padding:0 12px;border-radius:10px;border:2px solid #241C35;background:#F2EADB;color:#241C35;font-weight:800;font-size:13px;cursor:pointer;">↺ Reset</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</section>' +
        '<section id="mwRightPane" style="flex:1;min-width:0;height:100%;position:relative;display:flex;flex-direction:column;overflow:hidden;border-radius:16px;border:3px solid #E6DBC6;background:#FFFFFF;box-sizing:border-box;">' +
          '<div id="mwBlocklySlot" style="width:100%;flex:1 1 auto;min-height:0;position:relative;overflow:hidden;"></div>' +
          '<div id="mwMakerPanel" style="display:none;width:100%;height:100%;padding:16px 20px;box-sizing:border-box;flex-direction:column;justify-content:space-between;background:#FBF6EC;overflow:hidden;">' +
            '<div>' +
              '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">' +
                '<h2 style="margin:0;font-size:22px;color:#241C35;">🛠 Build Your Own Maze</h2>' +
                '<span id="mwBfsBadge" style="padding:6px 14px;border-radius:999px;font-weight:800;font-size:14px;background:#DAF5E6;color:#1FA463;border:2px solid #1FA463;">✓ Bot can finish!</span>' +
              '</div>' +
              '<p id="mwBfsReason" style="margin:0 0 12px 0;font-size:14px;font-weight:700;color:#5B5170;">Tap a tile below, then click or drag on the left grid to paint your maze!</p>' +
              '<div style="display:flex;gap:10px;align-items:center;margin-bottom:12px;">' +
                '<label style="font-weight:800;font-size:14px;color:#241C35;">Maze Name:</label>' +
                '<input id="mwMakerTitle" type="text" maxlength="36" value="My Safari Maze" style="flex:1;height:40px;padding:0 12px;border-radius:10px;border:2px solid #241C35;font-size:15px;font-weight:700;color:#241C35;background:#FFFFFF;">' +
              '</div>' +
              '<div style="font-size:13px;font-weight:800;color:#5B5170;margin-bottom:8px;">CHOOSE A TILE TO PAINT (CLICK GRID ON LEFT):</div>' +
              '<div id="mwPalette" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px;">' +
                '<button type="button" data-brush="1" class="mw-brush-on" style="min-height:46px;border-radius:12px;border:3px solid #FF5A1F;background:#FFFFFF;font-weight:800;font-size:14px;color:#241C35;cursor:pointer;">⬜ Open Path</button>' +
                '<button type="button" data-brush="0" style="min-height:46px;border-radius:12px;border:2px solid #241C35;background:#F2EADB;font-weight:800;font-size:14px;color:#241C35;cursor:pointer;">🧱 Wall</button>' +
                '<button type="button" data-brush="2" style="min-height:46px;border-radius:12px;border:2px solid #241C35;background:#DDF0FE;font-weight:800;font-size:14px;color:#241C35;cursor:pointer;">🤖 Start (Bot)</button>' +
                '<button type="button" data-brush="3" style="min-height:46px;border-radius:12px;border:2px solid #241C35;background:#DAF5E6;font-weight:800;font-size:14px;color:#241C35;cursor:pointer;">🏁 Goal Flag</button>' +
                '<button type="button" data-brush="4" style="min-height:46px;border-radius:12px;border:2px solid #241C35;background:#FFF3CC;font-weight:800;font-size:14px;color:#241C35;cursor:pointer;">★ Star</button>' +
                '<button type="button" data-brush="5" style="min-height:46px;border-radius:12px;border:2px solid #241C35;background:#FFF3CC;font-weight:800;font-size:14px;color:#241C35;cursor:pointer;">🔑 Golden Key</button>' +
                '<button type="button" data-brush="6" style="min-height:46px;border-radius:12px;border:2px solid #241C35;background:#FFE3D6;font-weight:800;font-size:14px;color:#241C35;cursor:pointer;">🚪 Locked Door</button>' +
                '<button type="button" data-brush="7" style="min-height:46px;border-radius:12px;border:2px solid #241C35;background:#DDF0FE;font-weight:800;font-size:14px;color:#241C35;cursor:pointer;">🌀 Warp Pad A</button>' +
                '<button type="button" data-brush="8" style="min-height:46px;border-radius:12px;border:2px solid #241C35;background:#ECE6FF;font-weight:800;font-size:14px;color:#241C35;cursor:pointer;">⚡ Warp Pad B</button>' +
              '</div>' +
              '<div style="display:flex;gap:8px;align-items:center;margin-bottom:8px;">' +
                '<span style="font-size:12px;font-weight:800;color:#5B5170;">TEMPLATES:</span>' +
                '<button type="button" id="mwTplStarter" style="height:36px;padding:0 12px;border-radius:9px;border:2px solid #E6DBC6;background:#FFFFFF;font-weight:800;font-size:12px;color:#241C35;cursor:pointer;">Key &amp; Door</button>' +
                '<button type="button" id="mwTplWarp" style="height:36px;padding:0 12px;border-radius:9px;border:2px solid #E6DBC6;background:#FFFFFF;font-weight:800;font-size:12px;color:#241C35;cursor:pointer;">Warp Lab</button>' +
                '<button type="button" id="mwTplClear" style="height:36px;padding:0 12px;border-radius:9px;border:2px solid #E6DBC6;background:#FFFFFF;font-weight:800;font-size:12px;color:#241C35;cursor:pointer;">Blank Grid</button>' +
              '</div>' +
            '</div>' +
            '<div style="background:#FFFFFF;border:2px solid #E6DBC6;border-radius:14px;padding:12px 14px;display:flex;flex-direction:column;gap:10px;">' +
              '<div id="mwPublishNote" style="font-size:13px;font-weight:700;color:#5B5170;min-height:20px;">Test-play your maze or publish it to Play-Swap for classmates!</div>' +
              '<div style="display:flex;gap:10px;">' +
                '<button type="button" id="mwTestMyMaze" style="flex:1;height:46px;border-radius:12px;border:2px solid #241C35;background:#FFC233;color:#241C35;font-weight:800;font-size:15px;cursor:pointer;">▶ Test-Play My Maze</button>' +
                '<button type="button" id="mwPublishBtn" style="flex:1.3;height:46px;border-radius:12px;border:2px solid #241C35;background:#1FA463;color:#FFFFFF;font-weight:800;font-size:15px;cursor:pointer;">🚀 Publish to Play-Swap</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</section>' +
      '</main>';

    document.body.appendChild(shell);

    // Move live #blockly into our right pane cleanly
    var blocklySlot = document.getElementById('mwBlocklySlot');
    blocklyDiv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;';
    blocklySlot.appendChild(blocklyDiv);
    function resizeBlockly() {
      if (root.Blockly && root.BlocklyInterface && root.BlocklyInterface.workspace) {
        try { root.Blockly.svgResize(root.BlocklyInterface.workspace); } catch (e) {}
      }
    }
    setTimeout(resizeBlockly, 80); setTimeout(resizeBlockly, 300);
    root.addEventListener('resize', resizeBlockly);

    // Phaser 3 stage state
    var STAGE_W = 512;
    var STAGE_H = 512;
    var GRID_N = 8;
    var CELL = 56;
    var OFF_X = Math.floor((STAGE_W - GRID_N * CELL) / 2);
    var OFF_Y = Math.floor((STAGE_H - GRID_N * CELL) / 2);

    var sceneRef = null;
    var boardLayer = null;
    var decoLayer = null;
    var trailGfx = null;
    var botSprite = null;
    var ready = false;
    var running = false;
    var runTimers = [];
    var playGrid = cloneGrid(activeLevelDef.grid);
    var botState = {x: 1, y: 1, dir: activeLevelDef.startDir || 1, hasKey: false, starsGot: 0, totalStars: 0, earnedStars: 0, won: false};

    function currentGrid() {
      return mode === 'maker' ? makerGrid : playGrid;
    }

    function clearRunTimers() {
      runTimers.forEach(function(t) { if (t && t.remove) t.remove(false); });
      runTimers = [];
      running = false;
    }

    function findTile(grid, val) {
      for (var y = 0; y < grid.length; y++) {
        for (var x = 0; x < grid[y].length; x++) {
          if (grid[y][x] === val) return {x: x, y: y};
        }
      }
      return null;
    }

    function countTiles(grid, val) {
      var n = 0;
      for (var y = 0; y < grid.length; y++) {
        for (var x = 0; x < grid[y].length; x++) {
          if (grid[y][x] === val) n++;
        }
      }
      return n;
    }

    function resetBotToStart() {
      clearRunTimers();
      playGrid = cloneGrid(activeLevelDef.grid);
      var st = findTile(playGrid, TILE.START) || {x: 1, y: 1};
      botState = {
        x: st.x,
        y: st.y,
        dir: activeLevelDef.startDir !== undefined ? activeLevelDef.startDir : 1,
        hasKey: false,
        starsGot: 0,
        totalStars: countTiles(playGrid, TILE.STAR),
        earnedStars: starsMap[activeLevelDef.level] || 0,
        won: false
      };
      if (trailGfx) trailGfx.clear();
      redrawBoard();
      updateHud();
    }

    function updateHud() {
      var titleEl = document.getElementById('mwLevelTitle');
      var promptEl = document.getElementById('mwPrompt');
      var starEl = document.getElementById('mwStarHud');
      var chipBudget = document.getElementById('mwChipBudget');
      var chipStars = document.getElementById('mwChipStars');
      var chipGoal = document.getElementById('mwChipGoal');

      if (mode === 'maker') {
        titleEl.textContent = '🛠 Maze Maker · ' + (document.getElementById('mwMakerTitle').value || 'Custom Maze');
        promptEl.textContent = 'Click or drag on the grid above to paint walls, stars, keys, doors, and warp pads!';
        starEl.textContent = '★ MAKER';
      } else {
        titleEl.textContent = activeLevelDef.title;
        promptEl.textContent = activeLevelDef.prompt;
        var st = botState.earnedStars || 0;
        starEl.textContent = (st >= 1 ? '★' : '☆') + ' ' + (st >= 2 ? '★' : '☆') + ' ' + (st >= 3 ? '★' : '☆');
      }

      var blockCount = workspaceBlockCount();
      var par = activeLevelDef.parBlocks || 6;
      chipGoal.style.background = botState.won ? '#DAF5E6' : '#F2EADB';
      chipStars.textContent = '2★ Stars ' + botState.starsGot + '/' + botState.totalStars;
      chipStars.style.background = (botState.totalStars === 0 || botState.starsGot >= botState.totalStars) && botState.won ? '#DAF5E6' : '#F2EADB';
      chipBudget.textContent = blockCount ? ('3★ ' + blockCount + ' of ' + par + ' blocks') : ('3★ Max ' + par + ' blocks');
      chipBudget.title = 'Use ' + par + ' blocks or fewer for the third star.';
      chipBudget.style.background = botState.won && blockCount <= par ? '#DAF5E6' : '#F2EADB';

      // Highlight active world button
      document.querySelectorAll('[data-mw-world]').forEach(function(btn) {
        var on = btn.getAttribute('data-mw-world') === activeWorldId;
        btn.classList.toggle('mw-on', on);
        btn.style.borderColor = on ? '#FFC233' : '#3A2F5E';
      });

      // Highlight active level button
      document.querySelectorAll('[data-mw-level]').forEach(function(btn) {
        var n = Number(btn.getAttribute('data-mw-level'));
        var on = mode === 'play' && activeLevelDef.level === n;
        var isBonus = n >= 11;
        var earned = starsMap[n] || 0;
        btn.classList.toggle('mw-lv-on', on); btn.classList.toggle('mw-lv-done', !on && !!earned); btn.classList.toggle('mw-lv-bonus', !on && !earned && isBonus);
        btn.style.color = on ? '#241C35' : (isBonus && !earned ? '#FFC233' : '#FBF6EC');
      });

      // Update Maker BFS badge
      var bfs = solveMaze(makerGrid);
      var badge = document.getElementById('mwBfsBadge');
      var reason = document.getElementById('mwBfsReason');
      var pubBtn = document.getElementById('mwPublishBtn');
      if (bfs.solvable) {
        badge.textContent = '✓ Bot can finish (' + bfs.steps + ' steps)';
        badge.style.background = '#DAF5E6';
        badge.style.color = '#1FA463';
        badge.style.borderColor = '#1FA463';
        reason.textContent = 'Awesome! Thinka Bot checked: there is a way from Start to the Flag' + (bfs.hasKeyDoor ? ' (with the Key & Door)' : '') + (bfs.hasTeleporter ? ' (with Warp Pads)' : '') + '.';
        pubBtn.disabled = false;
        pubBtn.style.opacity = '1';
      } else {
        badge.textContent = 'No way through yet';
        badge.style.background = '#ECE6FF';
        badge.style.color = '#6E4FE0';
        badge.style.borderColor = '#8B6CF6';
        reason.textContent = bfs.reason;
        pubBtn.disabled = true;
        pubBtn.style.opacity = '0.5';
      }
    }

    function cellCenter(cx, cy) {
      return {
        x: OFF_X + cx * CELL + CELL / 2,
        y: OFF_Y + cy * CELL + CELL / 2
      };
    }

    function redrawBoard() {
      if (!sceneRef || !boardLayer) return;
      boardLayer.removeAll(true);
      if (decoLayer) decoLayer.removeAll(true);

      var w = getWorld(activeWorldId);
      var grid = currentGrid();

      // World backdrop + subtle thematic decorations
      decoLayer.add(sceneRef.add.rectangle(STAGE_W / 2, STAGE_H / 2, STAGE_W, STAGE_H, w.bg, 1));
      var gDeco = sceneRef.add.graphics();
      if (w.id === 'safari') {
        gDeco.fillStyle(0xFFC233, 0.22);
        gDeco.fillCircle(64, 48, 52);
        gDeco.fillStyle(0x3D7A47, 0.25);
        gDeco.fillEllipse(480, 48, 90, 26);
        gDeco.fillEllipse(60, 476, 84, 24);
      } else if (w.id === 'lab') {
        gDeco.lineStyle(2, 0x3FA9F5, 0.22);
        for (var lx = 24; lx < STAGE_W; lx += 44) {
          gDeco.lineBetween(lx, 0, lx, STAGE_H);
        }
        for (var ly = 24; ly < STAGE_H; ly += 44) {
          gDeco.lineBetween(0, ly, STAGE_W, ly);
        }
      } else {
        gDeco.fillStyle(0xFFFFFF, 0.65);
        for (var s = 0; s < 36; s++) {
          var sx = (s * 97 + 23) % STAGE_W;
          var sy = (s * 61 + 17) % STAGE_H;
          gDeco.fillCircle(sx, sy, (s % 3) + 1);
        }
      }
      decoLayer.add(gDeco);

      // Draw 8x8 tiles
      for (var y = 0; y < GRID_N; y++) {
        for (var x = 0; x < GRID_N; x++) {
          var v = grid[y][x];
          var pt = cellCenter(x, y);
          if (v === TILE.WALL) {
            var wallRect = sceneRef.add.rectangle(pt.x, pt.y, CELL - 4, CELL - 4, w.wall, 1);
            wallRect.setStrokeStyle(2, w.wallTop, 0.7);
            var cap = sceneRef.add.rectangle(pt.x, pt.y - 16, CELL - 12, 10, w.wallTop, 0.85);
            boardLayer.add([wallRect, cap]);
          } else {
            var tileRect = sceneRef.add.rectangle(pt.x, pt.y, CELL - 2, CELL - 2, w.path, 1);
            tileRect.setStrokeStyle(1.5, w.pathStroke, 0.9);
            boardLayer.add(tileRect);

            if (v === TILE.GOAL) {
              var flagPole = sceneRef.add.rectangle(pt.x - 10, pt.y, 4, 34, 0x241C35);
              var flagTri = sceneRef.add.triangle(pt.x + 4, pt.y - 8, 0, -10, 22, 0, 0, 10, 0x1FA463);
              var ring = sceneRef.add.circle(pt.x, pt.y, 20, 0x1FA463, 0.16).setStrokeStyle(2, 0x1FA463);
              boardLayer.add([ring, flagPole, flagTri]);
            } else if (v === TILE.STAR) {
              var star = sceneRef.add.star(pt.x, pt.y, 5, 8, 16, 0xFFC233).setStrokeStyle(2, 0xFF5A1F);
              boardLayer.add(star);
            } else if (v === TILE.KEY) {
              var keyGlow = sceneRef.add.circle(pt.x, pt.y, 18, 0xFFC233, 0.28).setStrokeStyle(2, 0xFF5A1F);
              var keyTxt = sceneRef.add.text(pt.x, pt.y, 'KEY', {
                fontFamily: TP.FONTS.display, fontSize: '13px', fontStyle: '800', color: '#241C35'
              }).setOrigin(0.5);
              boardLayer.add([keyGlow, keyTxt]);
            } else if (v === TILE.DOOR) {
              var locked = !botState.hasKey || mode === 'maker';
              var doorBg = sceneRef.add.rectangle(pt.x, pt.y, CELL - 10, CELL - 10, locked ? 0xFF5A1F : 0xDAF5E6, locked ? 0.9 : 0.7)
                .setStrokeStyle(3, locked ? 0x241C35 : 0x1FA463);
              var doorLbl = sceneRef.add.text(pt.x, pt.y, locked ? 'LOCK' : 'OPEN', {
                fontFamily: TP.FONTS.display, fontSize: '11px', fontStyle: '800', color: locked ? '#FFFFFF' : '#1FA463'
              }).setOrigin(0.5);
              boardLayer.add([doorBg, doorLbl]);
            } else if (v === TILE.WARP_A || v === TILE.WARP_B) {
              var wc = v === TILE.WARP_A ? 0x14B8A6 : 0x8B6CF6;
              var outer = sceneRef.add.circle(pt.x, pt.y, 20, wc, 0.24).setStrokeStyle(3, wc);
              var inner = sceneRef.add.circle(pt.x, pt.y, 11, wc, 0.85);
              var wlbl = sceneRef.add.text(pt.x, pt.y, v === TILE.WARP_A ? 'A' : 'B', {
                fontFamily: TP.FONTS.display, fontSize: '14px', fontStyle: '800', color: '#FFFFFF'
              }).setOrigin(0.5);
              boardLayer.add([outer, inner, wlbl]);
            } else if (v === TILE.START && mode === 'maker') {
              var stBadge = sceneRef.add.circle(pt.x, pt.y, 18, 0x3FA9F5, 0.3).setStrokeStyle(2, 0x3FA9F5);
              var stTxt = sceneRef.add.text(pt.x, pt.y, 'BOT', {
                fontFamily: TP.FONTS.display, fontSize: '12px', fontStyle: '800', color: '#241C35'
              }).setOrigin(0.5);
              boardLayer.add([stBadge, stTxt]);
            }
          }
        }
      }

      // Position Thinka Bot sprite in Play Mode
      if (botSprite) {
        botSprite.setVisible(mode === 'play');
        var bp = cellCenter(botState.x, botState.y);
        botSprite.setPosition(bp.x, bp.y);
      }
    }

    function paintCellAtPointer(pointer) {
      if (mode !== 'maker') return;
      var gx = Math.floor((pointer.x - OFF_X) / CELL);
      var gy = Math.floor((pointer.y - OFF_Y) / CELL);
      if (gx < 0 || gy < 0 || gx >= GRID_N || gy >= GRID_N) return;

      // Ensure only 1 Start and 1 Goal exist; at most 2 Warp A and 2 Warp B
      if (makerBrush === TILE.START || makerBrush === TILE.GOAL) {
        for (var y = 0; y < GRID_N; y++) {
          for (var x = 0; x < GRID_N; x++) {
            if (makerGrid[y][x] === makerBrush) makerGrid[y][x] = TILE.OPEN;
          }
        }
      }
      makerGrid[gy][gx] = makerBrush;
      TP.sfx('click');
      redrawBoard();
      updateHud();
    }

    function animatePath(pathSteps, blockCountUsed, byBlocks) {
      clearRunTimers();
      resetBotToStart();
      if (!pathSteps || pathSteps.length < 2) return;
      running = true;
      var w = getWorld(activeWorldId);
      var stepMs = TP.reduced() ? 90 : 210;

      for (var i = 1; i < pathSteps.length; i++) {
        (function(idx) {
          var timer = sceneRef.time.delayedCall(idx * stepMs, function() {
            var prev = pathSteps[idx - 1];
            var cur = pathSteps[idx];
            var p1 = cellCenter(prev.x, prev.y);
            var p2 = cellCenter(cur.x, cur.y);

            if (trailGfx && !cur.via) {
              trailGfx.lineStyle(6, w.trail, 0.55);
              trailGfx.lineBetween(p1.x, p1.y, p2.x, p2.y);
            }

            botState.x = cur.x;
            botState.y = cur.y;

            // Collect star / key / unlock door
            var cell = playGrid[cur.y][cur.x];
            if (cell === TILE.STAR) {
              playGrid[cur.y][cur.x] = TILE.OPEN;
              botState.starsGot++;
              TP.sfx('pop');
            } else if (cell === TILE.KEY) {
              playGrid[cur.y][cur.x] = TILE.OPEN;
              botState.hasKey = true;
              TP.sfx('pop');
            }
            if (cur.via) {
              TP.sfx('click');
            }

            redrawBoard();
            if (botSprite && !TP.reduced()) {
              botSprite.setPosition(p1.x, p1.y);
              sceneRef.tweens.add({
                targets: botSprite,
                x: p2.x,
                y: p2.y,
                duration: Math.max(80, stepMs - 30),
                ease: 'Quad.easeOut'
              });
            }

            if (idx === pathSteps.length - 1) {
              running = false;
              if (playGrid[cur.y][cur.x] === TILE.GOAL) {
                botState.won = true;
                var allStars = botState.totalStars === 0 || botState.starsGot >= botState.totalStars;
                var par = activeLevelDef.parBlocks || 6;
                var stars = 1 + (allStars ? 1 : 0) + (allStars && blockCountUsed <= par ? 1 : 0);
                botState.earnedStars = Math.max(botState.earnedStars, stars);
                if (activeLevelDef.level > 0) {
                  starsMap[activeLevelDef.level] = Math.max(starsMap[activeLevelDef.level] || 0, stars);
                  saveStars(activeLevelDef.level, stars);
                }
                TP.sfx('win');
                document.getElementById('mwPrompt').textContent = '🎉 Level cleared! Earned ' + stars + ' ★!';
                if (byBlocks && activeLevelDef.level === 1 && root.ThinkaTutorial) root.ThinkaTutorial.win();
              }
              updateHud();
            } else {
              updateHud();
            }
          });
          runTimers.push(timer);
        })(i);
      }
    }

    /**
     * Execute the student's actual Blockly Maze blocks on the current grid
     * (supporting Move Forward, Turn Left/Right, Repeat Until Goal, If Path,
     * Keys, Locked Doors, and Paired Teleporters!).
     */
    function runBlocklyProgram() {
      // Read the blocks through ThinkaBlocklyBridge: the compiled Blockly
      // bundle renames its own objects, so plain data is all we can rely on.
      var bridge = root.ThinkaBlocklyBridge;
      var stacks = [];
      try { stacks = bridge && bridge.program ? bridge.program() : []; } catch (e) { stacks = []; }
      if (!stacks || !stacks.length) {
        // Gentle jacaranda hint (never red!)
        document.getElementById('mwPrompt').textContent = 'Drag a Move Forward block into the white space on the right (or tap ⚡ Demo to watch Thinka Bot)!';
        TP.sfx('miss');
        return;
      }
      var grid = cloneGrid(activeLevelDef.grid);
      var st = findTile(grid, TILE.START) || {x: 1, y: 1};
      var dir = activeLevelDef.startDir !== undefined ? activeLevelDef.startDir : 1; // 0=N,1=E,2=S,3=W
      var dx = [0, 1, 0, -1];
      var dy = [-1, 0, 1, 0];
      var x = st.x, y = st.y, hasKey = false;
      var path = [{x: x, y: y, dir: null}];
      var stepsGuard = 0;
      var bumped = false;

      function isOpen(tx, ty) {
        if (tx < 0 || ty < 0 || tx >= GRID_N || ty >= GRID_N) return false;
        var c = grid[ty][tx];
        if (c === TILE.WALL) return false;
        if (c === TILE.DOOR && !hasKey) return false;
        return true;
      }

      function warpOf(tx, ty, val) {
        for (var ry = 0; ry < GRID_N; ry++) {
          for (var rx = 0; rx < GRID_N; rx++) {
            if ((rx !== tx || ry !== ty) && grid[ry][rx] === val) return {x: rx, y: ry};
          }
        }
        return null;
      }

      function atGoal() {
        return grid[y][x] === TILE.GOAL;
      }

      function pathOpen(cond) {
        var checkDir = cond === 'isPathForward' ? dir :
            (cond === 'isPathLeft' ? (dir + 3) % 4 : (cond === 'isPathBackward' ? (dir + 2) % 4 : (dir + 1) % 4));
        return isOpen(x + dx[checkDir], y + dy[checkDir]);
      }

      // Run one stack of blocks (a plain list of {type, fields, inputs}).
      function execStack(list) {
        list = list || [];
        for (var i = 0; i < list.length && stepsGuard < 120 && !bumped && !atGoal(); i++) {
          stepsGuard++;
          var b = list[i];
          var t = b.type;
          var f = b.fields || {};
          var inputs = b.inputs || {};
          if (t === 'maze_moveForward') {
            var nx = x + dx[dir];
            var ny = y + dy[dir];
            if (!isOpen(nx, ny)) {
              bumped = true;
              break;
            }
            x = nx; y = ny;
            var cell = grid[y][x];
            if (cell === TILE.KEY) hasKey = true;
            var via = null;
            if (cell === TILE.WARP_A || cell === TILE.WARP_B) {
              var wt = warpOf(x, y, cell);
              if (wt) { via = {x: x, y: y}; x = wt.x; y = wt.y; }
            }
            path.push({x: x, y: y, via: via});
          } else if (t === 'maze_turn') {
            dir = (dir + (f.DIR === 'turnLeft' ? 3 : 1)) % 4;
          } else if (t === 'maze_forever') {
            var loopGuard = 0;
            while (inputs.DO && loopGuard++ < 40 && !bumped && !atGoal()) {
              execStack(inputs.DO);
            }
          } else if (t === 'maze_whilePath') {
            var whileGuard = 0;
            while (inputs.DO && whileGuard++ < 40 && !bumped && !atGoal() && pathOpen(f.DIR)) {
              execStack(inputs.DO);
            }
          } else if (t === 'maze_repeat') {
            var times = Number(f.TIMES) || 2;
            for (var k = 0; k < times && !bumped && !atGoal(); k++) {
              execStack(inputs.DO);
            }
          } else if (t === 'maze_if' || t === 'maze_ifElse') {
            if (pathOpen(f.DIR)) execStack(inputs.DO);
            else if (t === 'maze_ifElse') execStack(inputs.ELSE);
          }
        }
      }

      execStack(stacks[0]);
      var totalBlocks = workspaceBlockCount();
      animatePath(path, totalBlocks, true);
      if (bumped) {
        TP.sfx('miss');
        document.getElementById('mwPrompt').textContent = 'Bump! Thinka Bot hit a wall or a locked door. Change your blocks and try again!';
      } else if (path.length < 2) {
        document.getElementById('mwPrompt').textContent = 'Thinka Bot did not move yet. Snap a Move Forward block on, then press Run!';
      }
    }

    function workspaceBlockCount() {
      var bridge = root.ThinkaBlocklyBridge;
      try { return bridge && bridge.blockCount ? bridge.blockCount() : 0; } catch (e) { return 0; }
    }

    function runSmartDemo() {
      var res = solveMaze(activeLevelDef.grid);
      if (res.solvable) {
        animatePath(res.path, activeLevelDef.parBlocks || 5);
      } else {
        document.getElementById('mwPrompt').textContent = res.reason;
      }
    }

    function setMode(nextMode) {
      mode = nextMode;
      var makerPanel = document.getElementById('mwMakerPanel');
      var toggleBtn = document.getElementById('mwMakerToggle');
      var playBtns = document.getElementById('mwPlayBtns');
      if (mode === 'maker') {
        blocklySlot.style.display = 'none';
        makerPanel.style.display = 'flex';
        playBtns.style.display = 'none';
        toggleBtn.textContent = '← Back to Play';
        toggleBtn.style.background = '#14B8A6';
        toggleBtn.style.color = '#241C35';
      } else {
        makerPanel.style.display = 'none';
        blocklySlot.style.display = 'block';
        playBtns.style.display = 'flex';
        toggleBtn.textContent = '🛠 Build Your Own Maze';
        toggleBtn.style.background = '#FF5A1F';
        toggleBtn.style.color = '#FFFFFF';
        setTimeout(resizeBlockly, 40);
      }
      resetBotToStart();
    }

    function selectWorld(worldId) {
      activeWorldId = getWorld(worldId).id;
      redrawBoard();
      updateHud();
    }

    function selectLevel(levelNum) {
      activeLevelDef = getLevelDef(levelNum);
      activeWorldId = activeLevelDef.world || activeWorldId;
      if (mode !== 'play') setMode('play');
      else resetBotToStart();
    }

    // Wire header & control events
    document.querySelectorAll('[data-mw-world]').forEach(function(btn) {
      btn.addEventListener('click', function() { selectWorld(btn.getAttribute('data-mw-world')); });
    });
    document.querySelectorAll('[data-mw-level]').forEach(function(btn) {
      btn.addEventListener('click', function() { selectLevel(Number(btn.getAttribute('data-mw-level'))); });
    });
    document.getElementById('mwMakerToggle').addEventListener('click', function() {
      setMode(mode === 'maker' ? 'play' : 'maker');
    });
    document.getElementById('mwRunBtn').addEventListener('click', runBlocklyProgram);
    document.getElementById('mwDemoBtn').addEventListener('click', runSmartDemo);
    document.getElementById('mwResetBtn').addEventListener('click', resetBotToStart);

    // Wire Maker palette & templates
    document.querySelectorAll('[data-brush]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        makerBrush = Number(btn.getAttribute('data-brush'));
        document.querySelectorAll('[data-brush]').forEach(function(b) {
          b.classList.toggle('mw-brush-on', b === btn);
        });
      });
    });

    document.getElementById('mwTplStarter').addEventListener('click', function() {
      makerGrid = cloneGrid(BONUS_LEVELS[0].grid);
      redrawBoard(); updateHud();
    });
    document.getElementById('mwTplWarp').addEventListener('click', function() {
      makerGrid = cloneGrid(BONUS_LEVELS[1].grid);
      redrawBoard(); updateHud();
    });
    document.getElementById('mwTplClear').addEventListener('click', function() {
      makerGrid = [
        [0,0,0,0,0,0,0,0],
        [0,2,1,1,1,1,1,0],
        [0,1,1,1,1,1,1,0],
        [0,1,1,1,1,1,1,0],
        [0,1,1,1,1,1,1,0],
        [0,1,1,1,1,1,1,0],
        [0,1,1,1,1,1,3,0],
        [0,0,0,0,0,0,0,0]
      ];
      redrawBoard(); updateHud();
    });

    document.getElementById('mwTestMyMaze').addEventListener('click', function() {
      var res = solveMaze(makerGrid);
      var title = document.getElementById('mwMakerTitle').value.trim() || 'My Custom Maze';
      activeLevelDef = {
        level: 0,
        id: 'custom-preview',
        title: 'Test · ' + title,
        world: activeWorldId,
        parBlocks: Math.max(4, Math.ceil((res.steps || 6) / 2)),
        startDir: 1,
        prompt: res.solvable ? 'Testing your own maze! Collect stars and reach the flag!' : res.reason,
        grid: cloneGrid(makerGrid)
      };
      setMode('play');
    });

    document.getElementById('mwPublishBtn').addEventListener('click', function() {
      var res = solveMaze(makerGrid);
      if (!res.solvable) {
        updateHud();
        return;
      }
      var title = document.getElementById('mwMakerTitle').value.trim() || 'My Custom Maze';
      var saved = publishMazeToPlaySwap({
        title: title,
        world: activeWorldId,
        grid: makerGrid,
        steps: res.steps,
        starsCount: res.starsCount
      });
      TP.sfx('win');
      var note = document.getElementById('mwPublishNote');
      note.innerHTML = '<span style="color:#1FA463;">✓ Published "' + esc(saved.title) + '" to Play-Swap!</span> ' +
        '<a href="playswap.html?tab=mazes" style="color:#FF5A1F;font-weight:800;margin-left:6px;">Open Play-Swap →</a>';
    });

    // Mount Phaser 3 Canvas 2D stage
    var hostEl = document.getElementById('mwPhaserHost');
    var api = {
      getState: function() {
        var bfs = solveMaze(makerGrid);
        return {
          ready: ready,
          mode: mode,
          world: activeWorldId,
          level: activeLevelDef.level,
          levelId: activeLevelDef.id || ('level-' + activeLevelDef.level),
          starsGot: botState.starsGot,
          totalStars: botState.totalStars,
          earnedStars: botState.earnedStars,
          won: botState.won,
          makerSolvable: bfs.solvable,
          makerSteps: bfs.steps,
          publishedCount: loadPublishedMazes().length
        };
      },
      selectWorld: selectWorld,
      selectLevel: selectLevel,
      setMode: setMode,
      runDemo: runSmartDemo,
      setMakerCell: function(x, y, val) {
        if (y >= 0 && y < GRID_N && x >= 0 && x < GRID_N) {
          makerGrid[y][x] = val;
          redrawBoard();
          updateHud();
        }
      },
      publishMaker: function(title) {
        if (title) document.getElementById('mwMakerTitle').value = title;
        document.getElementById('mwPublishBtn').click();
        return loadPublishedMazes()[0] || null;
      }
    };

    TP.load(function(Phaser) {
      var sceneConfig = {
        key: 'ThinkaMazeWorldsScene',
        preload: function() {
          this.load.image('thinka-bot', 'thinka-art/bot/thinka-bot.png');
        },
        create: function() {
          sceneRef = this;
          decoLayer = this.add.container(0, 0).setDepth(1);
          boardLayer = this.add.container(0, 0).setDepth(10);
          trailGfx = this.add.graphics().setDepth(20);
          if (this.textures.exists('thinka-bot')) {
            botSprite = this.add.image(0, 0, 'thinka-bot').setDisplaySize(46, 46).setDepth(30);
          } else {
            botSprite = this.add.circle(0, 0, 20, 0xFF5A1F).setStrokeStyle(3, 0x241C35).setDepth(30);
          }

          var dragging = false;
          this.input.on('pointerdown', function(p) {
            dragging = true;
            paintCellAtPointer(p);
          });
          this.input.on('pointermove', function(p) {
            if (dragging && p.isDown) paintCellAtPointer(p);
          });
          this.input.on('pointerup', function() { dragging = false; });

          ready = true;
          if (mode === 'maker') setMode('maker');
          else resetBotToStart();
        }
      };

      TP.mount(hostEl, {
        width: STAGE_W,
        height: STAGE_H,
        backgroundColor: '#FBF6EC',
        scene: sceneConfig
      });
    }, function() {
      // Fallback: leave page usable
    });

    root.ThinkaMazePhaser.current = api;
    mountLevelOneCoach(function() {
      return mode === 'play' && activeLevelDef.level === 1;
    });
    return true;
  }

  /**
   * Level 1 coach: drag a second "move forward" in, snap it under the first,
   * then press Run. Reads the workspace through ThinkaBlocklyBridge.
   */
  function mountLevelOneCoach(isLevelOne) {
    var TT = root.ThinkaTutorial;
    if (!TT || !TT.blockly || !TT.blockly.ready()) return null;
    var B = TT.blockly;

    function moveCount(stack) {
      return stack.filter(function(n) { return n.type === 'maze_moveForward'; }).length;
    }
    // The stack with the most moves is the child's program; others are loose.
    function mainIndex(prog) {
      var best = 0;
      prog.forEach(function(stack, i) { if (moveCount(stack) > moveCount(prog[best])) best = i; });
      return best;
    }
    function looseBlock() {
      var prog = B.program();
      var main = mainIndex(prog);
      for (var i = 0; i < prog.length; i++) {
        if (i !== main && prog[i].length) return prog[i][0];
      }
      return null;
    }

    var coach = TT.mount({
      id: 'maze',
      panel: '#mwRightPane',
      before: '#mwBlocklySlot',
      stripClass: 'tt-coach--inset',
      active: isLevelOne,
      steps: [
        {
          say: 'Drag a “move forward” block from the left into the big space.',
          action: 'drag',
          place: 'right',
          target: function() { return B.flyoutBlockRect('maze_moveForward'); },
          drop: function() { return B.emptySpot(0.5, 0.55); },
          done: function() { return B.ofType('maze_moveForward').length >= 2; }
        },
        {
          say: 'Now snap it under the first “move forward”, so the two blocks click together.',
          action: 'drag',
          target: function() { var b = looseBlock(); return b ? B.blockRect(b.id) : null; },
          drop: function() {
            var prog = B.program();
            var stack = prog[mainIndex(prog)] || [];
            var last = stack[stack.length - 1];
            return last ? B.dropUnder(last.id) : null;
          },
          done: function() {
            return B.program().some(function(stack) { return moveCount(stack) >= 2; });
          }
        }
      ],
      run: {target: '#mwRunBtn', say: 'Awesome! Now press Run to watch Thinka Bot go!'},
      next: {target: '[data-mw-level="2"]', say: '🎉 You did it! Thinka Bot got the star and the flag. Tap Level 2 when you are ready.'},
      signature: function() { return JSON.stringify(B.program()); }
    });
    B.watch(coach, '#mwBlocklySlot');
    return coach;
  }

  root.ThinkaMazePhaser = {
    TILE: TILE,
    WORLDS: WORLDS,
    CLASSIC_WORLDS_LEVELS: CLASSIC_WORLDS_LEVELS,
    BONUS_LEVELS: BONUS_LEVELS,
    ALL_LEVELS: ALL_LEVELS,
    solveMaze: solveMaze,
    loadPublishedMazes: loadPublishedMazes,
    publishMazeToPlaySwap: publishMazeToPlaySwap,
    attach: attach,
    current: null
  };
  root['ThinkaMazePhaser'] = root.ThinkaMazePhaser;
})(typeof window !== 'undefined' ? window : this);
