#!/usr/bin/env node
/**
 * `make test-levels`: every maze / path / grid level in the repo is proven
 * winnable by a machine, and no two levels in a row feel the same.
 * docs/plans/gr4-9-term1-plan.md §4.12.
 *
 * Sources come from build/level_sources.js (Blockly Maze, the Grades 1–3
 * lessons and their Maze links, Week 5 Karoo Trails and Signal Relays, the
 * Level 1 starter maps, Week 6 Fynbos Garden bot puzzles and Grade 7 jump
 * relays, Week 7 Tidepool Coast loop puzzles (which must need their loop)
 * and Signal Console loop exercises, the Fix-it Depot grid jobs). For
 * each level:
 *   1. Solvable: ThinkaSolver (appengine/common/thinka_solver.js) finds a
 *      route from the start through every required collectible, switch
 *      and gate to the goal, avoiding walls and hazards.
 *   2. Caps: the route fits the level's block / step cap, and each
 *      source's own checks (the Maze program search inside maxBlocks,
 *      the per-grade slack and route limits, relay reference solutions
 *      on 50 random inboxes at the published size and speed pars).
 *   3. No near-repeats between consecutive levels in a track: layout
 *      ≥ 85% the same (start-aligned, mirrored and rotated), the same
 *      route shape with nothing new, or the same declared twist with
 *      nothing growing. Deliberate repeats carry a written reason.
 * The existing build/test_maze_levels.js checks run too.
 *
 * Run: node build/test_levels.js   (THINKA_LEVEL_SEEDS=50 for a quick run)
 */
'use strict';

const {spawnSync} = require('child_process');
const path = require('path');
const sources = require('./level_sources.js');

const Solver = sources.Solver;
const failures = [];
const allowed = [];
const summary = [];
let total = 0;

function fail(source, track, entry, kind, reason) {
  failures.push({source: source.id, track: track.id, level: entry ? entry.id : '', kind: kind, reason: reason});
}

function solutionOf(entry, res) {
  if (entry.solution) {
    return entry.solution;
  }
  return {actions: (res && res.route) || [], steps: (res && res.steps) || 0, turns: (res && res.turns) || 0,
    blocks: entry.blocks || []};
}

for (const source of sources.SOURCES) {
  const row = {id: source.id, label: source.label, tracks: 0, levels: 0, unsolvable: 0, capped: 0, repeats: 0, allowed: 0};
  let tracks;
  try {
    tracks = source.load();
  } catch (err) {
    fail(source, {id: '(load)'}, null, 'load', err.stack || String(err));
    summary.push(row);
    continue;
  }
  for (const track of tracks) {
    row.tracks++;
    let prev = null;
    for (const entry of track.levels) {
      row.levels++;
      total++;
      let res = null;
      if (entry.missing) {
        row.unsolvable++;
        fail(source, track, entry, 'unsolvable', 'links to a level that does not exist');
        prev = null;
        continue;
      }
      if (entry.level) {
        res = Solver.check(entry.level);
        if (!res.solvable) {
          row.unsolvable++;
          fail(source, track, entry, 'unsolvable', res.reason || 'no route');
        } else if (!res.ok) {
          row.capped++;
          fail(source, track, entry, 'cap', res.reason);
        }
      }
      for (const fn of entry.checks || []) {
        let why = '';
        try {
          why = fn(entry, res);
        } catch (err) {
          why = 'check threw: ' + err.message;
        }
        if (why) {
          row.capped++;
          fail(source, track, entry, 'cap', why);
        }
      }
      entry.solutionShape = solutionOf(entry, res);
      if (prev && !track.noRepeatCheck) {
        const cmp = Solver.compare(
            {level: prev.level, solution: prev.solutionShape, introduces: prev.introduces, decisions: prev.decisions},
            {level: entry.level, solution: entry.solutionShape, introduces: entry.introduces, decisions: entry.decisions});
        // An allowlisted repeat (practice: same idea, new map) still has to
        // pass the layout check; only a debugging level may reuse its map.
        const layoutOnly = cmp.layout >= 0.85 && entry.introduces !== 'debug';
        if (cmp.repeat) {
          if (entry.allowRepeat && !layoutOnly) {
            row.allowed++;
            if (!track.seeded) {
              allowed.push(track.id + ': ' + prev.id + ' → ' + entry.id + ' (' + entry.allowRepeat + ')');
            }
          } else {
            row.repeats++;
            fail(source, track, entry, 'repeat', prev.id + ' and ' + entry.id + ': ' + cmp.reasons.join('; ') +
                (entry.allowRepeat ? ' (allowlisted as "' + entry.allowRepeat + '", but the layout still repeats)' : ''));
          }
        }
      }
      prev = entry;
    }
  }
  summary.push(row);
}

// Nothing under appengine/ defines a grid map without being registered.
const registered = new Set();
sources.SOURCES.forEach((s) => (s.files || []).forEach((f) => registered.add(f)));
const unregistered = sources.gridFiles().filter((f) => !registered.has(f));
for (const f of unregistered) {
  failures.push({source: 'registry', track: '', level: f, kind: 'unregistered',
    reason: f + ' defines grid levels but is not in build/level_sources.js'});
}

// Wave 3 Slice 1: Bot Factory (12 deterministic conveyor levels) & Movie 2.0 (28 guided missions).
const BotFactory = require('../appengine/botfactory-phaser.js');
const bfResults = BotFactory.verifyAllLevels();
const bfRow = {label: 'Bot Factory (appengine/botfactory-phaser.js)', tracks: 1, levels: bfResults.length, unsolvable: 0, capped: 0, repeats: 0, allowed: 0};
for (const r of bfResults) {
  total++;
  if (!r.pass) {
    bfRow.unsolvable++;
    failures.push({source: 'botfactory', track: 'levels', level: 'L' + r.id, kind: 'unsolvable', reason: r.ruleMissing || JSON.stringify(r.diffs)});
  }
}
summary.push(bfRow);

const Movie2 = require('../appengine/movie2-phaser.js');
const m2Results = Movie2.verifyAllMissions();
const m2Row = {label: 'Movie 2.0 missions (appengine/movie2-phaser.js)', tracks: 3, levels: m2Results.length, unsolvable: 0, capped: 0, repeats: 0, allowed: 0};
for (const r of m2Results) {
  total++;
  if (!r.pass) {
    m2Row.unsolvable++;
    failures.push({source: 'movie2', track: 'tier-' + r.tier, level: r.id, kind: 'unsolvable', reason: 'mission solution did not pass checker'});
  }
}
summary.push(m2Row);

// Wave 3 Slice 2: Beat Lab (12), Robo-Soccer (12), Laser Vault (12).
const BeatLab = require('../appengine/beatlab-phaser.js');
const blResults = BeatLab.verifyAllLevels();
const blRow = {label: 'Beat Lab (appengine/beatlab-phaser.js)', tracks: 3, levels: blResults.length, unsolvable: 0, capped: 0, repeats: 0, allowed: 0};
for (const r of blResults) {
  total++;
  if (!r.pass) {
    blRow.unsolvable++;
    failures.push({source: 'beatlab', track: 'tier-' + r.tier, level: 'L' + r.id, kind: 'unsolvable', reason: 'Beat Lab solution did not pass checker'});
  }
}
summary.push(blRow);

const RoboSoccer = require('../appengine/robosoccer-phaser.js');
const rsResults = RoboSoccer.verifyAllLevels();
const rsRow = {label: 'Robo-Soccer (appengine/robosoccer-phaser.js)', tracks: 1, levels: rsResults.length, unsolvable: 0, capped: 0, repeats: 0, allowed: 0};
for (const r of rsResults) {
  total++;
  if (!r.pass) {
    rsRow.unsolvable++;
    failures.push({source: 'robosoccer', track: 'levels', level: 'L' + r.id, kind: 'unsolvable', reason: r.reason || 'did not score'});
  }
}
summary.push(rsRow);

const LaserVault = require('../appengine/laservault-phaser.js');
const lvResults = LaserVault.verifyAllLevels();
const lvRow = {label: 'Laser Vault (appengine/laservault-phaser.js)', tracks: 1, levels: lvResults.length, unsolvable: 0, capped: 0, repeats: 0, allowed: 0};
for (const r of lvResults) {
  total++;
  if (!r.pass) {
    lvRow.unsolvable++;
    failures.push({source: 'laservault', track: 'levels', level: 'L' + r.id, kind: 'unsolvable', reason: r.reason || 'vault did not unlock'});
  }
}
// Live play (Cycle 12): every block works the moment it is added, so the
// game checks the program after each change. No vault may open with an
// empty program, building the worked solution block by block may only win
// on its last block, and no vault uses a Fire block or a Run step.
for (const lv of LaserVault.LEVELS) {
  const rule = (reason) => {
    lvRow.capped++;
    failures.push({source: 'laservault', track: 'levels', level: 'L' + lv.id, kind: 'cap', reason: reason});
  };
  if (LaserVault.simulateLevel(lv, []).pass) rule('opens with an empty program');
  for (let k = 1; k < lv.solution.length; k++) {
    if (LaserVault.simulateLevel(lv, lv.solution.slice(0, k)).pass) rule('opens after only ' + k + ' of its ' + lv.solution.length + ' solution blocks');
  }
  if (JSON.stringify(lv.solution).indexOf('fire_beam') !== -1 || (lv.palette || []).indexOf('fire_beam') !== -1) rule('still uses a Fire laser block');
}
summary.push(lvRow);

// Wave 4 Slice 1: Pixel Pet Lab (12), Farm Bot (12), Rhythm Runner (12).
const PixelPet = require('../appengine/pixelpet-phaser.js');
const ppResults = PixelPet.verifyAllLevels();
const ppRow = {label: 'Pixel Pet Lab (appengine/pixelpet-phaser.js)', tracks: 1, levels: ppResults.length, unsolvable: 0, capped: 0, repeats: 0, allowed: 0};
for (const r of ppResults) {
  total++;
  if (!r.pass) {
    ppRow.unsolvable++;
    failures.push({source: 'pixelpet', track: 'levels', level: 'L' + r.id, kind: 'unsolvable', reason: 'Pixel Pet solution did not pass'});
  }
}
summary.push(ppRow);

const FarmBot = require('../appengine/farmbot-phaser.js');
const fbResults = FarmBot.verifyAllLevels();
const fbRow = {label: 'Farm Bot (appengine/farmbot-phaser.js)', tracks: 1, levels: fbResults.length, unsolvable: 0, capped: 0, repeats: 0, allowed: 0};
for (const r of fbResults) {
  total++;
  if (!r.pass) {
    fbRow.unsolvable++;
    failures.push({source: 'farmbot', track: 'levels', level: 'L' + r.id, kind: 'unsolvable', reason: r.reason || 'Farm Bot solution did not pass'});
  }
}
summary.push(fbRow);

const RhythmRunner = require('../appengine/rhythmrunner-phaser.js');
const rrResults = RhythmRunner.verifyAllLevels();
const rrRow = {label: 'Rhythm Runner (appengine/rhythmrunner-phaser.js)', tracks: 1, levels: rrResults.length, unsolvable: 0, capped: 0, repeats: 0, allowed: 0};
for (const r of rrResults) {
  total++;
  if (!r.pass) {
    rrRow.unsolvable++;
    failures.push({source: 'rhythmrunner', track: 'courses', level: 'L' + r.id, kind: 'unsolvable', reason: r.reason || 'Rhythm Runner solution did not pass'});
  }
}
summary.push(rrRow);

// Wave 4 Slice 2: Traffic Boss (12), Code Breaker (12).
const TrafficBoss = require('../appengine/trafficboss-phaser.js');
const tbResults = TrafficBoss.verifyAllLevels();
const tbRow = {label: 'Traffic Boss (appengine/trafficboss-phaser.js)', tracks: 1, levels: tbResults.length, unsolvable: 0, capped: 0, repeats: 0, allowed: 0};
for (const r of tbResults) {
  total++;
  if (!r.pass) {
    tbRow.unsolvable++;
    failures.push({source: 'trafficboss', track: 'intersections', level: 'L' + r.id, kind: 'unsolvable', reason: r.reason || 'Traffic Boss solution did not pass'});
  }
}
summary.push(tbRow);

const CodeBreaker = require('../appengine/codebreaker-phaser.js');
const cbResults = CodeBreaker.verifyAllLevels();
const cbRow = {label: 'Code Breaker (appengine/codebreaker-phaser.js)', tracks: 1, levels: cbResults.length, unsolvable: 0, capped: 0, repeats: 0, allowed: 0};
for (const r of cbResults) {
  total++;
  if (!r.pass) {
    cbRow.unsolvable++;
    failures.push({source: 'codebreaker', track: 'vaults', level: 'L' + r.id, kind: 'unsolvable', reason: r.reason || 'Code Breaker solution did not pass'});
  }
}
summary.push(cbRow);

// The Blockly Maze's own structural, toolbox and solution checks.
const maze = spawnSync(process.execPath, [path.join(__dirname, 'test_maze_levels.js')], {encoding: 'utf8'});
const mazeLine = ((maze.stdout || '').trim().split('\n').pop() || '').trim();
if (maze.status !== 0) {
  failures.push({source: 'maze', track: 'test_maze_levels.js', level: '', kind: 'maze',
    reason: (maze.stdout || '') + (maze.stderr || '')});
}

// ---------------------------------------------------------------------------
// Plain-English report.

function pad(s, n) {
  s = String(s);
  return s.length >= n ? s : s + ' '.repeat(n - s.length);
}

console.log('\nmake test-levels · ThinkaSolver over every grid level in the repo\n');
console.log(pad('Source', 64) + pad('Tracks', 8) + pad('Levels', 8) + pad('Unsolvable', 12) + pad('Cap/rule', 10) +
  pad('Repetitive', 12) + 'Allowlisted');
let unsolvable = 0;
let capped = 0;
let repeats = 0;
for (const r of summary) {
  unsolvable += r.unsolvable;
  capped += r.capped;
  repeats += r.repeats;
  console.log(pad(r.label, 64) + pad(r.tracks, 8) + pad(r.levels, 8) + pad(r.unsolvable, 12) + pad(r.capped, 10) +
    pad(r.repeats, 12) + r.allowed);
}
console.log('\nBlockly Maze checks (build/test_maze_levels.js): ' + mazeLine);
console.log('Registered grid sources: ' + Array.from(registered).sort().join(', '));
if (allowed.length) {
  console.log('\nDeliberate repeats (allowlist, with reasons):');
  allowed.forEach((a) => console.log('  · ' + a));
}
if (failures.length) {
  console.log('\nFailures:');
  const shown = {};
  for (const f of failures) {
    const key = f.kind + '|' + f.reason;
    shown[key] = (shown[key] || 0) + 1;
    if (shown[key] > 3) continue;
    console.log('  ✗ [' + f.kind + '] ' + f.source + ' · ' + f.track + ' · ' + f.level + '\n      ' + f.reason);
  }
}
console.log('\nTotal levels checked: ' + total + ' · unsolvable: ' + unsolvable + ' · cap/rule failures: ' + capped +
  ' · repetitive: ' + repeats + ' · unregistered sources: ' + unregistered.length);
if (failures.length) {
  process.exit(1);
}
console.log('test-levels passed');
