#!/usr/bin/env node
/**
 * Cycle 17: Thinka Quest phase 3 (maze3d-replace-2d, the last phase): the 2D
 * maze is retired and Thinka Quest takes over everywhere.
 *
 *   - every lesson link that opened a 2D maze level opens that level's
 *     Quest port by its stable name, with &lesson=N; the Quest page says
 *     "← Lesson", goes back to the lesson page the child came from, marks
 *     the lesson's exercise, and its last button says "Lesson →";
 *     non-maze lesson activities (Turtle for Grade 3 in Week 6, the
 *     Grades 4-9 game building) are unchanged;
 *   - old maze.html links (any stage / unit / level, Maze Worlds levels,
 *     worlds, the maker, a custom maze, nothing at all) redirect to the
 *     matching Quest page, keeping ?lesson=;
 *   - 2D progress and stars move to the ported Quest levels once, safely:
 *     never lowering stars, idempotent, through setItem (so it syncs);
 *   - rewards, the class hub's report, the Teacher live board (where a
 *     child is, their Quest levels and stars, each section's children) and
 *     the CSV export count Thinka Quest (old 2D progress included);
 *   - the Maze Maker and Play-Swap mazes live in Thinka Quest: a made maze
 *     passes the same checker rules as every level before it can be shared,
 *     classmates' mazes come through /class/api/mazes, old Maze Worlds
 *     mazes still open (converted);
 *   - nothing links to the 2D maze any more (no game card, no Home or
 *     lesson link, no teacher link, no tests), its code and art are gone,
 *     and its level data is kept frozen outside the served files only for
 *     the porting proof;
 *   - grade tags: a port never opens below its 2D stage's grade (Grade 1
 *     never meets Repeat until, big key-and-door levels start at Grade 3+),
 *     and each lesson link's level is tagged for that lesson's grade.
 * With THINKA_SHOTS set, saves cycle17-*.png (a lesson opening its Quest
 * level, the way back to the lesson, a redirected old URL, migrated
 * progress on the world map, the Teacher live board, student drawer, Quest
 * panel and parent report with Quest progress, the Maze Maker, a friend's
 * maze in Quest, the Play-Swap shelf, the Games page without the 2D maze).
 *
 * Run: CHROME=… [THINKA_SHOTS=…] node build/test_cycle17.js
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const {spawn, spawnSync} = require('child_process');
const chrome = require('./chrome_cdp');

const REPO = path.join(__dirname, '..');
const ROOT = path.join(REPO, 'appengine');
const SHOTS = process.env.THINKA_SHOTS || '';
const W = 1366;
const H = 768;
const GL_FLAGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp',
  '.json': 'application/json', '.txt': 'text/plain', '.jpg': 'image/jpeg', '.woff2': 'font/woff2',
};

const M = require(path.join(ROOT, 'maze3d', 'levels.js'));
const L = require(path.join(ROOT, 'common', 'quest_legacy.js'));
const K = require(path.join(ROOT, 'maze3d', 'maker.js'));
const Q = require('./quest_check.js');
const P = require('./quest_ports.js');

let passed = 0;
function ok(msg) {
  passed++;
  console.log('  ✓ ' + msg);
}
function read(rel) {
  return fs.readFileSync(path.join(REPO, rel), 'utf8');
}
function stripComments(src) {
  return src.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');
}
function memoryStore(init) {
  const data = Object.assign({}, init || {});
  return {data, writes: 0, getItem(k) { return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null; },
    setItem(k, v) { this.writes++; data[k] = String(v); }};
}

// The lesson links (the plan's table): file, grade -> the 2D level it used to open.
const LESSON_LINKS = [
  ['appengine/lessons/sequence.js', 5, {1: '2d:1/sequence/1', 2: '2d:2/sequence-long/1', 3: '2d:3/repeat-collect/1', 6: '2d:1/sequence/1'}],
  ['appengine/lessons/algorithm.js', 6, {1: '2d:1/turns/1', 2: '2d:2/sequence-long/6', 4: '2d:4/if-path/1', 6: '2d:1/sequence/1'}],
  ['appengine/lessons/loops.js', 7, {1: '2d:1/turns/6', 2: '2d:2/repeat/1', 3: '2d:3/repeat-collect/1', 4: '2d:2/repeat/1'}],
];

/** Run a lesson file's mazeHref(band, grade) without a browser. */
function mazeHrefOf(rel) {
  const src = read(rel);
  const start = src.indexOf('  function mazeHref(band, grade) {');
  assert.ok(start !== -1, rel + ' has mazeHref');
  const end = src.indexOf('\n  }\n', start);
  // eslint-disable-next-line no-new-func
  return new Function(src.slice(start, end + 4) + '\nreturn mazeHref;')();
}

// ---------------------------------------------------------------------------
// Node checks

function lessonLinkChecks() {
  for (const [rel, week, grades] of LESSON_LINKS) {
    const href = mazeHrefOf(rel);
    for (const g of Object.keys(grades)) {
      const lv = L.levelFor(grades[g]);
      assert.ok(lv, grades[g] + ' has a Quest port');
      assert.strictEqual(href('foundation', Number(g)), 'maze3d.html?id=' + lv.key + '&lesson=' + week,
          rel + ' Grade ' + g + ' opens the port of ' + grades[g]);
    }
    assert.doesNotMatch(read(rel), /maze\.html/, rel + ' has no 2D maze link');
  }
  // Week 6 Grade 3 draws in Turtle: not a maze link, so it stays.
  assert.strictEqual(mazeHrefOf('appengine/lessons/algorithm.js')('foundation', 3), 'turtle.html?level=1&lesson=6');
  // The early-finisher links in the outline open Quest too.
  const outline = read('appengine/lessons/outline.js');
  for (const [ref, key] of [['2d:1/sequence/2', 'karoo-two-steps'], ['2d:1/sequence/3', 'karoo-long-walk'], ['2d:1/sequence/4', 'karoo-this-way']]) {
    assert.strictEqual(L.levelFor(ref).key, key);
    assert.match(outline, new RegExp("earlyHref: 'maze3d\\.html\\?id=" + key + "&lesson=5'"));
  }
  // The Grades 4-9 game-building lessons keep their own activities (no Quest link there).
  for (const rel of ['appengine/lessons/route.js', 'appengine/lessons/planner.js', 'appengine/lessons/tides.js', 'appengine/lessons/launch.js']) {
    assert.doesNotMatch(read(rel), /maze3d\.html|maze\.html/, rel + ' keeps its own activity');
  }
  // Every lesson link names a real level, tagged for the lesson's grade (Grades 1-3 tracks).
  for (const [rel, , grades] of LESSON_LINKS) {
    const href = mazeHrefOf(rel);
    for (const g of [1, 2, 3]) {
      const m = /id=([a-z0-9-]+)/.exec(href('foundation', g));
      if (!m) continue;
      const lv = M.byKey(m[1]);
      assert.ok(lv && lv.grades.indexOf(g) !== -1, rel + ' Grade ' + g + ': ' + m[1] + ' is tagged for Grade ' + g + ' ' + (lv && lv.grades));
    }
    void grades;
  }
  // The porting table in the plan lists the new links (and none still at the 2D maze).
  const links = P.lessonLinks();
  assert.ok(links.length >= 15 && links.every((l) => !l.old && M.byKey(l.key)), 'every lesson link opens a Quest level');
  assert.ok(P.docFresh(), 'the porting table in the plan is current');
  ok('every lesson link that opened a 2D maze level opens its Quest port (' + links.length + ' links, &lesson=N); Turtle and the Grades 4-9 building lessons are unchanged; each link\'s level is tagged for its grade');
}

function redirectChecks() {
  const inv = P.inventory().levels;
  let n = 0;
  for (const l of inv) {
    const lv = L.levelFor(l.ref);
    assert.ok(lv, l.ref + ' has a port');
    let m = /^2d:(\d+)\/([a-z-]+)\/(\d+)$/.exec(l.ref);
    if (m) {
      assert.strictEqual(L.target('?stage=' + m[1] + '&unit=' + m[2] + '&level=' + m[3] + '&lesson=6'), 'maze3d.html?id=' + lv.key + '&lesson=6', l.ref);
      assert.strictEqual(L.target('?lang=en&skin=karoo&stage=' + m[1] + '&unit=' + m[2] + '&level=' + m[3]), 'maze3d.html?id=' + lv.key, l.ref + ' (no lesson)');
    }
    m = /^worlds:(\d+)$/.exec(l.ref);
    if (m) {
      assert.strictEqual(L.target('?level=' + m[1]), 'maze3d.html?id=' + lv.key, l.ref);
      assert.strictEqual(L.target('?mwlevel=' + m[1]), 'maze3d.html?id=' + lv.key, l.ref + ' (mwlevel)');
    }
    n++;
  }
  assert.strictEqual(n, 89);
  const t = (q) => L.target(q);
  assert.strictEqual(t('?stage=2'), 'maze3d.html?id=' + L.levelFor('2d:2/sequence-long/1').key, 'a stage alone opens its first unit');
  assert.strictEqual(t('?stage=3&unit=nope&level=2'), 'maze3d.html?id=' + L.levelFor('2d:3/repeat-collect/2').key, 'an unknown unit falls back to the stage\'s first');
  assert.strictEqual(t('?stage=1&unit=turns&level=40'), 'maze3d.html?id=' + L.levelFor('2d:1/turns/1').key, 'a level past the end opens the unit\'s first');
  assert.strictEqual(t('?stage=6&unit=function-basic&level=1'), 'quest.html', 'a stage with no levels opens the map');
  assert.strictEqual(t('?world=space'), 'maze3d.html?id=' + L.levelFor('worlds:7').key);
  assert.strictEqual(t('?maker=1'), 'quest-maker.html');
  assert.strictEqual(t('?custom=maze-17'), 'maze3d.html?custom=maze-17');
  assert.strictEqual(t(''), 'quest.html');
  assert.strictEqual(t('?picker=1&lesson=5'), 'quest.html?lesson=5');
  assert.strictEqual(t('?phaser=0&level=3'), 'maze3d.html?id=' + L.levelFor('2d:1/sequence/3').key);
  const page = read('appengine/maze.html');
  assert.match(page, /quest_legacy\.js/);
  assert.match(page, /location\.replace\(to\)/);
  assert.match(page, /<noscript><meta http-equiv="refresh" content="0;url=quest\.html"><\/noscript>/);
  assert.doesNotMatch(stripComments(page), /maze-phaser|maze\/|Blockly|thinka-tutorial/);
  ok('old maze.html links redirect: all 89 2D levels (by stage/unit/level and Maze Worlds ?level=), stages, unknown units, the maker, custom mazes, and the bare page (to the map), keeping ?lesson=');
}

function migrationChecks() {
  const ref1 = L.levelFor('2d:1/sequence/1'), ref2 = L.levelFor('2d:1/turns/3'), w1 = L.levelFor('worlds:1'), d1 = L.levelFor('2d:1/debug/2');
  const store = memoryStore({
    'maze_g1_sequence1': '<xml/>', 'maze_g1_sequence1_stars': '2',
    'maze_g1_turns3': '<xml/>', 'maze_g1_turns3_stars': '3',
    'maze_g1_debug2': '<xml/>',            // done, no stars saved
    'thinka_maze_worlds_stars': JSON.stringify({1: 3, 2: 0}),
    'thinkaBestStars_maze3d': JSON.stringify({[ref1.id]: 3}),   // better already: never lowered
  });
  const r1 = L.migrate(store);
  const best = JSON.parse(store.data.thinkaBestStars_maze3d);
  assert.deepStrictEqual([store.data['maze3d' + ref1.id], store.data['maze3d' + ref2.id], store.data['maze3d' + w1.id], store.data['maze3d' + d1.id]], ['1', '1', '1', '1']);
  assert.strictEqual(store.data['maze3d' + L.levelFor('worlds:2').id], undefined, 'a Maze Worlds level with no star is not done');
  assert.deepStrictEqual([best[ref1.id], best[ref2.id], best[w1.id], best[d1.id]], [3, 3, 3, 1], 'stars move over, never lower, at least 1 for a finished level');
  assert.deepStrictEqual(r1, {levels: 4, stars: 3});
  assert.strictEqual(store.data.maze_g1_sequence1, '<xml/>', 'nothing old is removed');
  const snap = JSON.stringify(store.data), writes = store.writes;
  const r2 = L.migrate(store);
  assert.deepStrictEqual(r2, {levels: 0, stars: 0});
  assert.strictEqual(JSON.stringify(store.data), snap, 'a second run changes nothing');
  assert.strictEqual(store.writes, writes, 'and writes nothing');
  // A Quest star better than the 2D one stays; a better 2D star raises a lower Quest one.
  const s2 = memoryStore({maze_g1_turns3_stars: '3', thinkaBestStars_maze3d: JSON.stringify({[ref2.id]: 1}), ['maze3d' + ref2.id]: '1'});
  L.migrate(s2);
  assert.strictEqual(JSON.parse(s2.data.thinkaBestStars_maze3d)[ref2.id], 3);
  // Pages that show Quest progress run it (setItem, so it syncs for a signed-in child).
  for (const f of ['appengine/index/hub.js', 'appengine/maze3d/quest-map.js', 'appengine/maze3d/game.js']) {
    assert.match(read(f), /ThinkaQuestLegacy\.run\(\)/, f + ' runs the migration');
  }
  assert.doesNotMatch(read('appengine/common/quest_legacy.js'), /localStorage\[[^\]]+\]\s*=|removeItem/, 'writes only through setItem and removes nothing');
  ok('2D progress and stars move to the ported Quest levels: done flags, stars (never lowered, at least 1), Maze Worlds stars; a second run changes and writes nothing; Home, the map and the game run it');
}

function hubChecks() {
  const py = [
    'import json, sys, tempfile, os',
    'sys.path.insert(0, ' + JSON.stringify(path.join(REPO, 'build')) + ')',
    'import class_store as cs, class_api',
    'cat = class_api.load_catalog()',
    'store = cs.ClassStore(os.path.join(tempfile.mkdtemp(), "c.json"))',
    'c, _ = store.create_class("Quest Class", 2)',
    'st, _ = store.add_student(c["id"], "Amahle", "K")',
    'tok = store.sign_in(c["id"], st["id"])["token"]',
    'store.put_progress(tok, {"maze_g1_sequence1": "<xml/>", "maze_g1_sequence1_stars": "2", "maze_g1_turns3": "<xml/>",',
    '  "thinka_maze_worlds_stars": json.dumps({"1": 3}), "maze3d1": "1", "thinkaBestStars_maze3d": json.dumps({"1": 3})})',
    'rep = store.report(c["id"], cat)',
    'row = rep["students"][0]',
    'csv = store.export_csv(cat, c["id"])',
    'mz, err = cs.clean_maze({"title": "Zig 2", "rows": ["#####", "#000#", "#####"], "start": [1, 1, 1], "goal": [3, 1], "stars": [[2, 1]]})',
    'bad = cs.clean_maze({"rows": ["#X#"], "start": [0, 0, 1], "goal": [1, 0]})[1]',
    'print(json.dumps({"games": [g["id"] for g in rep["games"]], "cell": row["games"].get("quest"), "quest": row["quest"],',
    '  "extra": [g for g in row["extraGames"] if g["id"] == "quest"][0], "csv": csv.splitlines()[:2], "maze": mz, "bad": bad,',
    '  "lesson": row["lessons"].get("t1w5_exercise")}))',
  ].join('\n');
  const out = spawnSync('python3', ['-c', py], {encoding: 'utf8'});
  assert.strictEqual(out.status, 0, out.stderr);
  const r = JSON.parse(out.stdout.trim().split('\n').pop());
  assert.ok(r.games.indexOf('quest') !== -1 && r.games.indexOf('maze') === -1, 'the report lists Thinka Quest, not the 2D maze: ' + r.games);
  assert.strictEqual(r.cell, 4, 'Quest level 1 and three 2D originals count as 4 Quest levels');
  assert.strictEqual(r.quest.done, 4);
  assert.strictEqual(r.quest.total, M.LEVELS.length);
  assert.strictEqual(r.quest.stars, 3 + 2 + 1 + 3, 'stars: Quest 3, 2D 2, 2D done without stars 1, Maze Worlds 3');
  assert.deepStrictEqual(r.quest.sections.filter((s) => s.done).map((s) => s.id + ':' + s.done), ['karoo:3', 'fynbos:1']);
  assert.strictEqual(r.lesson, true, 'the old 2D Week 5 level still counts as Week 5\'s exercise');
  assert.strictEqual(r.extra.name, 'Thinka Quest');
  const head = r.csv[0].replace(/^\ufeff/, '').split(','), cells = r.csv[1].split(',');
  for (const col of ['quest', 'quest_stars', 'quest_karoo', 'quest_fynbos', 'quest_space']) assert.ok(head.indexOf(col) !== -1, 'CSV column ' + col);
  assert.ok(head.indexOf('maze') === -1, 'no 2D maze column');
  assert.strictEqual(cells[head.indexOf('quest')], '4/' + M.LEVELS.length);
  assert.strictEqual(cells[head.indexOf('quest_stars')], '9');
  assert.strictEqual(cells[head.indexOf('quest_karoo')], '3/' + M.sectionLevels('karoo').length);
  assert.deepStrictEqual(r.maze, {title: 'Zig 2', rows: ['#####', '#000#', '#####'], start: [1, 1, 1], goal: [3, 1], stars: [[2, 1]]});
  assert.ok(r.bad, 'a maze with unknown squares is refused');
  // Browser rewards and the class hub agree; the 2D maze is gone from both.
  const cat = JSON.parse(read('appengine/common/progress_catalog.json'));
  assert.deepStrictEqual(cat.games.find((g) => g.id === 'quest'), {id: 'quest', label: 'Thinka Quest', tracks: [{name: 'maze3d', levels: M.LEVELS.length}]});
  assert.ok(!cat.games.some((g) => g.id === 'maze'));
  assert.match(read('appengine/common/thinka_rewards.js'), new RegExp('var QUEST_LEVELS = ' + M.LEVELS.length + ';'));
  assert.doesNotMatch(read('appengine/common/thinka_rewards.js'), /maze_g/);
  const prog = JSON.parse(read('appengine/common/quest_progress.json'));
  assert.strictEqual(prog.levels, M.LEVELS.length);
  assert.strictEqual(Object.keys(prog.legacy).length, 89, 'every 2D level is in the class hub\'s map');
  ok('class hub: the report, the live board data and the CSV count Thinka Quest (old 2D levels and stars included; per-section columns); rewards say Thinka Quest; shared mazes are cleaned');
}

/** The checker's rules for a made level: adapt it to a level file entry. */
function checkerSays(lv) {
  const ctx = {rules: M, file: 'made', chips: null, sections: M.SECTIONS, opts: {}};
  return Q.checkLevel(Object.assign({}, lv, {id: 999, key: 'fynbos-made-check'}), ctx);
}

function makerChecks() {
  const boards = [];
  boards.push(K.blank());
  const water = K.blank();
  water.rows = ['#######', '#00.00#', '#0###0#', '#00000#', '#######'];
  boards.push(water);
  const stars = K.blank();
  stars.stars = [[3, 3], [5, 2]];
  boards.push(stars);
  const big = {id: 'b', title: 'Big', rows: ['0000000', '0#####0', '0#000#0', '0#0#0#0', '000#000'], start: [0, 4, 0], goal: [4, 2], stars: []};
  boards.push(big);
  for (const b of boards) {
    const res = K.check(b);
    assert.ok(res.ok, 'a playable board passes: ' + res.why + ' ' + res.reasons);
    const c = checkerSays(res.level);
    assert.deepStrictEqual(c.errors, [], 'the level checker agrees: ' + JSON.stringify(c));
    assert.strictEqual(res.level.par, res.blocks);
  }
  const fail = (b, why) => {
    const res = K.check(b);
    assert.ok(!res.ok, 'refused: ' + why);
    return res;
  };
  const cut = K.blank();
  cut.rows = ['#######', '#00#00#', '#0###0#', '#00#00#', '#######'];
  assert.match(fail(cut, 'no way to the flag').why, /cannot reach the flag/);
  const onFlag = K.blank();
  onFlag.goal = [1, 3];
  assert.match(fail(onFlag, 'starts on the flag').why, /Move the flag/);
  const noBot = K.blank();
  noBot.start = null;
  assert.match(fail(noBot, 'no Thinka Bot').why, /Thinka Bot/);
  const inBush = K.blank();
  inBush.goal = [0, 0];
  assert.match(fail(inBush, 'flag in a bush').why, /flag on a path/);
  // A broken board the checker would also refuse.
  const broken = K.toLevel(cut, {par: 6, solution: [{type: 'forward'}]});
  assert.ok(checkerSays(broken).errors.length, 'the level checker refuses the cut board too');
  // Old Maze Worlds Play-Swap mazes still open, converted to Quest boards.
  const W = require('./maze2d/load.js').worlds();
  const old = K.fromWorlds({id: 'maze-123', title: 'Savanna', author: 'Lebo', grid: W.BONUS_LEVELS[0].grid});
  const oldRes = K.check(old);
  assert.ok(oldRes.ok && old.keys.length === 1 && old.doors.length >= 1, 'an old Maze Worlds maze with a key and a door plays in Quest: ' + oldRes.why);
  assert.deepStrictEqual(checkerSays(oldRes.level).errors, []);
  // Pages: the maker page, the game opens custom mazes, Play-Swap links to Quest.
  assert.match(read('appengine/maze3d.html'), /maze3d\/check-core\.js[\s\S]*maze3d\/maker\.js[\s\S]*maze3d\/game\.js/);
  assert.match(read('appengine/maze3d/game.js'), /K\.check\(rec\)/, 'the game checks a made maze again before it opens');
  assert.match(read('appengine/playswap.js'), /maze3d\.html\?custom=/);
  assert.doesNotMatch(read('appengine/playswap.js'), /maze\.html/);
  assert.match(read('appengine/quest.html'), /id="qmMaker" href="quest-maker\.html"/);
  assert.match(read('build/quest_check.js'), /require\(path\.join\(APP, 'maze3d', 'check-core\.js'\)\)/, 'the checker and the maker share one rule file');
  ok('Maze Maker: a made maze passes exactly the level checker\'s rules (the checker agrees on ' + boards.length + ' boards and refuses a cut one); no way to the flag, Thinka Bot on the flag, no Thinka Bot or a flag in a bush cannot be shared; old Maze Worlds mazes convert and play');
}

function retiredChecks() {
  const served = [];
  (function walk(dir) {
    for (const name of fs.readdirSync(dir)) {
      const full = path.join(dir, name);
      const rel = path.relative(ROOT, full);
      if (/^(third-party|generated)$/.test(name) || /\/generated$/.test(rel)) continue;
      if (fs.statSync(full).isDirectory()) walk(full);
      else if (/\.(html|js|css|json)$/.test(name)) served.push(rel);
    }
  })(ROOT);
  const hits = [];
  for (const rel of served) {
    if (rel === 'maze.html' || rel === 'common/quest_legacy.js') continue;
    const text = stripComments(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    if (/(href|src)\s*=\s*["'][^"']*\bmaze\.html|['"]maze\.html|maze-phaser|ThinkaMazePhaser|mazeWorldsShell|["']maze\/|card-maze"/.test(text)) hits.push(rel);
  }
  assert.deepStrictEqual(hits, [], 'nothing served links to or loads the 2D maze');
  assert.ok(!fs.existsSync(path.join(ROOT, 'maze')) && !fs.existsSync(path.join(ROOT, 'maze-phaser.js')), 'the 2D maze code and art are gone');
  assert.ok(!fs.existsSync(path.join(ROOT, 'games', 'art', 'maze.svg')) && !fs.existsSync(path.join(ROOT, 'index', 'maze.png')));
  for (const f of ['bird', 'turtle', 'movie', 'pond-tutor', 'pond-duck']) {
    assert.match(read('appengine/' + f + '.html'), /common\/thinka-skin\.(css|js)/, f + ' keeps its skin from common/');
  }
  const make = read('Makefile');
  assert.ok(!/^maze:/m.test(make) && !/\bmaze\b(?!3d)/.test(make.split('\n').find((l) => /^games:/.test(l))), 'no 2D maze build');
  assert.doesNotMatch(make, /test_maze_levels/);
  assert.match(make, /^\tnode build\/test_cycle17\.js$/m, 'make test runs this file');
  assert.ok(!fs.existsSync(path.join(REPO, 'build', 'test_maze_levels.js')), 'the 2D maze level test is retired');
  // Its level data stays frozen outside the served files, only for the porting proof.
  assert.ok(fs.existsSync(path.join(REPO, 'build', 'maze2d', 'levels.js')) && fs.existsSync(path.join(REPO, 'build', 'maze2d', 'maze-worlds.js')));
  assert.match(read('build/maze2d/README.txt'), /never served or packed/);
  // No old 2D maze tests left driving a page that is gone.
  const tests = fs.readdirSync(__dirname).filter((n) => /^test_.*\.js$/.test(n) && n !== 'test_cycle17.js');
  const old = tests.filter((n) => /ThinkaMazePhaser|appengine\/maze\/|'\/maze\.html\?level|mwRunBtn/.test(fs.readFileSync(path.join(__dirname, n), 'utf8')));
  assert.deepStrictEqual(old, [], 'no test drives the retired 2D maze');
  // Teacher screens and Home: no 2D maze; Home's Games tile counts 19 games.
  assert.doesNotMatch(stripComments(read('appengine/live.html') + read('appengine/live.js')), /maze\.html|Maze Worlds/);
  assert.match(read('appengine/index.html'), />19 games in 4 groups</);
  assert.match(read('build/verify_offline.py'), /'quest-maker\.html'/);
  assert.doesNotMatch(read('build/verify_offline.py'), /maze-phaser/);
  ok('the 2D maze is retired: no served page links to it (only maze.html, which redirects), its code, art and level test are gone, its levels live on frozen in build/maze2d/ for the porting proof, no test drives it');
}

function gradeChecks() {
  const uses = (list, t) => (list || []).some((b) => b.type === t || uses(b.body, t) || uses(b.other, t));
  for (const lv of M.LEVELS) {
    const cond = uses(lv.solution, 'until') || uses(lv.solution, 'if') || uses(lv.solution, 'ifelse');
    if (cond) assert.ok(Math.min.apply(null, lv.grades) >= 4, lv.key + ': conditions (Repeat until, If) start at Grade 4');
    if (lv.keys && lv.par >= 10) assert.ok(Math.min.apply(null, lv.grades) >= 4, lv.key + ': a long key-and-door level starts at Grade 4');
    for (const ref of lv.ports || []) {
      const m = /^2d:(\d+)\//.exec(ref);
      if (m) assert.ok(Math.min.apply(null, lv.grades) >= Number(m[1]), lv.key + ' (' + ref + ') never opens below its 2D stage\'s grade');
    }
  }
  const g1 = M.LEVELS.filter((lv) => lv.grades.indexOf(1) !== -1);
  assert.ok(g1.every((lv) => !uses(lv.solution, 'until') && !uses(lv.solution, 'if') && !lv.keys && !lv.warps), 'Grade 1 meets no conditions, keys or warp pads');
  assert.ok(M.forGrade(M.sectionLevels('karoo'), 1).length >= 18 && M.forGrade(M.sectionLevels('firefly'), 3).length === 0, 'Grade 1 has Karoo Trails; Firefly Veld starts at Grade 4');
  assert.ok(M.sectionLevels('market').length >= 3);
  assert.ok(M.sectionLevels('space').length >= 3);
  assert.strictEqual(M.byKey('market-key-and-door').grades.join(','), '4,5,6,7,8,9');
  ok('grade tags: a port never opens below its 2D stage\'s grade; conditions from Grade 4, long key-and-door levels from Grade 4; Grade 1 has ' + g1.length + ' gentle levels; Market Lane and Space Station stay open');
}

// ---------------------------------------------------------------------------
// Browser checks

function startStatic() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const clean = (req.url || '/').split('?')[0];
      const rel = clean === '/' ? 'index.html' : decodeURIComponent(clean.replace(/^\/+/, ''));
      const full = path.join(ROOT, rel);
      if (!full.startsWith(ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404, {'Content-Type': 'text/plain'});
        res.end('Not found');
        return;
      }
      res.writeHead(200, {'Content-Type': MIME[path.extname(full)] || 'application/octet-stream'});
      fs.createReadStream(full).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({server, base: 'http://127.0.0.1:' + server.address().port}));
  });
}

function freePort() {
  return new Promise((resolve, reject) => {
    const s = http.createServer();
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
    s.on('error', reject);
  });
}

function startClassServer(port, dataDir) {
  return new Promise((resolve, reject) => {
    const proc = spawn('python3', [path.join(REPO, 'build', 'serve.py'), '--bind', '127.0.0.1', '--port', String(port),
      '--root', ROOT], {cwd: REPO, env: Object.assign({}, process.env, {PYTHONUNBUFFERED: '1', THINKA_DATA_DIR: dataDir,
      THINKA_UPDATE_API: 'http://127.0.0.1:9/none'}), stdio: ['ignore', 'pipe', 'pipe']});
    let log = '';
    const timer = setTimeout(() => { proc.kill('SIGKILL'); reject(new Error('class server did not start\n' + log)); }, 10000);
    const take = (chunk) => {
      log += chunk.toString();
      if (log.indexOf('Thinka hub:') !== -1) { clearTimeout(timer); resolve(proc); }
    };
    proc.stdout.on('data', take);
    proc.stderr.on('data', take);
    proc.on('exit', (code) => { if (code) { clearTimeout(timer); reject(new Error('class server exited ' + code + '\n' + log)); } });
  });
}

function api(port, method, urlPath, body) {
  return new Promise((resolve, reject) => {
    const data = body == null ? null : Buffer.from(JSON.stringify(body));
    const req = http.request({host: '127.0.0.1', port, method, path: urlPath,
      headers: data ? {'Content-Type': 'application/json', 'Content-Length': data.length} : {}}, (res) => {
      let text = '';
      res.on('data', (c) => { text += c; });
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(text); } catch (e) {}
        resolve({status: res.statusCode, body: json, text: text});
      });
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

async function shot(cdp, name) {
  if (!SHOTS) return;
  await chrome.evaluate(cdp, "(function(){var t=document.getElementById('thinkaBadgeToast');if(t)t.style.display='none';})()");
  await chrome.sleep(250);
  await chrome.screenshot(cdp, path.join(SHOTS, name));
}

async function seed(cdp, base, js) {
  await chrome.go(cdp, base + '/robots.txt');
  await chrome.evaluate(cdp, 'localStorage.clear(); sessionStorage.clear(); ' + (js || '') + '; 1');
}

async function waitThrough(cdp, expr, timeout) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try {
      if (await chrome.evaluate(cdp, expr)) return true;
    } catch (err) {
      // Mid-navigation; try again.
    }
    await chrome.sleep(150);
  }
  throw new Error('timed out waiting for ' + expr);
}

const QUEST_READY = 'window.ThinkaMaze3D && ThinkaMaze3D.state() && !ThinkaMaze3D.state().fly.on';

/** A lesson's last scene opens its Quest level; "← Lesson" goes back. */
async function lessonFlow(cdp, base) {
  // The Teacher has opened the coding weeks on this laptop.
  await seed(cdp, base, "localStorage.setItem('thinkaOpenWeeks', JSON.stringify([1, 2, 3, 4, 5, 6, 7, 8]))");
  await chrome.go(cdp, base + '/lesson-play.html?week=5&part=exercise&grade=1&fast=1');
  await chrome.waitFor(cdp, 'window.ThinkaPlayer && ThinkaPlayer.stepState() && ThinkaPlayer.stepState().part === "exercise"', 15000);
  for (let i = 0; i < 12 && (await chrome.evaluate(cdp, 'ThinkaPlayer.stepState().scene')) !== 'trailplay'; i++) {
    await chrome.evaluate(cdp, 'ThinkaPlayer.next(); 1');
    await chrome.sleep(250);
  }
  await chrome.waitFor(cdp, "!!document.getElementById('trPlay')", 5000);
  const play = await chrome.evaluate(cdp, "({href: document.getElementById('trPlay').getAttribute('href'), text: document.getElementById('trPlay').textContent})");
  assert.deepStrictEqual(play, {href: 'maze3d.html?id=karoo-one-step&lesson=5', text: 'Play'});
  await shot(cdp, 'cycle17-lesson-play-scene.png');
  await chrome.evaluate(cdp, "document.getElementById('trPlay').click(); 1");
  await waitThrough(cdp, "/maze3d\\.html$/.test(location.pathname) && window.ThinkaMaze3D && ThinkaMaze3D.state().key === 'karoo-one-step'", 40000);
  await chrome.evaluate(cdp, 'ThinkaMaze3D.skipFly(); 1');
  await chrome.waitFor(cdp, QUEST_READY, 10000);
  await chrome.sleep(600);
  let s = await chrome.evaluate(cdp, `({st: ThinkaMaze3D.state(), back: document.querySelector('.m3-back').textContent, href: document.querySelector('.m3-back').getAttribute('href'),
    way: document.querySelector('.m3-back').getAttribute('data-way'), sh: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth,
    live: JSON.parse(localStorage.getItem('thinkaLive') || '{}')})`);
  assert.strictEqual(s.st.lesson, 5);
  assert.deepStrictEqual([s.back, s.way], ['← Lesson', 'lesson'], 'the header says "← Lesson"');
  assert.strictEqual(s.href, 'lesson-play.html?week=5&part=exercise&grade=1&fast=1', 'back to the exact lesson page it came from');
  assert.ok(s.sh <= H && s.sw <= W, 'no scroll');
  assert.ok(s.live.week === 5 && s.live.part === 'exercise' && /Thinka Quest · Karoo Trails/.test(s.live.scene), 'the live board hears where the child is: ' + JSON.stringify(s.live));
  await shot(cdp, 'cycle17-lesson-opens-quest.png');
  // Win: the lesson's exercise is marked; the win card goes on in the section.
  await chrome.evaluate(cdp, 'ThinkaMaze3D.loadSolution(); ThinkaMaze3D.run(); 1');
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 20000);
  s = await chrome.evaluate(cdp, "({flag: localStorage.getItem('thinkaLesson_t1w5_exercise'), done: localStorage.getItem('maze3d10'), metric: JSON.parse(localStorage.getItem('thinkaMetric_t1w5_exercise') || '{}')})");
  assert.strictEqual(s.flag, '1', 'a win marks the lesson\'s exercise');
  assert.strictEqual(s.done, '1');
  assert.ok(s.metric.game === 'quest' && s.metric.level === 'karoo-one-step' && s.metric.stars >= 1, 'the exercise result for the Teacher: ' + JSON.stringify(s.metric));
  await chrome.evaluate(cdp, 'ThinkaTutorial.cancelAutoAdvance && ThinkaTutorial.cancelAutoAdvance(); 1');
  // The last level of the section: "Lesson →".
  await chrome.evaluate(cdp, "ThinkaMaze3D.selectLevel(ThinkaMaze3D.LEVELS.indexOf(ThinkaMaze3D.LEVELS.filter(function(l){return l.key==='karoo-zigzag-path';})[0])); 1");
  await chrome.sleep(400);
  await chrome.evaluate(cdp, 'ThinkaMaze3D.skipFly(); ThinkaMaze3D.loadSolution(); ThinkaMaze3D.run(); 1');
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 25000);
  await chrome.sleep(500);
  const card = await chrome.evaluate(cdp, "(function(){var b=document.querySelector('.tt-win [data-tt-action=\"next\"]');return {text: b ? b.textContent.trim() : '', final: ThinkaTutorial.autoAdvanceState().isFinal};})()");
  assert.ok(card.final && /Lesson →/.test(card.text), 'the last level\'s one button goes back to the lesson: ' + JSON.stringify(card));
  await shot(cdp, 'cycle17-lesson-final-card.png');
  await chrome.evaluate(cdp, "document.querySelector('.tt-win [data-tt-action=\"next\"]').click(); 1");
  await waitThrough(cdp, "/lesson-play\\.html$/.test(location.pathname) && /week=5/.test(location.search) && window.ThinkaPlayer && !!ThinkaPlayer.stepState()", 30000);
  await chrome.sleep(1500);
  const back = await chrome.evaluate(cdp, "({search: location.search, sh: document.documentElement.scrollHeight, text: document.body.innerText.slice(0, 400)})");
  assert.ok(back.sh <= H, 'the lesson page fits');
  await shot(cdp, 'cycle17-lesson-back.png');
  // The header link works too (from a fresh visit: back to that week's exercise).
  await chrome.go(cdp, base + '/maze3d.html?id=tidepool-sandy-stretch&lesson=7&fly=0');
  await chrome.waitFor(cdp, QUEST_READY, 30000);
  assert.strictEqual(await chrome.evaluate(cdp, "document.querySelector('.m3-back').getAttribute('href')"), 'lesson-play.html?week=7&part=exercise');
  ok('a lesson\'s last scene opens its Quest level (Play → maze3d.html?id=karoo-one-step&lesson=5); "← Lesson" returns to that lesson page; a win marks the exercise and records the result; the last level says "Lesson →" and lands back in the lesson');
}

async function redirectFlow(cdp, base) {
  await seed(cdp, base);
  await cdp.send('Page.navigate', {url: base + '/maze.html?stage=2&unit=repeat&level=1&lesson=7'});
  await waitThrough(cdp, "/maze3d\\.html$/.test(location.pathname) && window.ThinkaMaze3D && ThinkaMaze3D.state().key === 'tidepool-sandy-stretch'", 40000);
  assert.match(await chrome.evaluate(cdp, 'location.search'), /^\?id=tidepool-sandy-stretch&lesson=7/);
  await chrome.evaluate(cdp, 'ThinkaMaze3D.skipFly(); 1');
  await chrome.waitFor(cdp, QUEST_READY, 10000);
  await chrome.sleep(500);
  assert.strictEqual(await chrome.evaluate(cdp, "document.querySelector('.m3-back').textContent"), '← Lesson');
  await shot(cdp, 'cycle17-redirect-old-url.png');
  await cdp.send('Page.navigate', {url: base + '/maze.html?level=12'});
  await waitThrough(cdp, "window.ThinkaMaze3D && ThinkaMaze3D.state().key === 'market-warp-pads'", 40000);
  await cdp.send('Page.navigate', {url: base + '/maze.html'});
  await waitThrough(cdp, "/quest\\.html$/.test(location.pathname) && !!window.ThinkaQuestMap", 20000);
  await cdp.send('Page.navigate', {url: base + '/maze.html?maker=1'});
  await waitThrough(cdp, "/quest-maker\\.html$/.test(location.pathname) && !!window.ThinkaQuestMakerPage", 20000);
  ok('in the browser, old maze.html links land on their Quest level (keeping the lesson\'s way back), Maze Worlds level 12, the map and the Maze Maker');
}

async function migrationFlow(cdp, base) {
  await seed(cdp, base, "for (var i = 1; i <= 10; i++) { localStorage.setItem('maze_g1_sequence' + i, '<xml/>'); localStorage.setItem('maze_g1_sequence' + i + '_stars', String(1 + i % 3)); }" +
    "for (var j = 1; j <= 10; j++) localStorage.setItem('maze_g1_turns' + j, '<xml/>');" +
    "localStorage.setItem('maze_g2_sequence-long1', '<xml/>'); localStorage.setItem('thinka_maze_worlds_stars', JSON.stringify({1: 3, 2: 2}))");
  await chrome.go(cdp, base + '/quest.html');
  await chrome.waitFor(cdp, 'window.ThinkaQuestMap && ThinkaQuestMap.state().sections.length', 10000);
  await chrome.sleep(800);
  const s = await chrome.evaluate(cdp, '({map: ThinkaQuestMap.state(), done: Object.keys(localStorage).filter(function(k){return /^maze3d\\d+$/.test(k);}).length})');
  assert.strictEqual(s.done, 23, '20 Stage 1 levels + 1 Stage 2 level + 2 Maze Worlds levels are Quest levels now');
  const karoo = s.map.sections.find((x) => x.id === 'karoo');
  assert.strictEqual(karoo.state, 'open', 'Karoo Trails (20 of 22 done) still has two Cycle 9 levels to play');
  assert.strictEqual(s.map.next, 'karoo');
  await shot(cdp, 'cycle17-migrated-map.png');
  await chrome.go(cdp, base + '/quest.html?section=karoo');
  await chrome.waitFor(cdp, "window.ThinkaQuestMap && ThinkaQuestMap.state().view === 'section'", 10000);
  await chrome.sleep(600);
  const sec = await chrome.evaluate(cdp, 'ThinkaQuestMap.state()');
  assert.strictEqual(sec.levels.filter((l) => l.done).length, 20);
  assert.ok(sec.levels.filter((l) => l.done).every((l) => l.stars >= 1), 'every migrated level shows stars');
  assert.strictEqual(sec.nextLevel, 'karoo-walk-home', 'the next level to play is the first one not done');
  await shot(cdp, 'cycle17-migrated-section.png');
  // Reloading changes nothing.
  const before = await chrome.evaluate(cdp, "JSON.stringify(Object.keys(localStorage).sort().map(function(k){return [k, localStorage.getItem(k)];}))");
  await chrome.go(cdp, base + '/index.html');
  await chrome.waitFor(cdp, "document.getElementById('homeQuestState') && document.getElementById('homeQuestState').textContent", 10000);
  await chrome.sleep(500);
  const after = await chrome.evaluate(cdp, "JSON.stringify(Object.keys(localStorage).sort().filter(function(k){return /^maze3d|thinkaBestStars_maze3d/.test(k);}).map(function(k){return [k, localStorage.getItem(k)];}))");
  const was = JSON.stringify(JSON.parse(before).filter((p) => /^maze3d|thinkaBestStars_maze3d/.test(p[0])));
  assert.strictEqual(after, was, 'Home runs it again and nothing changes');
  ok('old 2D progress shows on the Thinka Quest map: 23 levels done with stars, Karoo Trails next at its first undone level; running it again changes nothing');
}

async function makerFlow(cdp, base) {
  await seed(cdp, base, "localStorage.setItem('thinka_playswap_mazes', JSON.stringify([{id: 'maze-77', title: 'Old Savanna', author: 'Lebo', world: 'safari', " +
    "grid: [[0,0,0,0,0,0,0,0],[0,2,1,1,1,1,3,0],[0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0]]}]))");
  await chrome.go(cdp, base + '/quest.html');
  await chrome.waitFor(cdp, "!!document.getElementById('qmMaker')", 10000);
  const btn = await chrome.evaluate(cdp, "(function(){var r=document.getElementById('qmMaker').getBoundingClientRect();return {w:r.width,h:r.height,text:document.getElementById('qmMaker').textContent.trim()};})()");
  assert.ok(btn.h >= 48 && btn.text === 'Make a maze', 'a big "Make a maze" button on the map ' + JSON.stringify(btn));
  await chrome.evaluate(cdp, "document.getElementById('qmMaker').click(); 1");
  await waitThrough(cdp, "/quest-maker\\.html$/.test(location.pathname) && window.ThinkaQuestMakerPage && document.querySelectorAll('.mk-cell').length === 35", 15000);
  let st = await chrome.evaluate(cdp, 'ThinkaQuestMakerPage.state()');
  assert.ok(st.ok && st.sh <= H, 'the starting board is ready to test, no scroll ' + JSON.stringify(st.why));
  assert.ok(st.list.indexOf('old-maze-77') !== -1, 'an old Maze Worlds Play-Swap maze is listed');
  // Build: a pond to jump, a star, turn Thinka Bot.
  await chrome.evaluate(cdp, 'ThinkaQuestMakerPage.paintAt("water", 3, 1); ThinkaQuestMakerPage.paintAt("star", 5, 3); 1');
  // Drag-paint with the real mouse: bushes along the bottom row.
  await chrome.evaluate(cdp, "document.querySelector('[data-brush=\"bush\"]').click(); 1");
  const cell = async (x, y) => chrome.evaluate(cdp, `(function(){var r=document.querySelector('.mk-cell[data-x="${x}"][data-y="${y}"]').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()`);
  const a = await cell(2, 2), b = await cell(4, 2);
  await cdp.send('Input.dispatchMouseEvent', {type: 'mousePressed', x: a.x, y: a.y, button: 'left', buttons: 1, clickCount: 1});
  await cdp.send('Input.dispatchMouseEvent', {type: 'mouseMoved', x: (a.x + b.x) / 2, y: a.y, button: 'left', buttons: 1});
  await cdp.send('Input.dispatchMouseEvent', {type: 'mouseMoved', x: b.x, y: b.y, button: 'left', buttons: 1});
  await cdp.send('Input.dispatchMouseEvent', {type: 'mouseReleased', x: b.x, y: b.y, button: 'left', buttons: 0, clickCount: 1});
  await chrome.sleep(300);
  st = await chrome.evaluate(cdp, 'ThinkaQuestMakerPage.state()');
  assert.strictEqual(st.made.rows[2], '#0###0#', 'drag-painting fills squares');
  assert.ok(st.ok, 'still playable: ' + st.why);
  await chrome.evaluate(cdp, "document.getElementById('mkTitle').value = 'Pond Jump'; document.getElementById('mkTitle').dispatchEvent(new Event('input')); 1");
  await chrome.sleep(300);
  const ui = await chrome.evaluate(cdp, `({brushOn: document.querySelector('.mk-brush.is-on').getAttribute('data-brush'), status: document.getElementById('mkStatus').textContent,
    test: document.getElementById('mkTest').disabled, share: document.getElementById('mkShare').disabled,
    big: Math.round(document.querySelector('.mk-cell').getBoundingClientRect().width), sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight})`);
  assert.ok(ui.brushOn === 'bush' && /Thinka Bot can do it!/.test(ui.status) && !ui.test && !ui.share && ui.big >= 70 && ui.sw <= W && ui.sh <= H, 'Maze Maker UI ' + JSON.stringify(ui));
  await shot(cdp, 'cycle17-maze-maker.png');
  // A blocked board: the status says so in jacaranda; Share waits.
  await chrome.evaluate(cdp, 'ThinkaQuestMakerPage.paintAt("bush", 1, 2); ThinkaQuestMakerPage.paintAt("bush", 5, 2); 1');
  await chrome.sleep(200);
  const blocked = await chrome.evaluate(cdp, "({st: ThinkaQuestMakerPage.state(), share: document.getElementById('mkShare').disabled, cls: document.getElementById('mkStatus').className, bg: getComputedStyle(document.getElementById('mkStatus')).backgroundColor})");
  assert.ok(!blocked.st.ok && blocked.share && /is-not/.test(blocked.cls) && !/rgb\(2[0-9]{2}, [0-9]{1,2}, [0-9]{1,2}\)/.test(blocked.bg), 'a blocked board cannot be shared (gentle, not red) ' + JSON.stringify(blocked));
  await shot(cdp, 'cycle17-maze-maker-blocked.png');
  await chrome.evaluate(cdp, 'ThinkaQuestMakerPage.paintAt("path", 5, 2); 1');
  // Test it in Thinka Quest.
  await chrome.evaluate(cdp, "document.getElementById('mkTest').click(); 1");
  await waitThrough(cdp, "/maze3d\\.html$/.test(location.pathname) && window.ThinkaMaze3D && ThinkaMaze3D.state().made", 40000);
  await chrome.evaluate(cdp, 'ThinkaMaze3D.skipFly(); 1');
  await chrome.waitFor(cdp, QUEST_READY, 10000);
  await chrome.sleep(500);
  let g = await chrome.evaluate(cdp, "({st: ThinkaMaze3D.state(), back: document.querySelector('.m3-back').textContent, section: document.getElementById('m3Section').textContent, pal: Array.prototype.filter.call(document.querySelectorAll('#m3Palette [data-add]'), function(b){return !b.hidden;}).map(function(b){return b.getAttribute('data-add');})})");
  assert.ok(g.st.made && g.back === '← Maze Maker' && g.section === 'Pond Jump', 'the made maze plays in Thinka Quest, under its own name ' + JSON.stringify(g));
  assert.deepStrictEqual(g.pal, ['forward', 'left', 'right', 'jump', 'pickup', 'repeat'], 'it offers the blocks the board needs');
  await chrome.evaluate(cdp, 'ThinkaMaze3D.loadSolution(); ThinkaMaze3D.run(); 1');
  await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 20000);
  await chrome.sleep(500);
  const wc = await chrome.evaluate(cdp, "(function(){var b=document.querySelector('.tt-win [data-tt-action=\"next\"]');return {text: b ? b.textContent.trim() : '', quest: Object.keys(localStorage).filter(function(k){return /^maze3d\\d+$/.test(k) || k === 'maze3d0';}).length};})()");
  assert.ok(/Maze Maker →/.test(wc.text) && wc.quest === 0, 'the win card goes back to the maker; Quest progress is untouched ' + JSON.stringify(wc));
  await chrome.evaluate(cdp, "document.querySelector('.tt-win [data-tt-action=\"next\"]').click(); 1");
  await waitThrough(cdp, "/quest-maker\\.html$/.test(location.pathname) && window.ThinkaQuestMakerPage && ThinkaQuestMakerPage.state().made.rows[1] === '#00.00#'", 15000);
  // Share: it shows in Friends' mazes and on the Play-Swap page.
  await chrome.evaluate(cdp, "document.getElementById('mkShare').click(); 1");
  await chrome.waitFor(cdp, 'ThinkaQuestMakerPage.state().shared', 5000);
  await chrome.sleep(300);
  const list = await chrome.evaluate(cdp, "Array.prototype.map.call(document.querySelectorAll('.mk-item strong'), function(e){return e.textContent;})");
  assert.ok(list.indexOf('Pond Jump') !== -1 && list.indexOf('Old Savanna') !== -1, 'Friends\' mazes lists the shared and the old maze: ' + list);
  await shot(cdp, 'cycle17-maze-maker-shared.png');
  // A friend opens the old Maze Worlds maze (by its old maze.html?custom= link).
  await cdp.send('Page.navigate', {url: base + '/maze.html?custom=maze-77'});
  await waitThrough(cdp, "window.ThinkaMaze3D && ThinkaMaze3D.state().made", 40000);
  await chrome.evaluate(cdp, 'ThinkaMaze3D.skipFly(); 1');
  await chrome.waitFor(cdp, QUEST_READY, 10000);
  await chrome.sleep(600);
  g = await chrome.evaluate(cdp, "({story: document.getElementById('m3Story').textContent, title: document.getElementById('m3LevelChip').textContent})");
  assert.ok(/Lebo made this maze/.test(g.story) && /Old Savanna/.test(g.title), 'a friend\'s old maze opens in Quest ' + JSON.stringify(g));
  await shot(cdp, 'cycle17-friend-maze-in-quest.png');
  await chrome.go(cdp, base + '/playswap.html');
  await chrome.waitFor(cdp, "window.ThinkaPlaySwap && document.getElementById('psMazesShelf').textContent.indexOf('Pond Jump') !== -1", 10000);
  await shot(cdp, 'cycle17-playswap-shelf.png');
  ok('Maze Maker in Thinka Quest: a big "Make a maze" button on the map, tap and drag to paint, the status says whether Thinka Bot can do it, Test plays it in Quest (its own progress), Share lists it for friends and on Play-Swap, old Maze Worlds mazes open from their old links');
}

/** Two children in a class on Start Class; the Teacher's live board, drawer, Quest panel, report and CSV. */
async function teacherFlow(cdp) {
  const port = await freePort();
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'thinka-c17-'));
  const proc = await startClassServer(port, dataDir);
  const base = 'http://127.0.0.1:' + port;
  try {
    const cls = (await api(port, 'POST', '/class/api/classes', {name: 'Quest Class', grade: 2})).body.class;
    const add = async (first) => {
      await api(port, 'POST', '/class/api/classes/' + cls.id + '/students', {firstName: first, surnameInitial: 'K', grade: 2});
      const list = (await api(port, 'GET', '/class/api/classes/' + cls.id + '/students')).body.students;
      const st = list.find((s) => s.firstName === first);
      return (await api(port, 'POST', '/class/api/signin', {classId: cls.id, studentId: st.id})).body;
    };
    const amahle = await add('Amahle');
    const thabo = await add('Thabo');
    // Amahle played the 2D maze last term (old keys) and some Quest levels.
    await api(port, 'PUT', '/class/api/progress', {token: amahle.token, changes: {
      'maze_g1_sequence1': '<xml/>', 'maze_g1_sequence1_stars': '3', 'maze_g1_sequence2': '<xml/>', 'maze_g1_turns1': '<xml/>',
      'maze_g2_sequence-long1': '<xml/>', 'maze3d1': '1', 'thinkaBestStars_maze3d': JSON.stringify({1: 2})}});
    // Shared mazes reach classmates only.
    let r = await api(port, 'POST', '/class/api/mazes', {token: thabo.token, maze: {title: 'Thabo Zig', rows: ['#######', '#00000#', '#0###0#', '#00000#', '#######'], start: [1, 3, 1], goal: [5, 1], stars: []}});
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    r = await api(port, 'GET', '/class/api/mazes?token=' + encodeURIComponent(amahle.token));
    assert.ok(r.body.mazes.length === 1 && r.body.mazes[0].author.indexOf('Thabo') === 0, 'Amahle sees Thabo\'s maze ' + JSON.stringify(r.body));
    assert.strictEqual((await api(port, 'GET', '/class/api/mazes?token=nope')).status, 401);
    assert.strictEqual((await api(port, 'POST', '/class/api/mazes', {token: thabo.token, maze: {rows: ['#?#']}})).status, 400);

    // Thabo plays Thinka Quest on his laptop: signed in, the live board hears it.
    const session = (who) => JSON.stringify(JSON.stringify({token: who.token, studentId: who.student.id, classId: cls.id,
      displayName: who.student.displayName, firstName: who.student.firstName, grade: 2}));
    await chrome.go(cdp, base + '/robots.txt');
    await chrome.evaluate(cdp, 'localStorage.clear(); sessionStorage.clear(); localStorage.setItem("thinkaStudentSession", ' + session(thabo) + '); 1');
    await chrome.go(cdp, base + '/maze3d.html?id=karoo-two-steps&fly=0');
    await chrome.waitFor(cdp, QUEST_READY, 30000);
    // Three runs that do not reach the flag yet.
    await chrome.evaluate(cdp, 'ThinkaMaze3D.setProgram([{type: "left"}]); 1');
    for (let i = 0; i < 3; i++) {
      await chrome.evaluate(cdp, 'ThinkaMaze3D.run(); 1');
      await chrome.waitFor(cdp, '!ThinkaMaze3D.state().running', 15000);
      await chrome.sleep(300);
    }
    assert.strictEqual(await chrome.evaluate(cdp, "JSON.parse(localStorage.getItem('thinkaLive')).stuckCount"), 3);
    await chrome.sleep(3500);
    // Amahle opens a friend's maze from the class (it came from another laptop).
    await chrome.go(cdp, base + '/robots.txt');
    await chrome.evaluate(cdp, 'localStorage.clear(); sessionStorage.clear(); localStorage.setItem("thinkaStudentSession", ' + session(amahle) + '); 1');
    await chrome.go(cdp, base + '/quest-maker.html');
    await chrome.waitFor(cdp, "window.ThinkaQuestMakerPage && Array.prototype.some.call(document.querySelectorAll('.mk-item strong'), function(e){return e.textContent === 'Thabo Zig';})", 10000);
    const friend = await chrome.evaluate(cdp, "Array.prototype.filter.call(document.querySelectorAll('.mk-item'), function(e){return /Thabo Zig/.test(e.textContent);})[0].querySelector('.mk-play').getAttribute('href')");
    await chrome.go(cdp, base + '/' + friend);
    await chrome.waitFor(cdp, 'window.ThinkaMaze3D && ThinkaMaze3D.state().made', 30000);
    // Amahle's laptop moves her old progress to Quest (it syncs to the class hub).
    await chrome.go(cdp, base + '/quest.html');
    await chrome.waitFor(cdp, 'window.ThinkaQuestMap', 10000);
    await chrome.sleep(4000);
    const synced = (await api(port, 'GET', '/class/api/progress?token=' + encodeURIComponent(amahle.token))).body;
    const prog = synced.progress || synced;
    assert.strictEqual(prog['maze3d' + L.levelFor('2d:1/sequence/1').id], '1', 'the migrated Quest progress reached the class hub');

    // The Teacher Dashboard.
    await chrome.go(cdp, base + '/robots.txt');
    await chrome.evaluate(cdp, "localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('thinkaTeacherDash', '1'); 1");
    await chrome.go(cdp, base + '/live.html');
    await chrome.waitFor(cdp, "document.querySelectorAll('.live-kid').length === 2", 15000);
    await chrome.sleep(800);
    const board = await chrome.evaluate(cdp, "Array.prototype.map.call(document.querySelectorAll('.live-kid'), function(c){return c.querySelector('strong').textContent + ' | ' + c.querySelector('.live-kid-st').textContent + c.querySelector('.live-kid-loc').textContent;})");
    const thaboRow = board.find((b) => /^Thabo/.test(b));
    assert.ok(/Thinka Quest · Karoo Trails/.test(thaboRow), 'the live board shows where Thabo is in Thinka Quest: ' + board);
    assert.ok(/Needs help/.test(thaboRow), 'three runs that did not reach the flag make "Needs help": ' + thaboRow);
    await shot(cdp, 'cycle17-teacher-live-board.png');
    await chrome.evaluate(cdp, "Array.prototype.filter.call(document.querySelectorAll('.live-kid'), function(c){return /Amahle/.test(c.textContent);})[0].click(); 1");
    await chrome.waitFor(cdp, "!document.getElementById('liveDrawer').hidden && !document.getElementById('liveDrawerQuestSec').hidden", 5000);
    const drawer = await chrome.evaluate(cdp, "({line: document.getElementById('liveDrawerQuest').textContent, secs: document.getElementById('liveDrawerQuestSections').textContent, sh: document.documentElement.scrollHeight})");
    assert.match(drawer.line, new RegExp('^5 of ' + M.LEVELS.length + ' levels done · \\d+ stars$'), 'drawer: Quest levels and stars ' + JSON.stringify(drawer));
    assert.match(drawer.secs, new RegExp('Karoo Trails 4 of ' + M.sectionLevels('karoo').length + ' · Fynbos Garden 1 of ' + M.sectionLevels('fynbos').length));
    await shot(cdp, 'cycle17-teacher-drawer.png');
    await chrome.evaluate(cdp, "document.getElementById('liveDrawerClose').click(); document.getElementById('liveTabActivities').click(); document.getElementById('liveQuest').click(); 1");
    await chrome.waitFor(cdp, "!document.getElementById('liveQuestPanel').hidden && document.querySelector('.live-quest-card[data-section=karoo] .live-quest-kids b')", 8000);
    const panel = await chrome.evaluate(cdp, "({karoo: document.querySelector('.live-quest-card[data-section=karoo] .live-quest-kids').textContent, fynbos: document.querySelector('.live-quest-card[data-section=fynbos] .live-quest-kids').textContent, head: document.querySelector('.live-quest-head').textContent, sh: document.documentElement.scrollHeight})");
    assert.ok(/^1 playing · 4 levels done$/.test(panel.karoo) && /^1 playing · 1 level done$/.test(panel.fynbos) && /Children/.test(panel.head), 'the Quest panel shows each section\'s children ' + JSON.stringify(panel));
    assert.ok(panel.sh <= H, 'the panel fits');
    await shot(cdp, 'cycle17-teacher-quest-panel.png');
    // The CSV and the parent report.
    const csv = await api(port, 'GET', '/class/api/export.csv?classId=' + cls.id);
    const lines = csv.text.replace(/^\ufeff/, '').trim().split('\n');
    const head = lines[0].split(',');
    const amRow = lines.find((l) => /Amahle/.test(l)).split(',');
    assert.strictEqual(amRow[head.indexOf('quest')], '5/' + M.LEVELS.length);
    assert.strictEqual(amRow[head.indexOf('quest_karoo')], '4/' + M.sectionLevels('karoo').length);
    assert.ok(Number(amRow[head.indexOf('quest_stars')]) >= 5, 'CSV Quest stars');
    await chrome.go(cdp, base + '/report.html?class=' + cls.id);
    await chrome.waitFor(cdp, "document.querySelectorAll('.report-game[data-game=quest]').length >= 1", 10000);
    const rep = await chrome.evaluate(cdp, "document.querySelector('.report-game[data-game=quest]').textContent");
    assert.match(rep, /Thinka Quest: \d of 3 stars, 5 of 123 levels finished\.$/);
    await chrome.evaluate(cdp, "document.querySelector('.report-game[data-game=quest]').scrollIntoView({block: 'center'}); 1");
    await shot(cdp, 'cycle17-teacher-report.png');
    ok('Teacher: the live board shows a child in Thinka Quest (section and level; "Needs help" after runs that did not work); the drawer lists Quest levels, stars and sections (old 2D levels included); the Quest panel shows children per section; the CSV and the parent report say Thinka Quest; classmates\' shared mazes travel through the class hub');
  } finally {
    proc.kill('SIGTERM');
    fs.rmSync(dataDir, {recursive: true, force: true});
  }
}

async function gamesPage(cdp, base) {
  await seed(cdp, base, "localStorage.setItem('thinkaLesson_t1w1_explainer','1');localStorage.setItem('thinkaLesson_t1w1_exercise','1')");
  await chrome.go(cdp, base + '/games.html?cat=logic');
  await chrome.waitFor(cdp, "document.body.getAttribute('data-hub') && document.body.getAttribute('data-hub') !== 'locked'", 10000);
  await chrome.sleep(700);
  const g = await chrome.evaluate(cdp, "({maze: !!document.getElementById('card-maze'), links: Array.prototype.filter.call(document.querySelectorAll('a[href]'), function(a){return /maze\\.html/.test(a.getAttribute('href'));}).length, cards: document.querySelectorAll('.gm-card').length, logic: Array.prototype.map.call(document.querySelectorAll('#cat-logic .gm-card'), function(c){return c.getAttribute('data-app');})})");
  assert.deepStrictEqual(g, {maze: false, links: 0, cards: 19, logic: ['laservault', 'codebreaker', 'trafficboss', 'pixelpet']});
  await shot(cdp, 'cycle17-games-page.png');
  await chrome.go(cdp, base + '/index.html');
  await chrome.waitFor(cdp, "document.getElementById('homeGamesState')", 10000);
  await chrome.sleep(500);
  const home = await chrome.evaluate(cdp, "({state: document.getElementById('homeGamesState').textContent, maze: Array.prototype.some.call(document.querySelectorAll('a[href], img[src]'), function(a){return /maze\\.(html|svg)/.test(a.getAttribute('href') || a.getAttribute('src'));}), sh: document.documentElement.scrollHeight})");
  assert.deepStrictEqual([home.state, home.maze], ['19 games in 4 groups', false]);
  ok('the Games page has 19 games and no 2D maze card or link; Home says "19 games in 4 groups" and shows no 2D maze');
}

async function main() {
  console.log('Cycle 17: Thinka Quest phase 3 (lessons, old links, progress, Teacher reports and the Maze Maker move to Quest; the 2D maze is retired)');
  lessonLinkChecks();
  redirectChecks();
  migrationChecks();
  hubChecks();
  makerChecks();
  retiredChecks();
  gradeChecks();
  const {server, base} = await startStatic();
  let browser = null;
  try {
    browser = await chrome.launchChrome(W, H, GL_FLAGS);
    const cdp = browser.cdp;
    const errors = [], requests = [];
    cdp.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.method === 'Runtime.exceptionThrown') {
        errors.push(String((msg.params.exceptionDetails.exception || {}).description || msg.params.exceptionDetails.text).slice(0, 300));
      } else if (msg.method === 'Network.requestWillBeSent') {
        requests.push(msg.params.request.url);
      }
    });
    await cdp.send('Network.enable');
    await lessonFlow(cdp, base);
    await redirectFlow(cdp, base);
    await migrationFlow(cdp, base);
    await makerFlow(cdp, base);
    await gamesPage(cdp, base);
    await teacherFlow(cdp);
    const outside = requests.filter((u) => !/^(http:\/\/127\.0\.0\.1|data:|file:|blob:|about:)/.test(u));
    assert.deepStrictEqual(outside, [], 'no requests leave the laptop');
    const real = errors.filter((e) => !/class\/api|Failed to load resource/.test(e));
    assert.deepStrictEqual(real, [], 'no page errors');
    ok('no page errors, no requests off the laptop');
  } finally {
    if (browser) await browser.close();
    server.close();
  }
  console.log('Cycle 17 checks passed (' + passed + ').');
}

main().catch((err) => {
  console.error(err && err.stack ? err.stack : err);
  process.exit(1);
});
