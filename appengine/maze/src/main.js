/**
 * @license
 * Copyright 2012 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @fileoverview JavaScript for Maze game.
 * @author fraser@google.com (Neil Fraser)
 */
'use strict';

goog.provide('Maze');

goog.require('Blockly');
goog.require('Blockly.browserEvents');
goog.require('Blockly.FieldDropdown');
goog.require('Blockly.JavaScript');
goog.require('Blockly.Trashcan');
goog.require('Blockly.utils.dom');
goog.require('Blockly.utils.math');
goog.require('Blockly.utils.string');
goog.require('Blockly.VerticalFlyout');
goog.require('Blockly.Xml');
goog.require('BlocklyCode');
goog.require('BlocklyDialogs');
goog.require('BlocklyGames');
goog.require('BlocklyInterface');
goog.require('Maze.Blocks');
goog.require('Maze.Explain');
goog.require('Maze.html');
goog.require('Maze.Levels');
goog.require('Maze.Select');


BlocklyGames.storageName = 'maze';

// Crash type constants.
const CRASH_STOP = 1;
const CRASH_SPIN = 2;
const CRASH_FALL = 3;

const SKINS = [
  // sprite: 4x sheet of 21 avatar frames (logical 49x52, shown at 1029x52).
  // tiles: 4x sheet of 20 map tiles (logical 50x50, shown at 250x200).
  // theme: CSS backdrop class. Garden on early stages, space later.
  // look: Colour of sonar-like look icon.
  // winSound: List of sounds (in various formats) to play when the player wins.
  // crashSound: List of sounds (in various formats) for player crashes.
  // crashType: Behaviour when player crashes (stop, spin, or fall).
  {
    sprite: 'maze/pegman.png',
    tiles: 'maze/tiles_pegman.png',
    'theme': 'garden',
    look: '#0A1628',
    winSound: ['maze/win.mp3', 'maze/win.ogg'],
    crashSound: ['maze/fail_pegman.mp3', 'maze/fail_pegman.ogg'],
    crashType: CRASH_STOP,
  },
  {
    sprite: 'maze/pegman.png',
    tiles: 'maze/tiles_astro.png',
    'theme': 'space',
    look: '#FACC15',
    winSound: ['maze/win.mp3', 'maze/win.ogg'],
    crashSound: ['maze/fail_astro.mp3', 'maze/fail_astro.ogg'],
    crashType: CRASH_SPIN,
  },
  {
    sprite: 'maze/pegman.png',
    tiles: 'maze/tiles_panda.png',
    'theme': 'orchard',
    look: '#0A1628',
    winSound: ['maze/win.mp3', 'maze/win.ogg'],
    crashSound: ['maze/fail_panda.mp3', 'maze/fail_panda.ogg'],
    crashType: CRASH_FALL,
  },
];
/**
 * Use the URL skin when the selector set one. Otherwise pick Garden for
 * stages 1-4 and Space station for later stages.
 * @returns {number} Skin index.
 */
function defaultSkinId_() {
  if (BlocklyGames.getStringParamFromUrl('skin', '') !== '') {
    return BlocklyGames.getIntegerParamFromUrl('skin', 0, SKINS.length - 1);
  }
  const stage = BlocklyGames.getIntegerParamFromUrl('stage', 1, 9);
  return stage >= 5 ? 1 : 0;
}
const SKIN_ID = defaultSkinId_();
const SKIN = SKINS[SKIN_ID];

const SquareType = Maze.Levels.SquareType;
const DirectionType = Maze.Levels.DirectionType;

/**
 * Lowest and highest stage in the curriculum.
 */
const MIN_STAGE = 1;
const MAX_STAGE = 9;

/**
 * The stage, unit and level records this page is playing.  Populated by
 * configureLevel_ before anything else runs, since the map's dimensions and
 * the block limit all come from the level record.
 */
let stage_;
let unit_;
let level_;

/**
 * The maze map: a 2D array of SquareType.
 * @type {!Array<!Array<number>>}
 */
let map;

/**
 * Measure maze dimensions and set sizes.
 * ROWS: Number of tiles down.
 * COLS: Number of tiles across.
 * SQUARE_SIZE: Pixel height and width of each maze square (i.e. tile).
 */
let ROWS;
let COLS;
const SQUARE_SIZE = 50;
const PEGMAN_HEIGHT = 52;
const PEGMAN_WIDTH = 49;

let MAZE_WIDTH;
let MAZE_HEIGHT;

/**
 * Outcomes of running the user program.
 */
const ResultType = {
  UNSET: 0,
  SUCCESS: 1,
  FAILURE: -1,
  TIMEOUT: 2,
  ERROR: -2,
};

/**
 * Result of last execution.
 */
let result = ResultType.UNSET;

/**
 * Starting direction.
 */
let startDirection = DirectionType.EAST;

/**
 * PIDs of animation tasks currently executing.
 * @type !Array<number>
 */
const pidList = [];

// Map each possible shape to a sprite.
// Input: Centre, North, x+1 (East), South, x-1 (West).  The original
// comments said West/East; the values have always been east then west.
// Output: [x, y] coordinates of each tile's sprite in tiles.png.
const tile_SHAPES = {
  '10010': [4, 0],  // Dead ends
  '10001': [3, 3],
  '11000': [0, 1],
  '10100': [0, 2],
  '11010': [4, 1],  // Vertical
  '10101': [3, 2],  // Horizontal
  '10110': [0, 0],  // Elbows
  '10011': [2, 0],
  '11001': [4, 2],
  '11100': [2, 3],
  '11110': [1, 1],  // Junctions
  '10111': [1, 0],
  '11011': [2, 1],
  '11101': [1, 2],
  '11111': [2, 2],  // Cross
  'null0': [4, 3],  // Empty
  'null1': [3, 0],
  'null2': [3, 1],
  'null3': [0, 3],
  'null4': [1, 3],
};

/**
 * Milliseconds between each animation frame.
 */
let stepSpeed;

let start_;
let finish_;
let pegmanX;
let pegmanY;
let pegmanD;

/**
 * True once a finished lesson level has started navigating away.
 * @type {boolean}
 */
let lessonLeaving_ = false;

/**
 * Every collectible square on the map, as "x,y" keys.
 * @type !Array<string>
 */
const collectibles = [];

/**
 * Collectibles gathered during the current run, as "x,y" keys.
 * @type !Set<string>
 */
const collected = new Set();

/**
 * Log of Pegman's moves.  Recorded during execution, played back for animation.
 * @type !Array<!Array<?>>
 */
const log = [];

/**
 * Resolve the stage, unit and level from the URL, then derive everything that
 * depends on them: the storage name (which drives progress and locks), the
 * number of levels in this unit, and the map's dimensions.
 * @returns {boolean} True if a playable level was found.
 * @private
 */
function configureLevel_() {
  stage_ = BlocklyGames.getIntegerParamFromUrl('stage', MIN_STAGE, MAX_STAGE);
  const unitId = BlocklyGames.getStringParamFromUrl('unit', '');
  unit_ = Maze.Levels.getUnit(stage_, unitId);
  if (!unit_ || !unit_.levels.length) {
    // The URL named a unit that does not exist, or one with no content yet.
    // Fall back to the first unit of the stage that has levels.
    unit_ = Maze.Levels.firstPlayableUnit(stage_);
  }
  if (!unit_) {
    return false;
  }

  // Progress for level 3 of stage 2's repeat unit lands in
  // `maze_g2_repeat3`, so the shared progress, sequential-lock and teacher
  // unlock helpers all work per unit without knowing about stages.
  BlocklyGames.storageName = Maze.Levels.storageName(stage_, unit_.id);
  BlocklyGames.setMaxLevel(unit_.levels.length);

  level_ = Maze.Levels.resolve(stage_, unit_.id, BlocklyGames.LEVEL);
  map = level_.map;
  ROWS = map.length;
  COLS = map[0].length;
  MAZE_WIDTH = SQUARE_SIZE * COLS;
  MAZE_HEIGHT = SQUARE_SIZE * ROWS;
  startDirection = level_.startDirection === undefined ?
      DirectionType.EAST : level_.startDirection;

  collectibles.length = 0;
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (map[y][x] === SquareType.START) {
        start_ = {x, y};
      } else if (map[y][x] === SquareType.FINISH) {
        finish_ = {x, y};
      } else if (map[y][x] === SquareType.COLLECTIBLE) {
        collectibles.push(x + ',' + y);
      }
    }
  }
  return true;
}

/**
 * Board size in CSS pixels. Larger than the old 400px square, capped so
 * Blockly still has room on a 1366x768 classroom laptop.
 * @returns {number} Display size.
 * @private
 */
function mazeBoardPx_() {
  const byHeight = window.innerHeight - 168;
  const byWidth = window.innerWidth - 400;
  return Math.max(340, Math.min(520, byHeight, byWidth));
}

/**
 * Scale the maze SVG and the run-button row to the current board size.
 * @returns {number} Display size.
 * @private
 */
function layoutMazeBoard_() {
  const size = mazeBoardPx_();
  const svg = BlocklyGames.getElementById('svgMaze');
  const vis = BlocklyGames.getElementById('visualization');
  if (svg) {
    svg.setAttribute('width', size + 'px');
    svg.setAttribute('height', size + 'px');
  }
  if (vis) {
    vis.style.width = size + 'px';
  }
  const table = vis && vis.nextElementSibling;
  if (table && table.tagName === 'TABLE') {
    table.setAttribute('width', String(size));
  }
  const bubble = BlocklyGames.getElementById('capacityBubble');
  if (bubble) {
    bubble.style.top = (size - 25) + 'px';
    bubble.style.width = Math.max(200, size - 20) + 'px';
  }
  return size;
}

/**
 * Create and layout all the nodes for the path, scenery, Pegman, and goal.
 */
function drawMap() {
  const svg = BlocklyGames.getElementById('svgMaze');
  const scale = Math.max(ROWS, COLS) * SQUARE_SIZE;
  svg.setAttribute('viewBox', '0 0 ' + scale + ' ' + scale);

  drawBackdrop_(svg);

  // Draw the tiles making up the maze map.

  // Return a value of '0' if the specified square is wall or out of bounds,
  // '1' otherwise (empty, start, finish, collectible).
  const normalize = function(x, y) {
    if (x < 0 || x >= COLS || y < 0 || y >= ROWS) {
      return '0';
    }
    return (map[y][x] === SquareType.WALL) ? '0' : '1';
  };

  // Compute and draw the tile for each square.
  let tileId = 0;
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      // Compute the tile shape.
      let tileShape = normalize(x, y) +
          normalize(x, y - 1) +  // North.
          normalize(x + 1, y) +  // East.
          normalize(x, y + 1) +  // South.
          normalize(x - 1, y);   // West.

      // Draw the tile.
      if (!tile_SHAPES[tileShape]) {
        // Empty square.  Use null0 for large areas, with null1-4 for borders.
        // Add some randomness to avoid large empty spaces.
        if (tileShape === '00000' && Math.random() > 0.3) {
          tileShape = 'null0';
        } else {
          tileShape = 'null' + Math.floor(1 + Math.random() * 4);
        }
      }
      const left = tile_SHAPES[tileShape][0];
      const top = tile_SHAPES[tileShape][1];
      // Tile's clipPath element.
      const tileClip = Blockly.utils.dom.createSvgElement('clipPath', {
          'id': 'tileClipPath' + tileId
        }, svg);
      Blockly.utils.dom.createSvgElement('rect', {
          'height': SQUARE_SIZE,
          'width': SQUARE_SIZE,
          'x': x * SQUARE_SIZE,
          'y': y * SQUARE_SIZE,
        }, tileClip);
      // Tile sprite.
      const tile = Blockly.utils.dom.createSvgElement('image', {
          'height': SQUARE_SIZE * 4,
          'width': SQUARE_SIZE * 5,
          'clip-path': 'url(#tileClipPath' + tileId + ')',
          'x': (x - left) * SQUARE_SIZE,
          'y': (y - top) * SQUARE_SIZE,
        }, svg);
      tile.setAttributeNS(Blockly.utils.dom.XLINK_NS, 'xlink:href',
          SKIN.tiles);
      tileId++;
    }
  }

  drawPathTrack_(svg);
  drawStart_(svg);
  drawCollectibles_(svg);
  drawGoal_(svg);

  // Pegman's clipPath element, whose (x, y) is reset by displayPegman
  const pegmanClip = Blockly.utils.dom.createSvgElement('clipPath', {
      'id': 'pegmanClipPath'
    }, svg);
  Blockly.utils.dom.createSvgElement('rect', {
      'id': 'clipRect',
      'height': PEGMAN_HEIGHT,
      'width': PEGMAN_WIDTH,
    }, pegmanClip);

  // Add Pegman.
  const pegmanIcon = Blockly.utils.dom.createSvgElement('image', {
      'id': 'pegman',
      'height': PEGMAN_HEIGHT,
      'width': PEGMAN_WIDTH * 21,  // 49 * 21 = 1029
      'clip-path': 'url(#pegmanClipPath)',
    }, svg);
  pegmanIcon.setAttributeNS(Blockly.utils.dom.XLINK_NS, 'xlink:href',
      SKIN.sprite);
}

/**
 * Paint a warm sky-to-ground gradient behind the transparent tiles.
 * @param {!Element} svg The maze's SVG element.
 * @private
 */
function drawBackdrop_(svg) {
  const themes = {
    'garden': ['#7DD3FC', '#FDE68A', '#86EFAC'],
    'space': ['#0A1628', '#1E3A8A', '#1D4ED8'],
    'orchard': ['#FDBA74', '#FDE68A', '#BBF7D0'],
  };
  const stops = themes[SKIN['theme']] || themes['garden'];
  let defs = BlocklyGames.getElementById('mazeArtDefs');
  if (!defs) {
    defs = Blockly.utils.dom.createSvgElement('defs', {
        'id': 'mazeArtDefs'
      }, svg);
  }
  const grad = Blockly.utils.dom.createSvgElement('linearGradient', {
      'id': 'mazeSkyGrad',
      'x1': '0%',
      'y1': '0%',
      'x2': '0%',
      'y2': '100%',
    }, defs);
  Blockly.utils.dom.createSvgElement('stop', {
      'offset': '0%',
      'stop-color': stops[0],
    }, grad);
  Blockly.utils.dom.createSvgElement('stop', {
      'offset': '42%',
      'stop-color': stops[1],
    }, grad);
  Blockly.utils.dom.createSvgElement('stop', {
      'offset': '100%',
      'stop-color': stops[2],
    }, grad);
  Blockly.utils.dom.createSvgElement('rect', {
      'height': MAZE_HEIGHT,
      'width': MAZE_WIDTH,
      'fill': 'url(#mazeSkyGrad)',
    }, svg);
  svg.setAttribute('class', 'maze-theme-' + SKIN['theme']);
}

/**
 * True when a square is open path, start, finish, or a gem.
 * @param {number} x Horizontal grid position.
 * @param {number} y Vertical grid position.
 * @returns {boolean} True if the robot can stand there.
 * @private
 */
function mazeOpen_(x, y) {
  if (x < 0 || x >= COLS || y < 0 || y >= ROWS) {
    return false;
  }
  return map[y][x] !== SquareType.WALL;
}

/**
 * Draw the whole open route as a road with stepping stones so kids can
 * see the path before they press Run.
 * @param {!Element} svg The maze's SVG element.
 * @private
 */
function drawPathTrack_(svg) {
  const theme = SKIN['theme'] || 'garden';
  const road = theme === 'space' ? '#93C5FD' : '#FDE68A';
  const edge = theme === 'space' ? '#1D4ED8' : '#FF5A1F';
  const stone = theme === 'space' ? '#FACC15' : '#FFF7ED';
  const group = Blockly.utils.dom.createSvgElement('g', {
      'id': 'mazePathTrack',
      'class': 'maze-path-track',
    }, svg);
  const half = SQUARE_SIZE * 0.28;
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!mazeOpen_(x, y)) {
        continue;
      }
      const cx = (x + 0.5) * SQUARE_SIZE;
      const cy = (y + 0.5) * SQUARE_SIZE;
      if (mazeOpen_(x + 1, y)) {
        Blockly.utils.dom.createSvgElement('line', {
            'x1': cx,
            'y1': cy,
            'x2': cx + SQUARE_SIZE,
            'y2': cy,
            'stroke': edge,
            'stroke-width': half * 2 + 6,
            'stroke-linecap': 'round',
          }, group);
        Blockly.utils.dom.createSvgElement('line', {
            'x1': cx,
            'y1': cy,
            'x2': cx + SQUARE_SIZE,
            'y2': cy,
            'stroke': road,
            'stroke-width': half * 2,
            'stroke-linecap': 'round',
          }, group);
      }
      if (mazeOpen_(x, y + 1)) {
        Blockly.utils.dom.createSvgElement('line', {
            'x1': cx,
            'y1': cy,
            'x2': cx,
            'y2': cy + SQUARE_SIZE,
            'stroke': edge,
            'stroke-width': half * 2 + 6,
            'stroke-linecap': 'round',
          }, group);
        Blockly.utils.dom.createSvgElement('line', {
            'x1': cx,
            'y1': cy,
            'x2': cx,
            'y2': cy + SQUARE_SIZE,
            'stroke': road,
            'stroke-width': half * 2,
            'stroke-linecap': 'round',
          }, group);
      }
    }
  }
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!mazeOpen_(x, y)) {
        continue;
      }
      Blockly.utils.dom.createSvgElement('circle', {
          'cx': (x + 0.5) * SQUARE_SIZE,
          'cy': (y + 0.5) * SQUARE_SIZE,
          'r': 9,
          'fill': stone,
          'stroke': edge,
          'stroke-width': 2.5,
        }, group);
    }
  }
}

/**
 * Mark the start square so the first step is obvious.
 * @param {!Element} svg The maze's SVG element.
 * @private
 */
function drawStart_(svg) {
  if (!start_) {
    return;
  }
  const cx = (start_.x + 0.5) * SQUARE_SIZE;
  const cy = (start_.y + 0.5) * SQUARE_SIZE;
  const group = Blockly.utils.dom.createSvgElement('g', {
      'id': 'mazeStart',
      'class': 'maze-start',
    }, svg);
  Blockly.utils.dom.createSvgElement('circle', {
      'cx': cx,
      'cy': cy,
      'r': 20,
      'fill': '#FF5A1F',
      'stroke': '#FFF7ED',
      'stroke-width': 3,
      'opacity': 0.92,
    }, group);
  const label = Blockly.utils.dom.createSvgElement('text', {
      'x': cx,
      'y': cy - 28,
      'text-anchor': 'middle',
      'class': 'maze-start-label',
    }, group);
  label.textContent = 'START';
}

/**
 * Big glowing portal and flag so the goal is obvious at a glance.
 * @param {!Element} svg The maze's SVG element.
 * @private
 */
function drawGoal_(svg) {
  const goal = Blockly.utils.dom.createSvgElement('g', {
      'id': 'finish',
      'class': 'maze-goal',
    }, svg);
  Blockly.utils.dom.createSvgElement('circle', {
      'class': 'maze-goal-glow',
      'r': 22,
      'fill': '#FACC15',
      'opacity': 0.35,
    }, goal);
  Blockly.utils.dom.createSvgElement('circle', {
      'class': 'maze-goal-ring',
      'r': 16,
      'fill': '#FF5A1F',
      'stroke': '#FFF7ED',
      'stroke-width': 3,
    }, goal);
  Blockly.utils.dom.createSvgElement('circle', {
      'r': 8,
      'fill': '#FACC15',
    }, goal);
  Blockly.utils.dom.createSvgElement('rect', {
      'x': 14,
      'y': -28,
      'width': 3.5,
      'height': 30,
      'rx': 1.5,
      'fill': '#0A1628',
    }, goal);
  Blockly.utils.dom.createSvgElement('polygon', {
      'class': 'maze-goal-flag',
      'points': '17.5,-27 36,-20 17.5,-13',
      'fill': '#FF5A1F',
    }, goal);
}

/**
 * Draw a gem on every collectible square.  Drawn as SVG rather than an image
 * so the maze needs no extra artwork.
 * @param {!Element} svg The maze's SVG element.
 * @private
 */
function drawCollectibles_(svg) {
  let defs = BlocklyGames.getElementById('mazeArtDefs');
  if (!defs) {
    defs = Blockly.utils.dom.createSvgElement('defs', {
        'id': 'mazeArtDefs'
      }, svg);
  }
  const grad = Blockly.utils.dom.createSvgElement('linearGradient', {
      'id': 'mazeGemGrad',
      'x1': '0%',
      'y1': '0%',
      'x2': '0%',
      'y2': '100%',
    }, defs);
  Blockly.utils.dom.createSvgElement('stop', {
      'offset': '0%',
      'stop-color': '#ffe66a',
    }, grad);
  Blockly.utils.dom.createSvgElement('stop', {
      'offset': '45%',
      'stop-color': '#ffb400',
    }, grad);
  Blockly.utils.dom.createSvgElement('stop', {
      'offset': '100%',
      'stop-color': '#e07000',
    }, grad);

  const radius = SQUARE_SIZE / 5;
  for (const key of collectibles) {
    const [x, y] = key.split(',').map(Number);
    const cx = (x + 0.5) * SQUARE_SIZE;
    const cy = (y + 0.5) * SQUARE_SIZE;
    Blockly.utils.dom.createSvgElement('polygon', {
        'id': collectibleId_(x, y),
        'class': 'mazeCollectible',
        'points': [
          `${cx},${cy - radius}`,
          `${cx + radius},${cy}`,
          `${cx},${cy + radius}`,
          `${cx - radius},${cy}`,
        ].join(' '),
      }, svg);
  }
}

/**
 * DOM id of a collectible's gem.
 * @param {number} x Horizontal grid position.
 * @param {number} y Vertical grid position.
 * @returns {string} Element id.
 * @private
 */
function collectibleId_(x, y) {
  return `collectible_${x}_${y}`;
}

/**
 * Attach the delayed callouts this level uses.  Wait a few seconds so the
 * student can look at the maze before a bubble appears.
 * @private
 */
function startHints_() {
  if (level_.hints && level_.hints.length) {
    setTimeout(function() {
      BlocklyInterface.workspace.addChangeListener(levelHelp);
      levelHelp();
    }, 5000);
  }
}

/**
 * Initialize Blockly and the maze.  Called on page load.
 */
function init() {
  if (Maze.Select.isRequested()) {
    Maze.Select.init();
    return;
  }
  if (!configureLevel_()) {
    // This stage has no content yet.  Send the student back to the picker.
    location = Maze.Select.url();
    return;
  }

  Maze.Blocks.init();

  // Keep the stage, unit and skin when moving between levels. A lesson
  // visit also keeps the week and age band so the next maze stays in the lesson.
  const lesson = lessonQuery_();
  BlocklyInterface.nextLevelParam =
      `stage=${stage_}&unit=${encodeURIComponent(unit_.id)}&skin=${SKIN_ID}` +
      lessonSuffix_(lesson);
  BlocklyInterface.nextLevel = nextLevel;

  // Render the HTML.
  document.body.innerHTML = Maze.html.start(
      {lang: BlocklyGames.LANG,
       level: BlocklyGames.LEVEL,
       maxLevel: BlocklyGames.MAX_LEVEL,
       skin: SKIN_ID,
       stage: stage_,
       stageName: Maze.Levels.getStage(stage_).name,
       unitId: unit_.id,
       unitName: unit_.name,
       hasExplainer: Maze.Explain.has(unit_),
       lessonBack: !!lesson,
       toolbox: level_.toolbox,
       html: BlocklyGames.IS_HTML});

  BlocklyInterface.init(BlocklyGames.getMsg('Games.maze', false));
  decorateLevelLinks_();
  noteMazeOpen_(lesson);

  // Setup the Pegman menu.
  const pegmanImg = document.querySelector('#pegmanButton>img');
  pegmanImg.style.backgroundImage = 'url(' + SKIN.sprite + ')';
  const pegmanMenu = BlocklyGames.getElementById('pegmanMenu');
  const handlerFactory = function(n) {
    return function() {
      changePegman(n);
    };
  };
  for (let i = 0; i < SKINS.length; i++) {
    if (i === SKIN_ID) {
      continue;
    }
    const div = document.createElement('div');
    const img = document.createElement('img');
    img.src = 'common/1x1.gif';
    img.style.backgroundImage = 'url(' + SKINS[i].sprite + ')';
    div.appendChild(img);
    pegmanMenu.appendChild(div);
    Blockly.browserEvents.bind(div, 'mousedown', null, handlerFactory(i));
  }
  Blockly.browserEvents.bind(window, 'resize', null, hidePegmanMenu);
  const pegmanButton = BlocklyGames.getElementById('pegmanButton');
  Blockly.browserEvents.bind(pegmanButton, 'mousedown', null, showPegmanMenu);
  const pegmanButtonArrow = BlocklyGames.getElementById('pegmanButtonArrow');
  const arrow = document.createTextNode(Blockly.FieldDropdown.ARROW_CHAR);
  pegmanButtonArrow.appendChild(arrow);

  const rtl = BlocklyGames.IS_RTL;
  const blocklyDiv = BlocklyGames.getElementById('blockly');
  const visualization = BlocklyGames.getElementById('visualization');
  const onresize = function(_e) {
    const size = layoutMazeBoard_();
    const top = visualization.offsetTop;
    blocklyDiv.style.top = Math.max(10, top - window.pageYOffset) + 'px';
    blocklyDiv.style.left = rtl ? '10px' : (size + 20) + 'px';
    blocklyDiv.style.width = Math.max(280, window.innerWidth - size - 40) + 'px';
  };
  window.addEventListener('scroll', function() {
    onresize(null);
    Blockly.svgResize(BlocklyInterface.workspace);
  });
  window.addEventListener('resize', onresize);
  onresize(null);

  // Scale the workspace by stage, so stage 1 = 1.33 and stage 9 = 1.0.
  const scale =
      1 + (1 - (stage_ - MIN_STAGE) / (MAX_STAGE - MIN_STAGE)) / 3;
  BlocklyInterface.injectBlockly(
      {'maxBlocks': maxBlocks_(),
       'rtl': rtl,
       'trashcan': true,
       'zoom': {'startScale': scale}});
  BlocklyInterface.workspace.getAudioManager().load(SKIN.winSound, 'win');
  BlocklyInterface.workspace.getAudioManager().load(SKIN.crashSound, 'fail');
  // Levels from stage 6 on let students name their own functions and
  // variables, so every name the maze API occupies has to be reserved.
  Blockly.JavaScript.addReservedWords('moveForward,moveBackward,' +
      'turnRight,turnLeft,isPathForward,isPathRight,isPathBackward,' +
      'isPathLeft,notDone');

  drawMap();
  layoutMazeBoard_();

  const defaultXml = level_.startXml ||
      '<xml>' +
        '<block movable="' + !level_.lockFirstBlock + '" ' +
        'type="maze_moveForward" x="70" y="70"></block>' +
      '</xml>';
  BlocklyInterface.loadBlocks(defaultXml, false);

  reset(true);
  BlocklyInterface.workspace.addChangeListener(updateCapacity);

  document.body.addEventListener('mousemove', updatePegSpin_, true);

  BlocklyGames.bindClick('runButton', runButtonClick);
  BlocklyGames.bindClick('resetButton', resetButtonClick);

  if (level_.lockFirstBlock) {
    // Make connecting blocks easier for beginners.
    Blockly.SNAP_RADIUS *= 2;
    Blockly.CONNECTING_SNAP_RADIUS = Blockly.SNAP_RADIUS;
  }

  const again = BlocklyGames.getElementById('explainAgain');
  if (again) {
    BlocklyGames.bindClick(again, function(e) {
      e.preventDefault();
      Maze.Explain.show(stage_, unit_, again);
    });
  }

  if (lesson) {
    // The lesson explainer just played. Open the maze itself.
    startHints_();
  } else if (Maze.Explain.has(unit_)) {
    // A topic explainer replaces any one-off intro dialog so two modals
    // do not stack.  Hints wait until the book has been closed (or skipped).
    if (!Maze.Explain.maybeAutoShow(stage_, unit_, startHints_)) {
      startHints_();
    }
  } else if (level_.introDialogId) {
    if (!BlocklyGames.loadFromLocalStorage(BlocklyGames.storageName,
                                           BlocklyGames.LEVEL)) {
      // Some levels explain their strategy up front.
      // Skip the dialog if the user has already won.
      const content = BlocklyGames.getElementById(level_.introDialogId);
      const style = {
        'width': '30%',
        'left': '35%',
        'top': '12em',
      };
      BlocklyDialogs.showDialog(content, null, false, true, style,
          BlocklyDialogs.stopDialogKeyDown);
      BlocklyDialogs.startDialogKeyDown();
      setTimeout(BlocklyDialogs.abortOffer, 5 * 60 * 1000);
    }
  } else {
    startHints_();
  }

  // Add the spinning Pegman icon to the done dialog.
  // <img id="pegSpin" src="common/1x1.gif">
  const buttonDiv = BlocklyGames.getElementById('dialogDoneButtons');
  const pegSpin = document.createElement('img');
  pegSpin.id = 'pegSpin';
  pegSpin.src = 'common/1x1.gif';
  pegSpin.style.backgroundImage = 'url(' + SKIN.sprite + ')';
  buttonDiv.parentNode.insertBefore(pegSpin, buttonDiv);

  // Lazy-load the JavaScript interpreter.
  BlocklyCode.importInterpreter();
  // Lazy-load the syntax-highlighting.
  BlocklyCode.importPrettify();
}

/**
 * Block limit for this level.
 * @returns {number} Maximum blocks, or Infinity if unlimited.
 * @private
 */
function maxBlocks_() {
  return level_.maxBlocks === undefined ? Infinity : level_.maxBlocks;
}

/**
 * Mark up the level dots in the header with the stars earned on each level.
 * @private
 */
function decorateLevelLinks_() {
  for (let i = 1; i <= BlocklyGames.MAX_LEVEL; i++) {
    const link = BlocklyGames.getElementById('level' + i);
    const stars = BlocklyGames.loadStars(BlocklyGames.storageName, i);
    if (link && stars) {
      link.classList.add('level_stars' + stars);
      link.title = starsMsg_(stars);
    }
  }
}

/**
 * Human-readable summary of a star score.
 * @param {number} stars Stars from 1 to 3.
 * @returns {string} Message text.
 * @private
 */
function starsMsg_(stars) {
  const name = stars === 1 ? 'Maze.stars1' :
      (stars === 2 ? 'Maze.stars2' : 'Maze.stars3');
  return BlocklyGames.getMsg(name, false);
}

/**
 * Lesson hand-off from the explainer. Absent when this maze was opened
 * from the game list. Week, band and how many levels complete the set
 * travel in the URL so a later week can reuse the same path.
 * @returns {?{week: number, band: string, levels: number}} Lesson context.
 * @private
 */
function lessonQuery_() {
  const week = BlocklyGames.getIntegerParamFromUrl('lesson', 0, 52);
  if (!week) {
    return null;
  }
  let band = BlocklyGames.getStringParamFromUrl('band', 'foundation');
  if (band !== 'intermediate' && band !== 'senior') {
    band = 'foundation';
  }
  const levels = BlocklyGames.getIntegerParamFromUrl('lessonLevels', 1, 30);
  return {week: week, band: band, levels: levels};
}

/**
 * Query tail that keeps a lesson maze inside the lesson.
 * @param {?Object} lesson Lesson context.
 * @returns {string} Starts with '&', or ''.
 * @private
 */
function lessonSuffix_(lesson) {
  if (!lesson) {
    return '';
  }
  return '&lesson=' + lesson.week + '&band=' + encodeURIComponent(lesson.band) +
      '&lessonLevels=' + lesson.levels;
}

/**
 * The required levels for this band are done, so class progress matches
 * the flag the lessons page and the hub already record.
 * @param {?Object} lesson Lesson context.
 * @private
 */
function noteLessonExercise_(lesson) {
  if (!lesson || BlocklyGames.LEVEL < lesson.levels) {
    return;
  }
  const key = 'thinkaLesson_w' + lesson.week + '_exercise';
  try {
    if (window.localStorage[key] === '1') {
      return;
    }
    window.localStorage[key] = '1';
  } catch (e) {
    // Private mode. The maze level keys still count on the class server.
  }
}

/** Attempts and start time for the lesson exercise metric. */
let mazeAttempts_ = 0;
let mazeStartedAt_ = 0;
let mazeLastStars_ = 0;

/**
 * Live class heartbeat for a Maze visit that belongs to a lesson.
 * @param {?Object} lesson Lesson context.
 * @private
 */
function noteMazeOpen_(lesson) {
  mazeAttempts_ = 0;
  mazeStartedAt_ = Date.now();
  mazeLastStars_ = 0;
  if (!window['ThinkaMetrics']) {
    return;
  }
  window['ThinkaMetrics']['exerciseOpen']({
    'week': lesson ? lesson.week : 1,
    'scene': 'Maze ' + BlocklyGames.LEVEL,
    'sceneIndex': BlocklyGames.LEVEL,
    'sceneTotal': lesson ? lesson.levels : BlocklyGames.MAX_LEVEL
  });
}

/**
 * Record a Maze run for the class dashboard.
 * @param {boolean} ok True when Pegman reached the finish.
 * @param {number} stars Stars from 1 to 3, or 0 on a miss.
 * @private
 */
function noteMazeRun_(ok, stars) {
  const lesson = lessonQuery_();
  mazeAttempts_++;
  mazeLastStars_ = stars || mazeLastStars_;
  if (!window['ThinkaMetrics']) {
    return;
  }
  const timeSec = mazeStartedAt_ ?
      Math.max(0, Math.round((Date.now() - mazeStartedAt_) / 1000)) : 0;
  if (!ok) {
    window['ThinkaMetrics']['exerciseWrong']({
      'week': lesson ? lesson.week : 1,
      'scene': 'Maze ' + BlocklyGames.LEVEL,
      'sceneIndex': BlocklyGames.LEVEL,
      'sceneTotal': lesson ? lesson.levels : BlocklyGames.MAX_LEVEL
    });
    return;
  }
  const finished = !!(lesson && BlocklyGames.LEVEL >= lesson.levels);
  window['ThinkaMetrics']['exerciseDone']({
    'week': lesson ? lesson.week : 1,
    'attempts': mazeAttempts_,
    'timeSec': timeSec,
    'stars': stars || 1,
    'game': 'maze',
    'level': 'Maze ' + BlocklyGames.LEVEL,
    'scene': 'Maze ' + BlocklyGames.LEVEL,
    'sceneIndex': BlocklyGames.LEVEL,
    'sceneTotal': lesson ? lesson.levels : BlocklyGames.MAX_LEVEL,
    'finishedLesson': finished,
    'accuracy': 100
  });
}

/**
 * Leave a finished lesson level. Same-unit levels, including early-finisher
 * mazes, follow on their own. The end of the unit returns to Lessons.
 * @private
 */
function leaveLessonLevel_() {
  if (lessonLeaving_) {
    return;
  }
  lessonLeaving_ = true;
  nextLevel();
}

/**
 * Go to the next level or topic.  Overrides BlocklyInterface.nextLevel so
 * that finishing the last level of a topic rolls into the next topic rather
 * than dropping the student back on the index page, and so that finishing a
 * whole stage hands them back to that stage's topic list.
 *
 * A lesson visit stays inside the unit and records the lesson set as soon
 * as the band's levels are done, then keeps going into early-finisher levels.
 */
function nextLevel() {
  const lesson = lessonQuery_();
  if (lesson) {
    noteLessonExercise_(lesson);
    if (unit_ && BlocklyGames.LEVEL < unit_.levels.length) {
      location = location.protocol + '//' + location.host + location.pathname +
          '?lang=' + encodeURIComponent(BlocklyGames.LANG) +
          '&stage=' + stage_ +
          '&unit=' + encodeURIComponent(unit_.id) +
          '&level=' + (BlocklyGames.LEVEL + 1) +
          '&skin=' + SKIN_ID +
          lessonSuffix_(lesson);
      return;
    }
    location = 'lessons.html?lang=' + encodeURIComponent(BlocklyGames.LANG);
    return;
  }
  const next = Maze.Levels.next(stage_, unit_.id, BlocklyGames.LEVEL);
  if (!next) {
    location = Maze.Select.stageUrl(stage_);
    return;
  }
  location = location.protocol + '//' + location.host + location.pathname +
      `?lang=${BlocklyGames.LANG}&stage=${next.stage}` +
      `&unit=${encodeURIComponent(next.unitId)}&level=${next.level}` +
      `&skin=${SKIN_ID}`;
}

/**
 * When the workspace changes, update the help as needed.
 * @param {Blockly.Events.Abstract=} opt_event Custom data for event.
 */
function levelHelp(opt_event) {
  if (!level_.hints || !level_.hints.length) {
    return;
  }
  if (opt_event && opt_event.isUiEvent) {
    // Just a change to highlighting or somesuch.
    return;
  } else if (BlocklyInterface.workspace.isDragging()) {
    // Don't change helps during drags.
    return;
  } else if (result === ResultType.SUCCESS ||
             BlocklyGames.loadFromLocalStorage(BlocklyGames.storageName,
                                               BlocklyGames.LEVEL)) {
    // The user has already won.  They are just playing around.
    return;
  }
  const rtl = BlocklyGames.IS_RTL;
  const userBlocks = Blockly.Xml.domToText(
      Blockly.Xml.workspaceToDom(BlocklyInterface.workspace));
  const toolbar =
      BlocklyInterface.workspace.getFlyout().getWorkspace().getTopBlocks(true);

  let hint = null;
  for (const candidate of level_.hints) {
    if (hintApplies_(candidate, userBlocks)) {
      hint = candidate;
      break;
    }
  }
  if (!hint) {
    BlocklyDialogs.hideDialog(false);
    return;
  }

  prepareHint_(hint);
  const content = BlocklyGames.getElementById(hint.dialogId);
  const style = {};
  if (hint.style.width) {
    style['width'] = hint.style.width;
  }
  if (hint.style.top) {
    style['top'] = hint.style.top;
  }
  if (hint.style.side) {
    style[rtl ? 'right' : 'left'] = hint.style.side;
  }
  if (hint.style.farSide) {
    style[rtl ? 'left' : 'right'] = hint.style.farSide;
  }

  let origin = null;
  if (hint.origin) {
    origin = BlocklyGames.getElementById(hint.origin);
  } else if (hint.kind === 'oneTopBlock') {
    const topBlocks = BlocklyInterface.workspace.getTopBlocks(true);
    origin = topBlocks.length ? topBlocks[0].getSvgRoot() : null;
  } else if (hint.toolbarIndex !== undefined && toolbar[hint.toolbarIndex]) {
    origin = toolbar[hint.toolbarIndex].getSvgRoot();
  }

  if (content.parentNode !== BlocklyGames.getElementById('dialog')) {
    BlocklyDialogs.showDialog(content, origin, true, false, style, null);
  }
}

/**
 * Whether a hint is worth showing right now.
 * @param {!Object} hint Hint spec from the level record.
 * @param {string} userBlocks The workspace serialized as XML text.
 * @returns {boolean} True if the hint applies.
 * @private
 */
function hintApplies_(hint, userBlocks) {
  switch (hint.kind) {
    case 'stack':
      return BlocklyInterface.workspace.getAllBlocks(false).length < 2;
    case 'oneTopBlock':
      return BlocklyInterface.workspace.getTopBlocks(true).length > 1;
    case 'run':
      return result === ResultType.UNSET;
    case 'reset':
      return result !== ResultType.UNSET &&
          BlocklyGames.getElementById('runButton').style.display === 'none';
    case 'capacity':
      return !BlocklyInterface.workspace.remainingCapacity();
    case 'skins':
      return SKIN_ID === 0 && !showPegmanMenu.activatedOnce;
    case 'missingBlock':
      return !userBlocks.includes(hint.blockType);
    case 'missingField':
      // The hint says to change the dropdown, so keep it up until the wanted
      // option is actually chosen.
      return !userBlocks.includes(hint.value);
    case 'nestedBlocks':
      return !hasNestedBlocks_(hint.blockType, hint.minCount);
  }
  return false;
}

/**
 * True if any block of the given type wraps at least minCount blocks.
 * @param {string} blockType Block type to inspect.
 * @param {number} minCount Required number of nested blocks.
 * @returns {boolean} True if one such block exists.
 * @private
 */
function hasNestedBlocks_(blockType, minCount) {
  const blocks = BlocklyInterface.workspace.getBlocksByType(blockType, false);
  for (const outer of blocks) {
    let block = outer.getInputTargetBlock('DO');
    let i = 0;
    while (block) {
      i++;
      block = block.getNextBlock();
    }
    if (i >= minCount) {
      return true;
    }
  }
  return false;
}

/**
 * One-time setup some hints need before they can be shown.
 * @param {!Object} hint Hint spec from the level record.
 * @private
 */
function prepareHint_(hint) {
  if (hint.kind === 'oneTopBlock' && !prepareHint_.sampleReady) {
    const xml = [
        '<xml>',
          '<block type="maze_moveForward" x="10" y="10">',
            '<next>',
              '<block type="maze_moveForward"></block>',
            '</next>',
          '</block>',
        '</xml>'];
    BlocklyInterface.injectReadonly('sampleOneTopBlock', xml);
    prepareHint_.sampleReady = true;
  }
  if (hint.kind === 'missingField' && !prepareHint_.menuReady) {
    // Create fake dropdown.
    const span = document.createElement('span');
    span.className = 'helpMenuFake';
    // Safe from HTML injection due to createTextNode below.
    const options =
        [BlocklyGames.getMsg('Maze.pathAhead', false),
         BlocklyGames.getMsg('Maze.pathLeft', false),
         BlocklyGames.getMsg('Maze.pathRight', false)];
    const prefix = Blockly.utils.string.commonWordPrefix(options);
    const suffix = Blockly.utils.string.commonWordSuffix(options);
    let option;
    if (suffix) {
      option = options[0].slice(prefix, -suffix);
    } else {
      option = options[0].substring(prefix);
    }
    // Add dropdown arrow: "option ▾" (LTR) or "▾ אופציה" (RTL)
    span.textContent = option + ' ' + Blockly.FieldDropdown.ARROW_CHAR;
    // Inject fake dropdown into message.
    const container = BlocklyGames.getElementById('helpMenuText');
    const msg = container.textContent;
    container.textContent = '';
    const parts = msg.split(/%\d/);
    for (let i = 0; i < parts.length; i++) {
      container.appendChild(document.createTextNode(parts[i]));
      if (i !== parts.length - 1) {
        container.appendChild(span.cloneNode(true));
      }
    }
    prepareHint_.menuReady = true;
  }
}

/**
 * Reload with a different Pegman skin.
 * @param {number} newSkin ID of new skin.
 */
function changePegman(newSkin) {
  BlocklyInterface.saveToSessionStorage();
  location = location.protocol + '//' + location.host + location.pathname +
      `?lang=${BlocklyGames.LANG}&stage=${stage_}` +
      `&unit=${encodeURIComponent(unit_.id)}&level=${BlocklyGames.LEVEL}` +
      `&skin=${newSkin}`;
}

let pegmanMenuMouse_;

/**
 * Display the Pegman skin-change menu.
 * @param {!Event} e Mouse, touch, or resize event.
 */
function showPegmanMenu(e) {
  const menu = BlocklyGames.getElementById('pegmanMenu');
  if (menu.style.display === 'block') {
    // Menu is already open.  Close it.
    hidePegmanMenu(e);
    return;
  }
  // Prevent double-clicks or double-taps.
  if (BlocklyInterface.eventSpam(e)) {
    return;
  }
  const button = BlocklyGames.getElementById('pegmanButton');
  button.classList.add('buttonHover');
  menu.style.top = (button.offsetTop + button.offsetHeight) + 'px';
  menu.style.left = button.offsetLeft + 'px';
  menu.style.display = 'block';
  pegmanMenuMouse_ =
      Blockly.browserEvents.bind(document.body, 'mousedown', null, hidePegmanMenu);
  // Close the skin-changing hint if open.
  const hint = BlocklyGames.getElementById('dialogHelpSkins');
  if (hint && hint.className !== 'dialogHiddenContent') {
    BlocklyDialogs.hideDialog(false);
  }
  showPegmanMenu.activatedOnce = true;
}

/**
 * Hide the Pegman skin-change menu.
 * @param {!Event} e Mouse, touch, or resize event.
 */
function hidePegmanMenu(e) {
  // Prevent double-clicks or double-taps.
  if (BlocklyInterface.eventSpam(e)) {
    return;
  }
  BlocklyGames.getElementById('pegmanMenu').style.display = 'none';
  BlocklyGames.getElementById('pegmanButton').classList.remove('buttonHover');
  if (pegmanMenuMouse_) {
    Blockly.browserEvents.unbind(pegmanMenuMouse_);
    pegmanMenuMouse_ = undefined;
  }
}

/**
 * Reset the maze to the start position and kill any pending animation tasks.
 * @param {boolean} first True if an opening animation is to be played.
 */
function reset(first) {
  // Kill all tasks.
  pidList.forEach(clearTimeout);
  pidList.length = 0;

  // Move Pegman into position.
  pegmanX = start_.x;
  pegmanY = start_.y;

  // Put every gem back on the map.
  collected.clear();
  for (const key of collectibles) {
    const [x, y] = key.split(',');
    const gem = BlocklyGames.getElementById(collectibleId_(x, y));
    if (gem) {
      gem.style.display = 'inline';
    }
  }

  if (first) {
    // Opening animation.
    pegmanD = startDirection + 1;
    scheduleFinish(false);
    pidList.push(setTimeout(function() {
      stepSpeed = 100;
      schedule([pegmanX, pegmanY, pegmanD * 4],
               [pegmanX, pegmanY, pegmanD * 4 - 4]);
      pegmanD++;
    }, stepSpeed * 5));
  } else {
    pegmanD = startDirection;
    displayPegman(pegmanX, pegmanY, pegmanD * 4);
  }

  // Move the finish icon into position.
  const finishIcon = BlocklyGames.getElementById('finish');
  const finishX = SQUARE_SIZE * (finish_.x + 0.5);
  const finishY = SQUARE_SIZE * (finish_.y + 0.55);
  finishIcon.setAttribute('transform',
      'translate(' + finishX + ',' + finishY + ')');

  // Make 'look' icon invisible and promote to top.
  const lookIcon = BlocklyGames.getElementById('look');
  lookIcon.style.display = 'none';
  lookIcon.parentNode.appendChild(lookIcon);
  const paths = lookIcon.getElementsByTagName('path');
  for (const path of paths) {
    path.setAttribute('stroke', SKIN.look);
  }
}

/**
 * Click the run button.  Start the program.
 * @param {!Event} e Mouse or touch event.
 */
function runButtonClick(e) {
  // Prevent double-clicks or double-taps.
  if (BlocklyInterface.eventSpam(e)) {
    return;
  }
  BlocklyDialogs.hideDialog(false);
  // Only allow a single top block on the very first level.
  if (level_.lockFirstBlock &&
      BlocklyInterface.workspace.getTopBlocks(false).length > 1 &&
      result !== ResultType.SUCCESS &&
      !BlocklyGames.loadFromLocalStorage(BlocklyGames.storageName,
                                         BlocklyGames.LEVEL)) {
    levelHelp();
    return;
  }
  const runButton = BlocklyGames.getElementById('runButton');
  const resetButton = BlocklyGames.getElementById('resetButton');
  // Ensure that Reset button is at least as wide as Run button.
  if (!resetButton.style.minWidth) {
    resetButton.style.minWidth = runButton.offsetWidth + 'px';
  }
  runButton.style.display = 'none';
  resetButton.style.display = 'inline';
  reset(false);
  execute();
}

/**
 * Updates the document's 'capacity' element with a message
 * indicating how many more blocks are permitted.  The capacity
 * is retrieved from BlocklyInterface.workspace.remainingCapacity().
 */
function updateCapacity() {
  const cap = BlocklyInterface.workspace.remainingCapacity();
  const p = BlocklyGames.getElementById('capacity');
  if (cap === Infinity) {
    p.style.display = 'none';
  } else {
    p.style.display = 'inline';
    p.innerHTML = '';
    const capSpan = document.createElement('span');
    capSpan.className = 'capacityNumber';
    capSpan.appendChild(document.createTextNode(Number(cap)));
    // Safe from HTML injection due to createTextNode below.
    let msg;
    if (cap === 0) {
      msg = BlocklyGames.getMsg('Maze.capacity0', false);
    } else if (cap === 1) {
      msg = BlocklyGames.getMsg('Maze.capacity1', false);
    } else {
      msg = BlocklyGames.getMsg('Maze.capacity2', false);
    }
    const parts = msg.split(/%\d/);
    for (let i = 0; i < parts.length; i++) {
      p.appendChild(document.createTextNode(parts[i]));
      if (i !== parts.length - 1) {
        p.appendChild(capSpan.cloneNode(true));
      }
    }
  }
}

/**
 * Click the reset button.  Reset the maze.
 * @param {!Event} e Mouse or touch event.
 */
function resetButtonClick(e) {
  // Prevent double-clicks or double-taps.
  if (BlocklyInterface.eventSpam(e)) {
    return;
  }
  const runButton = BlocklyGames.getElementById('runButton');
  runButton.style.display = 'inline';
  BlocklyGames.getElementById('resetButton').style.display = 'none';
  BlocklyInterface.workspace.highlightBlock(null);
  reset(false);
  levelHelp();
}

/**
 * Inject the Maze API into a JavaScript interpreter.
 * @param {!Interpreter} interpreter The JS-Interpreter.
 * @param {!Interpreter.Object} globalObject Global object.
 */
function initInterpreter(interpreter, globalObject) {
  // API
  let wrapper;
  wrapper = function(id) {
    move(0, id);
  };
  wrap('moveForward');

  wrapper = function(id) {
    move(2, id);
  };
  wrap('moveBackward');

  wrapper = function(id) {
    turn(0, id);
  };
  wrap('turnLeft');

  wrapper = function(id) {
    turn(1, id);
  };
  wrap('turnRight');

  wrapper = function(id) {
    return isPath(0, id);
  };
  wrap('isPathForward');

  wrapper = function(id) {
    return isPath(1, id);
  };
  wrap('isPathRight');

  wrapper = function(id) {
    return isPath(2, id);
  };
  wrap('isPathBackward');

  wrapper = function(id) {
    return isPath(3, id);
  };
  wrap('isPathLeft');

  wrapper = function() {
    return notDone();
  };
  wrap('notDone');

  function wrap(name) {
    interpreter.setProperty(globalObject, name,
        interpreter.createNativeFunction(wrapper, false));
  }
}

/**
 * Execute the user's code.  Heaven help us...
 */
function execute() {
  if (!('Interpreter' in window)) {
    // Interpreter lazy loads and hasn't arrived yet.  Try again later.
    setTimeout(execute, 99);
    return;
  }

  log.length = 0;
  Blockly.selected && Blockly.selected.unselect();
  const code = BlocklyCode.getJsCode();
  BlocklyCode.executedJsCode = code;
  BlocklyInterface.executedCode = BlocklyInterface.getCode();
  result = ResultType.UNSET;
  const interpreter = new Interpreter(code, initInterpreter);

  // Try running the user's code.  There are four possible outcomes:
  // 1. If pegman reaches the finish [SUCCESS], true is thrown.
  // 2. If the program is terminated due to running too long [TIMEOUT],
  //    false is thrown.
  // 3. If another error occurs [ERROR], that error is thrown.
  // 4. If the program ended normally but without solving the maze [FAILURE],
  //    no error or exception is thrown.
  try {
    let ticks = 10000;  // 10k ticks runs Pegman for about 8 minutes.
    while (interpreter.step()) {
      if (ticks-- === 0) {
        throw Infinity;
      }
    }
    result = notDone() ?
        ResultType.FAILURE : ResultType.SUCCESS;
  } catch (e) {
    // A boolean is thrown for normal termination.
    // Abnormal termination is a user error.
    if (e === Infinity) {
      result = ResultType.TIMEOUT;
    } else if (e === false) {
      result = ResultType.ERROR;
    } else {
      // Syntax error, can't happen.
      result = ResultType.ERROR;
      alert(e);
    }
  }

  // Fast animation if execution is successful.  Slow otherwise.
  let stars = 0;
  if (result === ResultType.SUCCESS) {
    stepSpeed = 100;
    stars = scoreStars_();
    log.push(['finish', null, stars]);
  } else {
    stepSpeed = 150;
    noteMazeRun_(false, 0);
  }

  // log now contains a transcript of all the user's actions.
  // Reset the maze and animate the transcript.
  reset(false);
  pidList.push(setTimeout(animate, 100));
}

/**
 * Rate the solution just completed.
 *
 * One star for solving it at all, a second for staying within the level's
 * target block count, and a third for picking up every gem.  Levels with no
 * gems award the third star automatically, so a tidy solution is always worth
 * three stars.
 * @returns {number} Stars from 1 to 3.
 * @private
 */
function scoreStars_() {
  let stars = 1;
  const blocksUsed = BlocklyInterface.workspace.getAllBlocks(false).length;
  const target = level_.targetBlocks === undefined ?
      Infinity : level_.targetBlocks;
  if (blocksUsed <= target) {
    stars++;
  }
  if (collected.size >= collectibles.length) {
    stars++;
  }
  return stars;
}

/**
 * Iterate through the recorded path and animate pegman's actions.
 */
function animate() {
  const action = log.shift();
  if (!action) {
    BlocklyCode.highlight(null);
    levelHelp();
    return;
  }
  BlocklyCode.highlight(action[1]);

  switch (action[0]) {
    case 'north':
      schedule([pegmanX, pegmanY, pegmanD * 4],
               [pegmanX, pegmanY - 1, pegmanD * 4]);
      pegmanY--;
      break;
    case 'east':
      schedule([pegmanX, pegmanY, pegmanD * 4],
               [pegmanX + 1, pegmanY, pegmanD * 4]);
      pegmanX++;
      break;
    case 'south':
      schedule([pegmanX, pegmanY, pegmanD * 4],
               [pegmanX, pegmanY + 1, pegmanD * 4]);
      pegmanY++;
      break;
    case 'west':
      schedule([pegmanX, pegmanY, pegmanD * 4],
               [pegmanX - 1, pegmanY, pegmanD * 4]);
      pegmanX--;
      break;
    case 'collect':
      // Picking a gem up is part of the step onto it rather than an action of
      // its own, so take the gem away as that step lands and carry straight on
      // instead of spending an animation frame here.
      pidList.push(setTimeout(function() {
        hideCollectible_(action[2], action[3]);
      }, stepSpeed * 3));
      animate();
      return;
    case 'look_north':
      scheduleLook(DirectionType.NORTH);
      break;
    case 'look_east':
      scheduleLook(DirectionType.EAST);
      break;
    case 'look_south':
      scheduleLook(DirectionType.SOUTH);
      break;
    case 'look_west':
      scheduleLook(DirectionType.WEST);
      break;
    case 'fail_forward':
      scheduleFail(true);
      break;
    case 'fail_backward':
      scheduleFail(false);
      break;
    case 'left':
      schedule([pegmanX, pegmanY, pegmanD * 4],
               [pegmanX, pegmanY, pegmanD * 4 - 4]);
      pegmanD = constrainDirection4(pegmanD - 1);
      break;
    case 'right':
      schedule([pegmanX, pegmanY, pegmanD * 4],
               [pegmanX, pegmanY, pegmanD * 4 + 4]);
      pegmanD = constrainDirection4(pegmanD + 1);
      break;
    case 'finish':
      scheduleFinish(true);
      BlocklyInterface.saveToLocalStorage();
      BlocklyGames.saveStars(BlocklyGames.storageName, BlocklyGames.LEVEL,
          action[2]);
      noteMazeRun_(true, action[2]);
      if (lessonQuery_()) {
        noteLessonExercise_(lessonQuery_());
        setTimeout(leaveLessonLevel_, 1400);
        break;
      }
      setTimeout(function() {
        showStars_(action[2]);
        if (window['ThinkaFx']) {
          window['ThinkaFx']['celebrate'](action[2]);
          window['ThinkaFx']['mountBot'](
              BlocklyGames.getElementById('dialogThinkaBot'), 'mazeThinkaBot');
        }
        BlocklyCode.congratulations();
      }, 1000);
  }

  pidList.push(setTimeout(animate, stepSpeed * 5));
}

/**
 * Take a gem off the map.
 * @param {number} x Horizontal grid position.
 * @param {number} y Vertical grid position.
 * @private
 */
function hideCollectible_(x, y) {
  const gem = BlocklyGames.getElementById(collectibleId_(x, y));
  if (gem) {
    gem.style.display = 'none';
  }
}

/**
 * Draw the earned stars into the congratulations dialog.
 * @param {number} stars Stars from 1 to 3.
 * @private
 */
function showStars_(stars) {
  const container = BlocklyGames.getElementById('dialogStars');
  if (!container) {
    return;
  }
  container.textContent = '';
  if (window['ThinkaFx'] && window['ThinkaFx']['paintStars']) {
    window['ThinkaFx']['paintStars'](container, stars);
  } else {
    for (let i = 1; i <= 3; i++) {
      const star = document.createElement('span');
      star.className = i <= stars ? 'mazeStar mazeStarOn' : 'mazeStar';
      star.textContent = '\u2605';
      container.appendChild(star);
    }
  }
  const caption = document.createElement('div');
  caption.className = 'mazeStarCaption';
  caption.textContent = starsMsg_(stars);
  container.appendChild(caption);
}

/**
 * Point the congratulations Pegman to face the mouse.
 * @param {Event} e Mouse move event.
 * @private
 */
function updatePegSpin_(e) {
  if (BlocklyGames.getElementById('dialogDone').className ===
      'dialogHiddenContent') {
    return;
  }
  const pegSpin = BlocklyGames.getElementById('pegSpin');
  const bBox = BlocklyDialogs.getBBox(pegSpin);
  const x = bBox.x + bBox.width / 2 - window.pageXOffset;
  const y = bBox.y + bBox.height / 2 - window.pageYOffset;
  const dx = e.clientX - x;
  const dy = e.clientY - y;
  let angle = Blockly.utils.math.toDegrees(Math.atan(dy / dx));
  // 0: North, 90: East, 180: South, 270: West.
  if (dx > 0) {
    angle += 90;
  } else {
    angle += 270;
  }
  // Divide into 16 quads.
  let quad = Math.round(angle / 360 * 16);
  if (quad === 16) {
    quad = 15;
  }
  // Display correct Pegman sprite.
  pegSpin.style.backgroundPosition = (-quad * PEGMAN_WIDTH) + 'px 0px';
}

/**
 * Schedule the animations for a move or turn.
 * @param {!Array<number>} startPos X, Y and direction starting points.
 * @param {!Array<number>} endPos X, Y and direction ending points.
 */
function schedule(startPos, endPos) {
  const deltas = [(endPos[0] - startPos[0]) / 4,
                (endPos[1] - startPos[1]) / 4,
                (endPos[2] - startPos[2]) / 4];
  displayPegman(startPos[0] + deltas[0],
                startPos[1] + deltas[1],
                constrainDirection16(startPos[2] + deltas[2]));
  pidList.push(setTimeout(function() {
      displayPegman(startPos[0] + deltas[0] * 2,
          startPos[1] + deltas[1] * 2,
          constrainDirection16(startPos[2] + deltas[2] * 2));
    }, stepSpeed));
  pidList.push(setTimeout(function() {
      displayPegman(startPos[0] + deltas[0] * 3,
          startPos[1] + deltas[1] * 3,
          constrainDirection16(startPos[2] + deltas[2] * 3));
    }, stepSpeed * 2));
  pidList.push(setTimeout(function() {
      displayPegman(endPos[0], endPos[1],
          constrainDirection16(endPos[2]));
    }, stepSpeed * 3));
}

/**
 * Schedule the animations and sounds for a failed move.
 * @param {boolean} forward True if forward, false if backward.
 */
function scheduleFail(forward) {
  const vis = BlocklyGames.getElementById('visualization');
  if (window['ThinkaFx'] && vis) {
    window['ThinkaFx']['shake'](vis);
  }
  let deltaX = 0;
  let deltaY = 0;
  switch (pegmanD) {
    case DirectionType.NORTH:
      deltaY = -1;
      break;
    case DirectionType.EAST:
      deltaX = 1;
      break;
    case DirectionType.SOUTH:
      deltaY = 1;
      break;
    case DirectionType.WEST:
      deltaX = -1;
      break;
  }
  if (!forward) {
    deltaX = -deltaX;
    deltaY = -deltaY;
  }
  if (SKIN.crashType === CRASH_STOP) {
    // Bounce bounce.
    deltaX /= 4;
    deltaY /= 4;
    const direction16 = constrainDirection16(pegmanD * 4);
    displayPegman(pegmanX + deltaX, pegmanY + deltaY, direction16);
    BlocklyInterface.workspace.getAudioManager().play('fail', 0.5);
    pidList.push(setTimeout(function() {
      displayPegman(pegmanX, pegmanY, direction16);
    }, stepSpeed));
    pidList.push(setTimeout(function() {
      displayPegman(pegmanX + deltaX, pegmanY + deltaY, direction16);
      BlocklyInterface.workspace.getAudioManager().play('fail', 0.5);
    }, stepSpeed * 2));
    pidList.push(setTimeout(function() {
        displayPegman(pegmanX, pegmanY, direction16);
      }, stepSpeed * 3));
  } else {
    // Add a small random delta away from the grid.
    const deltaZ = (Math.random() - 0.5) * 10;
    const deltaD = (Math.random() - 0.5) / 2;
    deltaX += (Math.random() - 0.5) / 4;
    deltaY += (Math.random() - 0.5) / 4;
    deltaX /= 8;
    deltaY /= 8;
    let acceleration = 0;
    if (SKIN.crashType === CRASH_FALL) {
      acceleration = 0.01;
    }
    pidList.push(setTimeout(function() {
      BlocklyInterface.workspace.getAudioManager().play('fail', 0.5);
    }, stepSpeed * 2));
    const setPosition = function(n) {
      return function() {
        const direction16 = constrainDirection16(pegmanD * 4 + deltaD * n);
        displayPegman(pegmanX + deltaX * n, pegmanY + deltaY * n,
                      direction16, deltaZ * n);
        deltaY += acceleration;
      };
    };
    // 100 frames should get Pegman offscreen.
    for (let i = 1; i < 100; i++) {
      pidList.push(setTimeout(setPosition(i),
          stepSpeed * i / 2));
    }
  }
}

/**
 * Schedule the animations and sound for a victory dance.
 * @param {boolean} sound Play the victory sound.
 */
function scheduleFinish(sound) {
  const direction16 = constrainDirection16(pegmanD * 4);
  displayPegman(pegmanX, pegmanY, 16);
  if (sound) {
    BlocklyInterface.workspace.getAudioManager().play('win', 0.5);
  }
  stepSpeed = 150;  // Slow down victory animation a bit.
  pidList.push(setTimeout(function() {
      displayPegman(pegmanX, pegmanY, 18);
    }, stepSpeed));
  pidList.push(setTimeout(function() {
      displayPegman(pegmanX, pegmanY, 16);
    }, stepSpeed * 2));
  pidList.push(setTimeout(function() {
      displayPegman(pegmanX, pegmanY, direction16);
    }, stepSpeed * 3));
}

/**
 * Display Pegman at the specified location, facing the specified direction.
 * @param {number} x Horizontal grid (or fraction thereof).
 * @param {number} y Vertical grid (or fraction thereof).
 * @param {number} d Direction (0 - 15) or dance (16 - 17).
 * @param {number=} opt_angle Optional angle (in degrees) to rotate Pegman.
 */
function displayPegman(x, y, d, opt_angle) {
  const pegmanIcon = BlocklyGames.getElementById('pegman');
  pegmanIcon.setAttribute('x', x * SQUARE_SIZE - d * PEGMAN_WIDTH + 1);
  pegmanIcon.setAttribute('y', SQUARE_SIZE * (y + 0.5) - PEGMAN_HEIGHT / 2 - 8);
  if (opt_angle) {
    pegmanIcon.setAttribute('transform', 'rotate(' + opt_angle + ', ' +
        (x * SQUARE_SIZE + SQUARE_SIZE / 2) + ', ' +
        (y * SQUARE_SIZE + SQUARE_SIZE / 2) + ')');
  } else {
    pegmanIcon.setAttribute('transform', 'rotate(0, 0, 0)');
  }

  const clipRect = BlocklyGames.getElementById('clipRect');
  clipRect.setAttribute('x', x * SQUARE_SIZE + 1);
  clipRect.setAttribute('y', pegmanIcon.getAttribute('y'));
}

/**
 * Display the look icon at Pegman's current location,
 * in the specified direction.
 * @param {!DirectionType} d Direction (0 - 3).
 */
function scheduleLook(d) {
  let x = pegmanX;
  let y = pegmanY;
  switch (d) {
    case DirectionType.NORTH:
      x += 0.5;
      break;
    case DirectionType.EAST:
      x += 1;
      y += 0.5;
      break;
    case DirectionType.SOUTH:
      x += 0.5;
      y += 1;
      break;
    case DirectionType.WEST:
      y += 0.5;
      break;
  }
  x *= SQUARE_SIZE;
  y *= SQUARE_SIZE;
  const deg = d * 90 - 45;

  const lookIcon = BlocklyGames.getElementById('look');
  lookIcon.setAttribute('transform',
      'translate(' + x + ', ' + y + ') ' +
      'rotate(' + deg + ' 0 0) scale(.4)');
  const paths = lookIcon.getElementsByTagName('path');
  lookIcon.style.display = 'inline';
  for (let i = 0; i < paths.length; i++) {
    scheduleLookStep(paths[i], stepSpeed * i);
  }
}

/**
 * Schedule one of the 'look' icon's waves to appear, then disappear.
 * @param {!Element} path Element to make appear.
 * @param {number} delay Milliseconds to wait before making wave appear.
 */
function scheduleLookStep(path, delay) {
  pidList.push(setTimeout(function() {
    path.style.display = 'inline';
    setTimeout(function() {
      path.style.display = 'none';
    }, stepSpeed * 2);
  }, delay));
}

/**
 * Keep the direction within 0-3, wrapping at both ends.
 * @param {number} d Potentially out-of-bounds direction value.
 * @returns {number} Legal direction value.
 */
function constrainDirection4(d) {
  d = Math.round(d) % 4;
  if (d < 0) {
    d += 4;
  }
  return d;
}

/**
 * Keep the direction within 0-15, wrapping at both ends.
 * @param {number} d Potentially out-of-bounds direction value.
 * @returns {number} Legal direction value.
 */
function constrainDirection16(d) {
  d = Math.round(d) % 16;
  if (d < 0) {
    d += 16;
  }
  return d;
}

// Core functions.

/**
 * Attempt to move pegman forward or backward.
 * @param {number} direction Direction to move (0 = forward, 2 = backward).
 * @param {string} id ID of block that triggered this action.
 * @throws {true} If the end of the maze is reached.
 * @throws {false} If Pegman collides with a wall.
 */
function move(direction, id) {
  if (!isPath(direction, null)) {
    log.push(['fail_' + (direction ? 'backward' : 'forward'), id]);
    throw false;
  }
  // If moving backward, flip the effective direction.
  const effectiveDirection = pegmanD + direction;
  let command;
  switch (constrainDirection4(effectiveDirection)) {
    case DirectionType.NORTH:
      pegmanY--;
      command = 'north';
      break;
    case DirectionType.EAST:
      pegmanX++;
      command = 'east';
      break;
    case DirectionType.SOUTH:
      pegmanY++;
      command = 'south';
      break;
    case DirectionType.WEST:
      pegmanX--;
      command = 'west';
      break;
  }
  log.push([command, id]);

  // Stepping onto a gem picks it up.
  const key = pegmanX + ',' + pegmanY;
  if (map[pegmanY][pegmanX] === SquareType.COLLECTIBLE &&
      !collected.has(key)) {
    collected.add(key);
    log.push(['collect', id, pegmanX, pegmanY]);
  }
}

/**
 * Turn pegman left or right.
 * @param {number} direction Direction to turn (0 = left, 1 = right).
 * @param {string} id ID of block that triggered this action.
 */
function turn(direction, id) {
  if (direction) {
    // Right turn (clockwise).
    pegmanD++;
    log.push(['right', id]);
  } else {
    // Left turn (counterclockwise).
    pegmanD--;
    log.push(['left', id]);
  }
  pegmanD = constrainDirection4(pegmanD);
}

/**
 * Is there a path next to pegman?
 * @param {number} direction Direction to look
 *     (0 = forward, 1 = right, 2 = backward, 3 = left).
 * @param {?string} id ID of block that triggered this action.
 *     Null if called as a helper function in move().
 * @returns {boolean} True if there is a path.
 */
function isPath(direction, id) {
  const effectiveDirection = pegmanD + direction;
  let square, command;
  switch (constrainDirection4(effectiveDirection)) {
    case DirectionType.NORTH:
      square = map[pegmanY - 1] && map[pegmanY - 1][pegmanX];
      command = 'look_north';
      break;
    case DirectionType.EAST:
      square = map[pegmanY][pegmanX + 1];
      command = 'look_east';
      break;
    case DirectionType.SOUTH:
      square = map[pegmanY + 1] && map[pegmanY + 1][pegmanX];
      command = 'look_south';
      break;
    case DirectionType.WEST:
      square = map[pegmanY][pegmanX - 1];
      command = 'look_west';
      break;
  }
  if (id) {
    log.push([command, id]);
  }
  return square !== SquareType.WALL && square !== undefined;
}

/**
 * Is the player at the finish marker?
 * @returns {boolean} True if not done, false if done.
 */
function notDone() {
  if (pegmanX !== finish_.x || pegmanY !== finish_.y) {
    return true;
  }
  if (level_.requireAllCollectibles &&
      collected.size < collectibles.length) {
    // Standing on the flag is not enough; every gem has to be gathered.
    return true;
  }
  return false;
}

BlocklyGames.callWhenLoaded(init);
