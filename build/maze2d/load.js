/**
 * Reads the retired 2D maze's frozen level data (see README.txt).
 *   levels()  Maze.Levels from levels.js (STAGES, resolve, allUnits, storageName)
 *   worlds()  ThinkaMazePhaser from maze-worlds.js (CLASSIC_WORLDS_LEVELS, BONUS_LEVELS, TILE)
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

let cachedLevels = null;
let cachedWorlds = null;

function levels() {
  if (cachedLevels) return cachedLevels;
  const box = {goog: {provide(name) { let o = box; for (const p of name.split('.')) { o[p] = o[p] || {}; o = o[p]; } }, require() {}}};
  vm.createContext(box);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'levels.js'), 'utf8'), box);
  cachedLevels = box.Maze.Levels;
  return cachedLevels;
}

function worlds() {
  if (cachedWorlds) return cachedWorlds;
  const box = {console: console, localStorage: {getItem() { return null; }, setItem() {}, removeItem() {}}};
  box.window = box;
  vm.createContext(box);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'maze-worlds.js'), 'utf8'), box);
  cachedWorlds = box.ThinkaMazePhaser;
  return cachedWorlds;
}

module.exports = {levels, worlds, DIR: __dirname};
