#!/usr/bin/env node
/**
 * Thinka Quest level packer (`make quest-levels`, also run by `make games`).
 *
 * Levels are written as plain text, one file per section (quest/<id>.txt),
 * with the section list in quest/sections.txt. This script packs them into
 * appengine/maze3d/quest-data.js, a plain script the game page loads, so
 * the levels work offline with no server and no file reads at run time.
 * The packed file is tracked; `make test-quest` fails if it is stale.
 *
 *   node build/pack_quest.js           write appengine/maze3d/quest-data.js
 *   node build/pack_quest.js --check   exit 1 if the packed file is stale
 *
 * The format is described in docs/plans/thinka-quest-levels.md. In short:
 *
 *   level 12 karoo-two-steps          number (progress key maze3d12, never
 *     title: Two steps                reused) and a stable name (?id=...)
 *     grades: 1-3
 *     lessons: t1w5
 *     concepts: sequencing
 *     mission: 🏁 Walk to the flag
 *     blocks: forward
 *     par: 2
 *     solution: F F
 *     map:
 *       #### | ....               ground | things, row 0 is the far side
 *       000# | >.F.
 *
 * Programs (solution, starter): F L R J P B W Z, N[ ... ] Repeat N times,
 * U[ ... ] Repeat until the flag, ?L[ ... ] / ?A[ ... ] / ?R[ ... ] If
 * there is a path left / ahead / right, and ?A[ ... | ... ] If ... else.
 * Things (Cycle 16): K key, D door (locked until the key), 1 1 and 2 2
 * warp pads (each pair takes Thinka Bot from one pad to the other).
 * Cycle 20: E foe, A bubble pickup; foes: lists each path; W Wait, Z Freeze.
 * Cycle 25: O pop orb; Q Pop.
 *
 * This file only checks the text format (and says which line is wrong).
 * Whether a level can be won is build/quest_check.js's job.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const REPO = path.join(__dirname, '..');
const SRC = path.join(REPO, 'quest');
const OUT = path.join(REPO, 'appengine', 'maze3d', 'quest-data.js');
// Cycle 17: what the class hub (build/class_store.py) needs to count Thinka
// Quest progress on the live board, reports and CSV: the level numbers per
// section, and the retired 2D maze keys each ported level replaces.
const PROGRESS_OUT = path.join(REPO, 'appengine', 'common', 'quest_progress.json');

const SECTION_FIELDS = new Set(['name', 'concept', 'look', 'lessons', 'status', 'planned', 'sources', 'type']);
const LEVEL_FIELDS = new Set(['title', 'concept', 'grades', 'lessons', 'concepts', 'challenge', 'type', 'mission',
  'story', 'blocks', 'new', 'par', 'solution', 'starter', 'bugs', 'home', 'goal', 'ports', 'hints', 'map', 'nest', 'foes']);
const STATUSES = ['built', 'started', 'planned'];
const TOKENS = {F: 'forward', L: 'left', R: 'right', J: 'jump', P: 'pickup', B: 'press', W: 'wait', Z: 'freeze', Q: 'pop'};
const NAMES = new Set(Object.keys(TOKENS).map((k) => TOKENS[k]));
const DIRS = {'^': 0, '>': 1, 'v': 2, '<': 3};

/** "1-3" or "1, 2, 5" -> [1, 2, 3]. */
function numberList(text, err) {
  const out = [];
  for (const part of String(text).split(/[\s,]+/).filter(Boolean)) {
    const m = /^(\d+)(?:-(\d+))?$/.exec(part);
    if (!m) { err('"' + part + '" is not a grade (use 1-3 or 1, 2, 3)'); continue; }
    const a = Number(m[1]), b = m[2] ? Number(m[2]) : a;
    for (let g = a; g <= b; g++) if (out.indexOf(g) === -1) out.push(g);
  }
  return out.sort((x, y) => x - y);
}

function words(text) { return String(text || '').split(/[\s,]+/).filter(Boolean); }

/**
 * A program in short form: F L R J P B (or the block names), N[ ... ] for
 * "Repeat N times", U[ ... ] for "Repeat until the flag", ?L[ ... ],
 * ?A[ ... ], ?R[ ... ] for "If there is a path left / ahead / right" and
 * ?A[ ... | ... ] for If ... else. "F F 3[F R] U[F ?L[L]]" -> block objects.
 */
const SIDE_OF = {L: 'left', A: 'ahead', R: 'right'};
function parseProgram(text, err) {
  const toks = String(text).replace(/\[/g, ' [ ').replace(/\]/g, ' ] ').replace(/\|/g, ' | ').split(/\s+/).filter(Boolean);
  let i = 0;
  // Returns {list, other}: other is the "else" list when a "|" was met.
  function list(inside, canElse) {
    const out = [];
    let other = null;
    let cur = out;
    while (i < toks.length) {
      const t = toks[i];
      if (t === ']') {
        if (!inside) err('a "]" with no "[" before it');
        i++;
        return {list: out, other: other};
      }
      if (t === '|') {
        i++;
        if (!canElse || other) err('a "|" (else) only goes once inside ?A[ ... | ... ]');
        else { other = []; cur = other; }
        continue;
      }
      if (/^\d+$/.test(t) && toks[i + 1] === '[') {
        i += 2;
        cur.push({type: 'repeat', count: Number(t), body: list(true, false).list});
        continue;
      }
      if (t === 'U' && toks[i + 1] === '[') {
        i += 2;
        cur.push({type: 'until', body: list(true, false).list});
        continue;
      }
      const cond = /^\?([LAR])$/.exec(t);
      if (cond && toks[i + 1] === '[') {
        i += 2;
        const got = list(true, true);
        if (got.other) cur.push({type: 'ifelse', side: SIDE_OF[cond[1]], body: got.list, other: got.other});
        else cur.push({type: 'if', side: SIDE_OF[cond[1]], body: got.list});
        continue;
      }
      i++;
      const type = TOKENS[t] || (NAMES.has(t) ? t : null);
      if (!type) { err('"' + t + '" is not a block (use F L R J P B W Z Q, N[ ... ] Repeat, U[ ... ] until, ?L[ ... ] If)'); continue; }
      cur.push({type: type});
    }
    if (inside) err('a "[" with no "]"');
    return {list: out, other: other};
  }
  return list(false, false).list;
}

/** Read one text file into blocks: {kind, args, line, fields: {name: {value, line, lines}}}. */
function readBlocks(file, kinds, errors) {
  const rel = path.relative(REPO, file).indexOf('..') === 0 ? path.basename(file) : path.relative(REPO, file);
  const text = fs.readFileSync(file, 'utf8');
  const blocks = [];
  let cur = null, field = null;
  text.split(/\r?\n/).forEach((raw, n) => {
    const line = n + 1;
    const err = (why) => errors.push(rel + ':' + line + ': ' + why);
    if (/^#/.test(raw) || !raw.trim()) return;
    const head = /^(\w+)\s+(.*)$/.exec(raw);
    if (head && kinds.indexOf(head[1]) !== -1 && !/^\s/.test(raw)) {
      cur = {kind: head[1], args: words(head[2]), line: line, file: rel, fields: {}};
      blocks.push(cur);
      field = null;
      return;
    }
    if (!cur) { err('expected "' + kinds.join('" or "') + '" to start a block'); return; }
    const kv = /^\s+([a-z]+):\s*(.*)$/.exec(raw);
    if (kv && !(field && field.multi && /^\s+-\s/.test(raw))) {
      if (cur.fields[kv[1]]) err('"' + kv[1] + '" is given twice');
      field = {value: kv[2].trim(), line: line, lines: [], multi: !kv[2].trim()};
      cur.fields[kv[1]] = field;
      return;
    }
    if (field && field.multi) { field.lines.push({text: raw.trim(), line: line}); return; }
    err('cannot read this line (fields look like "  name: value")');
  });
  return blocks;
}

/** The map: rows of "ground | things". Returns the level's map fields. */
function parseMap(rows, err) {
  const out = {map: [], stars: [], rocks: [], bridge: [], keys: [], doors: [], pads: {}, foeStarts: [], bubbles: [], orbs: []};
  let width = -1;
  rows.forEach((r, y) => {
    const e = (why) => err(why, r.line);
    const parts = r.text.split('|').map((s) => s.trim());
    if (parts.length !== 2) { e('a map row is "ground | things" (one "|" in the middle)'); return; }
    const [ground, things] = parts;
    if (ground.length !== things.length) e('ground is ' + ground.length + ' squares wide but things is ' + things.length);
    if (width === -1) width = ground.length;
    else if (ground.length !== width) e('this row is ' + ground.length + ' squares wide, the first row is ' + width);
    let row = '';
    for (let x = 0; x < ground.length; x++) {
      const g = ground.charAt(x), t = things.charAt(x) || '.';
      if (g === '=') { row += '.'; out.bridge.push([x, y]); }
      else if ('.#01234'.indexOf(g) !== -1) row += g;
      else { e('unknown ground "' + g + '" (known: . water, # bush, 0-4 path height, = bridge)'); row += g; }
      if (t === '.') continue;
      if (DIRS[t] != null) {
        if (out.start) e('two Thinka Bot starts');
        out.start = [x, y, DIRS[t]];
      } else if (t === 'F') {
        if (out.goal) e('two flags');
        out.goal = [x, y];
      } else if (t === '*') out.stars.push([x, y]);
      else if (t === 'R') out.rocks.push([x, y]);
      else if (t === 'B') {
        if (out.switchAt) e('two buttons');
        out.switchAt = [x, y];
      } else if (t === 'K') out.keys.push([x, y]);
      else if (t === 'D') out.doors.push([x, y]);
      else if (t === '1' || t === '2') (out.pads[t] = out.pads[t] || []).push([x, y]);
      else if (t === 'E') out.foeStarts.push([x, y]);
      else if (t === 'A') out.bubbles.push([x, y]);
      else if (t === 'O') out.orbs.push([x, y]);
      else e('unknown thing "' + t + '" (known: > < ^ v Thinka Bot, F flag, * star, R rock, B button, K key, D door, 1 2 warp pads, E foe, A bubble, O pop)');
    }
    out.map.push(row);
  });
  out.warps = [];
  for (const k of Object.keys(out.pads).sort()) {
    if (out.pads[k].length !== 2) err('warp pads come in pairs: ' + out.pads[k].length + ' pad' + (out.pads[k].length === 1 ? '' : 's') + ' marked "' + k + '"', rows[0] && rows[0].line);
    else out.warps.push(out.pads[k]);
  }
  return out;
}

function parseSections(errors, src) {
  const file = path.join(src, 'sections.txt');
  const out = [];
  for (const b of readBlocks(file, ['section'], errors)) {
    const err = (why, line) => errors.push(b.file + ':' + (line || b.line) + ': ' + why);
    const id = b.args[0];
    if (!/^[a-z][a-z0-9]*$/.test(id || '')) err('a section id is one lower-case word (got "' + id + '")');
    for (const k of Object.keys(b.fields)) if (!SECTION_FIELDS.has(k)) err('unknown section field "' + k + '"', b.fields[k].line);
    const f = (k) => b.fields[k] ? b.fields[k].value : '';
    const status = f('status') || 'planned';
    if (STATUSES.indexOf(status) === -1) err('status must be ' + STATUSES.join(', '));
    if (!f('name')) err('a section needs a name');
    if (!f('concept')) err('a section needs a concept');
    out.push({id: id, name: f('name'), concept: f('concept'), look: f('look') || id, lessons: words(f('lessons')),
      status: status, planned: Number(f('planned')) || 0, sources: f('sources'), type: f('type') || 'grid3d', levels: []});
  }
  return out;
}

function parseLevels(section, errors, src) {
  const file = path.join(src, section.id + '.txt');
  if (!fs.existsSync(file)) return [];
  const out = [];
  for (const b of readBlocks(file, ['level'], errors)) {
    const err = (why, line) => errors.push(b.file + ':' + (line || b.line) + ': ' + why);
    const num = Number(b.args[0]);
    const key = b.args[1];
    if (!Number.isInteger(num) || num < 1) err('a level starts "level <number> <name>" (number missing)');
    if (!/^[a-z][a-z0-9-]*$/.test(key || '')) err('the level name is lower-case words with dashes, like karoo-two-steps');
    else if (key.indexOf(section.id + '-') !== 0) err('the level name starts with its section, like ' + section.id + '-…');
    if (b.args.length !== 2) err('a level starts "level <number> <name>"');
    for (const k of Object.keys(b.fields)) if (!LEVEL_FIELDS.has(k)) err('unknown level field "' + k + '" (typo?)', b.fields[k].line);
    const F = b.fields;
    const v = (k) => F[k] ? F[k].value : '';
    const at = (k) => (why) => err(why, F[k] && F[k].line);
    const lv = {id: num, key: key, title: v('title'), theme: section.id, mapType: v('type') || section.type,
      challenge: v('challenge') || 'build'};
    lv.concept = v('concept') || section.concept;
    lv.grades = F.grades ? numberList(v('grades'), at('grades')) : [];
    lv.lessons = words(v('lessons'));
    lv.concepts = words(v('concepts'));
    if (F.ports) lv.ports = words(v('ports'));
    const mission = /^(\S+)\s+(.+)$/.exec(v('mission'));
    if (!mission) at('mission')('mission is "<icon> <one short line>"');
    else lv.mission = [mission[1], mission[2]];
    if (F.story) lv.story = v('story');
    lv.palette = words(v('blocks'));
    if (F.new) lv.newBlock = v('new');
    if (F.par) lv.par = Number(v('par'));
    if (F.solution) lv.solution = parseProgram(v('solution'), at('solution'));
    if (F.starter) lv.starter = parseProgram(v('starter'), at('starter'));
    if (lv.challenge === 'debug') lv.debug = true;
    if (F.bugs) lv.bugs = Number(v('bugs'));
    if (F.home) lv.home = v('home') === 'yes';
    if (F.nest) {
      if (v('nest') !== 'yes') at('nest')('nest is only "yes" (loops may go inside loops)');
      else lv.nest = true;
    }
    if (F.foes) {
      lv.foes = [];
      const lines = F.foes.multi ? F.foes.lines : [{text: v('foes'), line: F.foes.line}];
      lines.forEach((h) => {
        const raw = String(h.text || '').replace(/^-\s+/, '').trim();
        if (!raw) return;
        const parts = raw.split(/\s+/);
        const kind = /^[a-z]+$/.test(parts[0]) ? parts.shift() : 'puff';
        const path = [];
        parts.forEach((p) => {
          const m = /^(\d+),(\d+)$/.exec(p);
          if (!m) err('a foe path square is "x,y" (got "' + p + '")', h.line);
          else path.push([Number(m[1]), Number(m[2])]);
        });
        if (path.length < 2) err('a foe needs a path of at least two squares', h.line);
        lv.foes.push({kind: kind, path: path});
      });
    }
    if (F.hints) {
      lv.hints = F.hints.lines.map((h) => {
        const m = /^-\s+(?:\[([a-z]+)\]\s+)?(.+)$/.exec(h.text);
        if (!m) { err('a hint line is "- text" or "- [block] text"', h.line); return ''; }
        return m[1] ? {say: m[2], glow: m[1]} : m[2];
      });
    }
    if (lv.mapType === 'grid3d') {
      if (!F.map || !F.map.lines.length) err('a grid3d level needs a map');
      else {
        const m = parseMap(F.map.lines, err);
        lv.map = m.map;
        if (m.start) lv.start = m.start;
        else err('the map has no Thinka Bot (> < ^ v)', F.map.line);
        if (v('goal') === 'start') {
          if (m.goal) err('goal: start, but the map also has a flag', F.goal.line);
          if (m.start) lv.goal = [m.start[0], m.start[1]];
        } else if (F.goal) at('goal')('goal is only "start" (the flag sits where Thinka Bot starts)');
        else if (m.goal) lv.goal = m.goal;
        else err('the map has no flag (F)', F.map.line);
        if (m.stars.length) lv.stars = m.stars;
        if (m.rocks.length) lv.rocks = m.rocks;
        if (m.switchAt) lv.switchAt = m.switchAt;
        if (m.bridge.length) lv.bridge = m.bridge;
        if (m.keys.length) lv.keys = m.keys;
        if (m.doors.length) lv.doors = m.doors;
        if (m.warps.length) lv.warps = m.warps;
        if (m.bubbles.length) lv.bubbles = m.bubbles;
        if (m.orbs.length) lv.orbs = m.orbs;
        if ((m.foeStarts.length || (lv.foes && lv.foes.length)) && !(lv.foes && lv.foes.length)) {
          err('foes on the map need a foes: path', F.map.line);
        }
        if (lv.foes && m.foeStarts.length && lv.foes.length !== m.foeStarts.length) {
          err('the map has ' + m.foeStarts.length + ' foes (E) but foes: lists ' + lv.foes.length, F.map.line);
        }
        (lv.foes || []).forEach((f, i) => {
          const s = m.foeStarts[i];
          if (s && (f.path[0][0] !== s[0] || f.path[0][1] !== s[1])) {
            err('foe ' + (i + 1) + ' starts at ' + f.path[0].join(',') + ' but the map E is at ' + s.join(','), F.map.line);
          }
        });
      }
    } else if (lv.mapType === 'platform2d') {
      if (!F.map || !F.map.lines.length) err('a platform2d level needs a map');
      else {
        const rows = F.map.lines.map((r) => r.text.replace(/\s+/g, ''));
        const width = rows[0].length;
        lv.map = [];
        lv.stars = [];
        lv.bubbles = [];
        lv.orbs = [];
        const foeStarts = [];
        rows.forEach((row, y) => {
          if (row.length !== width) err('this row is ' + row.length + ' squares wide, the first row is ' + width, F.map.lines[y].line);
          let clean = '';
          for (let x = 0; x < row.length; x++) {
            const t = row.charAt(x);
            if (t === '#' || t === '.') clean += t === '#' ? '#' : '.';
            else if (t === '>' || t === '<') {
              if (lv.start) err('two Thinka Bot starts', F.map.lines[y].line);
              lv.start = [x, y, t === '>' ? 1 : 3];
              clean += '.';
            } else if (t === 'F') {
              if (lv.goal) err('two flags', F.map.lines[y].line);
              lv.goal = [x, y];
              clean += '.';
            } else if (t === '*') {
              lv.stars.push([x, y]);
              clean += '.';
            } else if (t === 'E') {
              foeStarts.push([x, y]);
              clean += '.';
            } else if (t === 'A') {
              lv.bubbles.push([x, y]);
              clean += '.';
            } else if (t === 'O') {
              lv.orbs.push([x, y]);
              clean += '.';
            } else {
              err('unknown platform tile "' + t + '" (known: # platform, . air, > < Thinka Bot, F flag, * star, E foe, A bubble, O pop)', F.map.lines[y].line);
              clean += '.';
            }
          }
          lv.map.push(clean);
        });
        if (!lv.bubbles.length) delete lv.bubbles;
        if (!lv.orbs.length) delete lv.orbs;
        if ((foeStarts.length || (lv.foes && lv.foes.length)) && !(lv.foes && lv.foes.length)) {
          err('foes on the map need a foes: path', F.map.line);
        }
        if (lv.foes && foeStarts.length && lv.foes.length !== foeStarts.length) {
          err('the map has ' + foeStarts.length + ' foes (E) but foes: lists ' + lv.foes.length, F.map.line);
        }
        (lv.foes || []).forEach((f, i) => {
          const s = foeStarts[i];
          if (s && (f.path[0][0] !== s[0] || f.path[0][1] !== s[1])) {
            err('foe ' + (i + 1) + ' starts at ' + f.path[0].join(',') + ' but the map E is at ' + s.join(','), F.map.line);
          }
        });
        if (!lv.start) err('the map has no Thinka Bot (> <)', F.map.line);
        if (!lv.goal) err('the map has no flag (F)', F.map.line);
        if (!lv.stars.length) delete lv.stars;
      }
    } else if (F.map) {
      // Other map types keep their rows as written; their checker reads them.
      lv.map = F.map.lines.map((r) => r.text);
    }
    out.push(lv);
  }
  return out;
}

/** Everything, ready to write. {sections, levels, errors}. */
function pack(src) {
  src = src || SRC;
  const errors = [];
  const sections = parseSections(errors, src);
  const levels = [];
  const seen = new Set();
  for (const s of sections) {
    if (seen.has(s.id)) errors.push('quest/sections.txt: two sections called "' + s.id + '"');
    seen.add(s.id);
    const list = parseLevels(s, errors, src);
    if (list.length && s.status === 'planned') errors.push('quest/' + s.id + '.txt has levels, but its section is "planned" (make it "started")');
    if (!list.length && s.status !== 'planned') errors.push('section "' + s.id + '" is "' + s.status + '" but quest/' + s.id + '.txt has no levels');
    s.levels = list.map((lv) => lv.key);
    levels.push.apply(levels, list);
  }
  for (const name of fs.readdirSync(src)) {
    if (/\.txt$/.test(name) && name !== 'sections.txt' && !seen.has(name.slice(0, -4))) {
      errors.push('quest/' + name + ' is not a section in quest/sections.txt, so its levels would never be packed');
    }
  }
  return {sections: sections, levels: levels, errors: errors};
}

function render(data) {
  return '/**\n' +
    ' * GENERATED by build/pack_quest.js from quest/*.txt. Do not edit: change the\n' +
    ' * text files and run `make quest-levels`. Thinka Quest sections and levels,\n' +
    ' * packed so they work offline (appengine/maze3d/levels.js reads them).\n' +
    ' */\n' +
    '(function(root) {\n' +
    '  var DATA = ' + JSON.stringify({sections: data.sections, levels: data.levels}) + ';\n' +
    "  if (typeof module !== 'undefined' && module.exports) module.exports = DATA;\n" +
    '  root.ThinkaQuestData = DATA;\n' +
    "})(typeof window !== 'undefined' ? window : globalThis);\n";
}

/** The 2D maze keys a ported level replaces (see common/quest_legacy.js). */
function legacyKeys(lv) {
  const out = [];
  for (const ref of lv.ports || []) {
    let m = /^2d:(\d+)\/([a-z-]+)\/(\d+)$/.exec(ref);
    if (m) out.push('maze_g' + m[1] + '_' + m[2] + m[3]);
    m = /^worlds:(\d+)$/.exec(ref);
    if (m) out.push('worlds:' + m[1]);
  }
  return out;
}

/** appengine/common/quest_progress.json: sections, level numbers, 2D keys. */
function renderProgress(data) {
  const byKey = {};
  data.levels.forEach((lv) => { byKey[lv.key] = lv; });
  const legacy = {};
  data.levels.forEach((lv) => {
    const keys = legacyKeys(lv);
    if (keys.length) legacy[String(lv.id)] = keys;
  });
  const out = {
    note: 'GENERATED by build/pack_quest.js (make quest-levels). Thinka Quest progress for the class hub.',
    levels: data.levels.length,
    sections: data.sections.filter((s) => s.levels.length).map((s) => ({id: s.id, name: s.name,
      levels: s.levels.map((k) => byKey[k].id)})),
    legacy: legacy,
  };
  // One line per section and per legacy level, so a diff stays readable.
  return '{\n' +
    '  "note": ' + JSON.stringify(out.note) + ',\n' +
    '  "levels": ' + out.levels + ',\n' +
    '  "sections": [\n' + out.sections.map((x) => '    ' + JSON.stringify(x)).join(',\n') + '\n  ],\n' +
    '  "legacy": {\n' + Object.keys(legacy).map((k) => '    ' + JSON.stringify(k) + ': ' + JSON.stringify(legacy[k])).join(',\n') + '\n  }\n' +
    '}\n';
}

/** True when appengine/maze3d/quest-data.js (and quest_progress.json) match quest/*.txt. */
function fresh() {
  const data = pack();
  if (data.errors.length) return {ok: false, errors: data.errors};
  const want = render(data);
  const have = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  const wantP = renderProgress(data);
  const haveP = fs.existsSync(PROGRESS_OUT) ? fs.readFileSync(PROGRESS_OUT, 'utf8') : '';
  const ok = want === have && wantP === haveP;
  return {ok: ok, errors: [], stale: !ok};
}

module.exports = {pack, render, renderProgress, fresh, parseProgram, OUT, PROGRESS_OUT, SRC};

if (require.main === module) {
  const data = pack();
  if (data.errors.length) {
    console.error('Thinka Quest levels have format problems:\n  ' + data.errors.join('\n  '));
    process.exit(1);
  }
  const text = render(data);
  if (process.argv.indexOf('--check') !== -1) {
    const have = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
    if (have !== text) {
      console.error('appengine/maze3d/quest-data.js is stale: run make quest-levels');
      process.exit(1);
    }
    const haveP = fs.existsSync(PROGRESS_OUT) ? fs.readFileSync(PROGRESS_OUT, 'utf8') : '';
    if (haveP !== renderProgress(data)) {
      console.error('appengine/common/quest_progress.json is stale: run make quest-levels');
      process.exit(1);
    }
    console.log('quest-data.js is up to date (' + data.levels.length + ' levels)');
    process.exit(0);
  }
  fs.writeFileSync(OUT, text);
  fs.writeFileSync(PROGRESS_OUT, renderProgress(data));
  const built = data.sections.filter((s) => s.levels.length);
  console.log('Packed ' + data.levels.length + ' Thinka Quest levels in ' + built.length + ' sections (' +
    built.map((s) => s.name + ' ' + s.levels.length).join(', ') + ') into ' + path.relative(REPO, OUT));
}
