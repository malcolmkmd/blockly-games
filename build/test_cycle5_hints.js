#!/usr/bin/env node
/**
 * Cycle 5 checks: three-step hints that never print the full solution, and
 * the copy sweep that matches the one star rule from Cycle 4.
 *
 * Node checks (no browser):
 *   - the shared helper in common/thinka-tutorial.js (showHint, hintButton,
 *     hintState, closeHint, resetHints, normHints) and its "never more than
 *     3" rule; levelVisit resets hints for a new level;
 *   - every level of all 15 shared-win-card games has exactly 3 hints:
 *     hint 1 asks a question, Grade R-3 levels use 12 words or fewer, older
 *     levels 22 or fewer;
 *   - no hint names every block of the level's worked solution (Farm Bot,
 *     Code Breaker, Traffic Boss, Pixel Pet, Rhythm Runner, Bot Factory,
 *     Robo-Soccer, Laser Vault, Beat Lab, Movie 2.0), and no hint (or all
 *     three together) lists a long solution step by step; no hint anywhere
 *     strings steps together with arrows, brackets or "then … then … then";
 *   - no "bonus star" copy is left, and each "N blocks or fewer for 3
 *     stars" mission line uses the same target as the stars on the card;
 *   - the buttons that filled in whole answers are gone (Bot Factory's old
 *     Hint/Starter, Movie 2.0 Starter, Maze Demo), every game wires its Hint
 *     button to ThinkaTutorial.hintButton, and Reboot's hints no longer cost
 *     stars or tap the helper for the child.
 *
 * Browser checks at 1366x768 (static server, every request stays local):
 *   - every game: the Hint button opens Thinka Bot's bubble with "Hint 1 of
 *     3", 3 dots, the level's first hint, one "Got it" button and the quiet
 *     "Another hint" link; Another hint walks to Hint 3, where only "Got it"
 *     is left; the bubble sits inside the screen with zero page scroll,
 *     every text is 14px or more and nothing in it is red; Got it closes it;
 *   - Farm Bot: hint 3 glows the useful palette block; a new level starts
 *     again at Hint 1; using all 3 hints and then solving on the first run
 *     still earns 3 stars and the First try! badge.
 *
 * Screenshots: cycle5-hint1-farmbot.png, cycle5-hint3-farmbot.png,
 * cycle5-hint1-maze.png, cycle5-hint3-artbot.png, cycle5-mission-farmbot-l12.png.
 *
 * Run: CHROME=… THINKA_SHOTS=… node build/test_cycle5_hints.js
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');
const vm = require('vm');
const chrome = require('./chrome_cdp');

const REPO = path.join(__dirname, '..');
const ROOT = path.join(REPO, 'appengine');
const SHOTS = process.env.THINKA_SHOTS || '';
const W = 1366;
const H = 768;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webp': 'image/webp', '.json': 'application/json; charset=utf-8', '.woff2': 'font/woff2',
  '.jpg': 'image/jpeg', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.txt': 'text/plain'
};
const GAMES15 = ['farmbot', 'codebreaker', 'trafficboss', 'pixelpet', 'rhythmrunner', 'botfactory', 'robosoccer',
  'laservault', 'beatlab', 'movie2', 'maze', 'drone', 'artbot', 'botarena', 'puzzle'];

let passed = 0;
function ok(msg) { passed++; console.log('ok  ' + msg); }
function read(rel) { return fs.readFileSync(path.join(REPO, rel), 'utf8'); }
function say(h) { return typeof h === 'string' ? h : (h && h.say) || ''; }
function words(s) { return String(s).trim().split(/\s+/).filter(Boolean).length; }
function json(x) { return JSON.parse(JSON.stringify(x)); }

/** A `var NAME = …;` literal from a browser-only game file, evaluated on its own. */
function literal(rel, name, close) {
  const src = read(rel);
  const start = src.indexOf('var ' + name + ' = ');
  assert.ok(start >= 0, rel + ' has ' + name);
  const end = src.indexOf(close, start);
  const code = src.slice(start, end + close.length);
  const box = {};
  vm.runInNewContext(code + '\n__out = ' + name + ';', box);
  return json(box.__out);
}

/** Every game's levels as {game, n, young, hints, solution}. */
function allLevels() {
  const out = [];
  const req = (g) => require('../appengine/' + g + '-phaser.js');
  const youngGrades = (lv) => /^(Gr )?[R1-3]\b|^[1-3]–/.test(String(lv.grades || ''));
  const byLevels = {
    farmbot: (lv, i) => i < 4, pixelpet: (lv, i) => i < 3, rhythmrunner: (lv, i) => i < 3,
    codebreaker: () => false, trafficboss: () => false,
    botfactory: youngGrades, robosoccer: youngGrades, laservault: youngGrades, beatlab: youngGrades
  };
  for (const g of Object.keys(byLevels)) {
    req(g).LEVELS.forEach((lv, i) => out.push({game: g, n: i + 1, young: byLevels[g](lv, i), hints: json(lv.hints),
      solution: json(lv.solution || lv.solutionBlocks || [])}));
  }
  const M = req('movie2').MISSIONS;
  ['A', 'B', 'C'].forEach((t) => M[t].forEach((m, i) => out.push({game: 'movie2', n: t + (i + 1), young: t === 'A',
    hints: json(m.hints), solution: json(m.solution || [])})));
  const maze = literal('appengine/maze-phaser.js', 'LEVEL_HINTS', '\n  };');
  Object.keys(maze).forEach((k) => out.push({game: 'maze', n: Number(k), young: Number(k) <= 5, hints: maze[k], solution: []}));
  const drone = literal('appengine/drone-phaser.js', 'LEVELS', '\n  ];');
  drone.forEach((lv) => out.push({game: 'drone', n: lv.level, young: false, hints: lv.hints, solution: []}));
  const art = literal('appengine/artbot-phaser.js', 'ART_HINTS', '\n  };');
  Object.keys(art).forEach((k) => out.push({game: 'artbot', n: Number(k), young: false, hints: art[k], solution: []}));
  const arena = literal('appengine/botarena-phaser.js', 'ARENA_HINTS', '\n    };');
  Object.keys(arena).forEach((k) => out.push({game: 'botarena', n: Number(k), young: false, hints: arena[k], solution: []}));
  const rounds = literal('appengine/puzzle-phaser.js', 'ROUNDS', '\n  ];');
  rounds.forEach((r, i) => out.push({game: 'puzzle', n: i + 1, young: true, hints: r.hints, solution: []}));
  return out;
}

// What a hint has to say to "name" a solution block: every pattern matches.
const NUM = (n) => new RegExp('(^|[^0-9])' + n + '([^0-9]|$)');
const LABELS = {
  farmbot: (b) => ({drive: [/move forward/i], plant: [/plant seed/i], water: [/water crop/i], harvest: [/harvest/i],
    repeat: [/repeat/i], if_dry: [/soil is dry/i], if_ripe: [/crop is ripe/i], if_low: [/battery is low|battery check/i],
    recharge: [/charge battery/i], next_row: [/next row/i], define_tendRow: [/make.{0,2}tend a whole row/i],
    call_tendRow: [/tend a whole row/i], left: [/turn left/i], right: [/turn right/i]})[b.type],
  codebreaker: (b) => ({set_bit: [/lamp/i, NUM(b.pos)], flip_bit: [/flip/i], decode_bin: [/read the number/i],
    ascii_letter: [/letter/i], for_each: [/for each number/i], define_decodeByte: [/make decode letter/i],
    call_decodeByte: [/do decode letter/i], shift_letter: [/forward/i, NUM(b.n)], uncaesar: [/back/i, NUM(b.n)],
    check_parity: [/even check|parity/i], if_cond: [/\bif\b/i], xor_byte: [/xor|flip switches|key/i, NUM(b.mask)]})[b.type],
  trafficboss: (b) => ({set_ns: [/up-down/i, b.val === 'GO' ? /green/i : /red/i], set_ew: [/left-right/i, b.val === 'GO' ? /green/i : /red/i],
    wait: [/wait/i], crosswalk: [/learners cross/i], repeat: [/repeat/i], else: [/otherwise|else/i],
    if_ns_q: [/up-down cars|cars wait on up-down/i], if_ew_q: [/left-right cars|cars wait on left-right/i],
    if_amb_ns: [/ambulance on up-down/i], if_amb_ew: [/ambulance on left-right/i], if_power: [/power/i],
    solar: [/solar/i], if_and: [/\band\b/i], if_or: [/\bor\b/i], if_ped: [/learner is waiting/i],
    define_priorityRule: [/make my traffic plan/i], call_priorityRule: [/do my traffic plan/i]})[b.type],
  pixelpet: (b) => {
    const act = {feed: /feed/i, wash: /bath|wash/i, play: /play/i, recharge: /charge/i, dance: /dance/i, none: /$^/};
    return ({action: [act[b.action] || /$^/], repeat: [/repeat/i], if: [/\bif\b/i, new RegExp(b.stat, 'i')],
      every: [/every few hours|every \d+ hours/i, act[b.action] || /$^/], when: [/petted|dance/i], change: [/change a bar|extra happy/i]})[b.type];
  },
  rhythmrunner: (b) => {
    const hz = {hurdle: /hurdle/i, drone: /drone/i, coin: /coin/i, turbo: /turbo/i, gap: /gap/i};
    const mv = {jump: /\bjump/i, duck: /duck/i, super_hop: /super hop/i, dash: /dash/i};
    return ({when: [hz[b.hazard], mv[b.action]], double_hurdle: [/double/i], on_beat4: [/4th beat|sparkle/i],
      speed: [/speed/i]})[b.type];
  },
  botfactory: (b) => {
    const colour = {ember: /orange/i, teal: /teal/i, gold: /gold/i};
    return ({paint: [/paint/i, colour[b.colour] || /paint/i], eyes: [/eyes/i], sticker: [/sticker/i],
      pack: [/pack|box/i], bolt: [/bolt/i], move: [/move belt/i], repeat: [/repeat/i], if_else: [/\bif\b/i]})[b.type];
  },
  robosoccer: (b) => ({move: [/run|forward|steps/i, NUM(b.steps)],
    turn: [b.deg === 90 ? /turn(ing)? right/i : b.deg === -90 ? /turn(ing)? left/i : b.deg > 0 ? /little right/i : /little left/i],
    kick: [/kick/i], repeat: [/repeat|weave/i], if_defender_near: [/\bif\b/i], define: [/make .?dodge/i],
    call: [/dodge/i], dribble_to: [/dribbl/i]})[b.type],
  laservault: (b) => ({rotate_mirror: [/mirror/i, b.index === 'next' ? /next/i : NUM(Number(b.index) + 1)],
    fire_beam: [/fire/i], move: [/move|walk|step|push/i], repeat: [/repeat/i], repeat_until: [/until|keep turning/i],
    if_cond: [/\bif\b/i], change_colour: [new RegExp(b.color || 'colour', 'i')], define: [/make .?aim/i],
    call: [/aim next mirror/i]})[b.type],
  beatlab: (b) => {
    const inst = {kick: /kick/i, snare: /clap/i, hihat: /hi-hat/i, marimba: /marimba/i, logdrum: /log drum/i};
    return ({play: [inst[b.inst] || /play/i], rest: [/quiet beat/i], repeat: [/repeat/i], play_grid: [/pattern/i],
      define: [new RegExp('make .?' + b.name, 'i')], call: [new RegExp('play .?' + b.name, 'i')],
      set_tempo: [/speed/i, NUM(b.bpm)], if_bar: [/if bar/i]})[b.type];
  },
  movie2: (b) => {
    const actor = {bot: 'thinka bot', soccer: 'soccer player', ball: 'ball'}[b.actor] || String(b.actor || 'character');
    const place = {skate: 'skate', soccer: 'soccer|pitch'}[b.backdrop] || String(b.backdrop || '');
    if (b.type === 'backdrop') return [/backdrop/i, new RegExp(place, 'i')];
    if (b.type === 'weather') return [/weather/i, new RegExp(b.weather || 'weather', 'i')];
    if (b.type === 'pose') return [/pose/i, new RegExp(b.pose || 'pose', 'i')];
    if (b.type === 'trail') return [/trail/i, new RegExp(b.trail || 'trail', 'i')];
    if (b.type === 'say') return [/\bsay\b/i, new RegExp(String(b.text || '').replace(/[^a-z]/gi, ''), 'i')];
    const words = {add: new RegExp(actor, 'i'),
      glide: /glide/i, bounce: /bounce/i, spin: /spin/i, grow: /grow/i, repeat: /repeat/i, play_together: /play together/i,
      layer: /layer/i, show_grid: /show grid|grid/i, move_xy: /move to x/i, time_move: /move with time/i,
      loop_scroll: /scroll/i, if_time: /if time/i, say: /\bsay\b/i, weather: /weather/i, pose: /pose/i,
      ease_move: /smooth move|ease/i, gravity: /gravity/i, orbit: /orbit/i, trail: /trail/i, parallax: /parallax/i,
      trigger_touch: /touches/i, key_jump: /key is pressed/i, draw_star_fn: /drawstar/i};
    return words[b.type] ? [words[b.type]] : null;
  }
};

/** Every block in a solution, flattened (bodies, then/else branches, nested actions). */
function flat(list, out) {
  out = out || [];
  (list || []).forEach((b) => {
    if (!b || typeof b !== 'object') return;
    out.push(b);
    ['body', 'thenBody', 'elseBody'].forEach((k) => flat(b[k], out));
  });
  return out;
}

function names(game, block, text) {
  const pats = LABELS[game] ? LABELS[game](block) : null;
  return !!(pats && pats.length && pats.every((p) => p && p.test(text)));
}

function helperChecks() {
  console.log('Node checks:');
  const T = require('../appengine/common/thinka-tutorial.js');
  for (const fn of ['showHint', 'hintButton', 'hintState', 'closeHint', 'resetHints', 'normHints', 'openHint']) {
    assert.strictEqual(typeof T[fn], 'function', 'ThinkaTutorial.' + fn);
  }
  assert.strictEqual(T.hintMax, 3);
  assert.deepStrictEqual(json(T.normHints(['a', '', null, {say: 'b', glow: 'x'}, 'c', 'd'])),
      [{say: 'a'}, {say: 'b', glow: 'x'}, {say: 'c'}], 'up to 3 hints, blanks dropped');
  const tut = read('appengine/common/thinka-tutorial.js');
  assert.ok(/function levelVisit\(key\) \{\s*\/\/[^\n]*\n[^\n]*\n\s*if \(keyOf\(key\) !== tries\.key\) resetHints\(\);/.test(tut),
      'a new level resets the hints');
  assert.ok(/function noteRun\(pass, key\) \{[\s\S]{0,200}closeHint\(\);/.test(tut), 'Run hides the bubble');
  const hintCode = tut.slice(tut.indexOf('Three-step hints (Cycle 5): never'), tut.indexOf('Blockly helpers (read through'));
  assert.ok(!/tries\.|saveBestStars|efficiencyStars|firstTry/.test(hintCode), 'hint code never touches stars or First try');
  assert.ok(/'Got it'/.test(hintCode) && /'Another hint'/.test(hintCode) && /'Hint ' \+ n \+ ' of '/.test(hintCode),
      'bubble: Got it, Another hint, "Hint N of 3"');
  assert.ok(/botSlot\('tt-hb-bot', 'hint'\)/.test(hintCode), 'Thinka Bot in the hint pose');
  const css = read('appengine/common/thinka-tutorial.css');
  const hb = css.slice(css.lastIndexOf('/*', css.indexOf('Three-step hints (Cycle 5)')));
  assert.ok(hb.length > 500, 'hint bubble CSS');
  assert.ok(!/#f00\b|#ff0000|\bred\b|#e53|#d00|crimson|tomato/i.test(hb.replace(/\/\*[\s\S]*?\*\//g, '')), 'no red in the hint bubble CSS');
  hb.replace(/([^{}]+)\{([^}]*)\}/g, (all, sel, body) => {
    const m = body.match(/font-size:\s*([\d.]+)px/);
    if (m) assert.ok(Number(m[1]) >= 14, sel.trim() + ' is ' + m[1] + 'px');
    return all;
  });
  ok('shared helper: showHint / hintButton / hintState, up to 3 hints, Thinka Bot hint pose, Got it + Another hint, ' +
      'new level resets, Run closes it, never touches stars; CSS 14px+ and no red');
}

function hintDataChecks() {
  const levels = allLevels();
  const perGame = {};
  for (const L of levels) {
    perGame[L.game] = (perGame[L.game] || 0) + 1;
    const tag = L.game + ' L' + L.n;
    assert.ok(Array.isArray(L.hints) && L.hints.length === 3, tag + ': exactly 3 hints ' + JSON.stringify(L.hints));
    L.hints.forEach((h, i) => {
      const s = say(h);
      assert.ok(s.length > 0, tag + ' hint ' + (i + 1) + ' has words');
      const max = L.young ? 12 : 22;
      assert.ok(words(s) <= max, tag + ' hint ' + (i + 1) + ' is ' + words(s) + ' words (max ' + max + '): ' + s);
      assert.ok((s.match(/→/g) || []).length < 2 && !/\[/.test(s), tag + ' hint ' + (i + 1) + ' strings steps together: ' + s);
      assert.ok((s.match(/["“][^"”]+["”]/g) || []).length < 3, tag + ' hint ' + (i + 1) + ' lists 3+ block names: ' + s);
      assert.ok((s.match(/\bthen\b/gi) || []).length < 3, tag + ' hint ' + (i + 1) + ' is a step-by-step list: ' + s);
      if (typeof h === 'object') assert.ok(i === 2 && typeof h.glow === 'string' && h.glow, tag + ': only hint 3 glows a block');
    });
    assert.ok(/\?/.test(say(L.hints[0])), tag + ': hint 1 is a guiding question: ' + say(L.hints[0]));
  }
  for (const g of GAMES15) assert.ok(perGame[g] > 0, g + ' has hints');
  ok('all 15 games: ' + levels.length + ' levels × 3 hints, hint 1 a question, Grade R-3 ≤ 12 words, Grade 4-9 ≤ 22 ' +
      '(' + GAMES15.map((g) => g + ' ' + perGame[g]).join(', ') + ')');

  let compared = 0;
  for (const L of levels) {
    if (!LABELS[L.game] || !L.solution.length) continue;
    // Beat Lab and Robo-Soccer palettes hand out whole repeats / dodges as
    // one block, so only their top-level blocks are steps the child adds.
    const steps = /^(beatlab|robosoccer)$/.test(L.game) ? L.solution : flat(L.solution);
    const blocks = steps.filter((b) => LABELS[L.game](b));
    if (!blocks.length) continue;
    compared++;
    const tag = L.game + ' L' + L.n;
    const texts = L.hints.map(say);
    texts.forEach((t, i) => {
      const named = blocks.filter((b) => names(L.game, b, t));
      const full = blocks.length >= 2 ? named.length === blocks.length : false;
      assert.ok(!full, tag + ' hint ' + (i + 1) + ' names every block of the solution: ' + t);
      assert.ok(blocks.length < 3 || named.length < blocks.length - 0 || named.length < 3,
          tag + ' hint ' + (i + 1) + ' lists the solution: ' + t);
    });
    if (blocks.length >= 3) {
      const all = texts.join(' ');
      const named = blocks.filter((b) => names(L.game, b, all));
      assert.ok(named.length < blocks.length, tag + ': the 3 hints together spell out every block: ' + all);
    }
  }
  ok('no hint names every block of its worked solution, and the 3 hints together never spell out a 3+ block solution (' +
      compared + ' levels compared in 10 games)');
}

function copyChecks() {
  const sources = fs.readdirSync(ROOT).filter((f) => /-phaser\.js$/.test(f)).map((f) => 'appengine/' + f)
      .concat(['appengine/common/thinka-tutorial.js', 'appengine/reboot/main.js', 'appengine/reboot/jobs.js'])
      .concat(fs.readdirSync(ROOT).filter((f) => /\.html$/.test(f)).map((f) => 'appengine/' + f));
  const hits = [];
  for (const rel of sources) {
    const text = read(rel).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    const m = text.match(/bonus stars?|for a bonus|third star|star for using few blocks/gi);
    if (m) hits.push(rel + ': ' + m.join(', '));
  }
  assert.deepStrictEqual(hits, [], 'old bonus-star copy');
  // "Try to use N blocks or fewer for 3 stars!" uses the card's own target.
  const req = (g) => require('../appengine/' + g + '-phaser.js');
  const countBlocks = (list) => flat(list).length;
  const parOf = {
    farmbot: (lv) => lv.par, pixelpet: (lv) => lv.par, rhythmrunner: (lv) => lv.par, botfactory: (lv) => lv.par,
    trafficboss: (lv) => lv.par, codebreaker: (lv) => lv.par,
    robosoccer: (lv) => Math.max(lv.parBlocks || 0, countBlocks(lv.solution)),
    laservault: (lv) => Math.max(lv.parBlocks || 0, countBlocks(lv.solution))
  };
  let lines = 0;
  for (const g of Object.keys(parOf)) {
    req(g).LEVELS.forEach((lv) => {
      const text = String(lv.desc || lv.goal || '');
      const m = text.match(/(\d+) blocks? or fewer for 3 stars/);
      if (!m) {
        assert.ok(!/fewer|fewest|few blocks/i.test(text), g + ' L' + lv.id + ' mentions few blocks without the target: ' + text);
        return;
      }
      lines++;
      assert.strictEqual(Number(m[1]), parOf[g](lv), g + ' L' + lv.id + ': mission target matches the star target');
    });
  }
  assert.ok(lines >= 6, 'mission lines with a target: ' + lines);
  const farm = read('appengine/farmbot-phaser.js');
  assert.ok(/setFeedback\('Lekker! Level ' \+ lv\.id \+ ' done, the farm is happy!', 'pass'\)/.test(farm), 'Farm Bot coach line');
  ok('copy sweep: no "bonus star" copy left; ' + lines + ' mission lines say "Try to use N blocks or fewer for 3 stars!" ' +
      'with the same N as the win card; Farm Bot says "Level N done, the farm is happy!"');

  // Answer buttons gone; every game wires the shared Hint button.
  const BTN = {farmbot: 'fbHintBtn', codebreaker: 'cbHintBtn', trafficboss: 'tbHintBtn', pixelpet: 'ppHintBtn',
    rhythmrunner: 'rrHintBtn', botfactory: 'bfHelpBtn', robosoccer: 'rsHintBtn', laservault: 'lvHintBtn',
    beatlab: 'blHintBtn', movie2: 'm2HelpBtn', maze: 'mwHintBtn', drone: 'drHintBtn', artbot: 'abHintBtn',
    botarena: 'baHintBtn', puzzle: 'pzHintBtn'};
  for (const g of GAMES15) {
    const src = read('appengine/' + g + '-phaser.js');
    assert.ok(new RegExp("hintButton\\(\\{button: '#" + BTN[g] + "'").test(src), g + ' wires #' + BTN[g]);
    assert.ok(!/setFeedback\('Hint: '/.test(src), g + ': no old one-line Hint');
  }
  const all = GAMES15.map((g) => read('appengine/' + g + '-phaser.js')).join('\n') +
      read('appengine/botfactory.html') + read('appengine/movie2.html');
  assert.ok(!/bfStarterBtn|m2HintBtn|mwDemoBtn|Here is one way to do it|Here are some starter blocks/.test(all),
      'no button fills in the whole answer');
  for (const page of ['botfactory', 'movie2', 'laservault', 'robosoccer', 'beatlab', 'farmbot']) {
    const html = read('appengine/' + page + '.html');
    assert.ok(/id="(bf|m2|lv|rs|bl|fb)(Help|Hint)Btn">Hint<\/button>/.test(html), page + '.html: a Hint button');
  }
  const engine = read('appengine/reboot/engine.js');
  assert.ok(/function starsFor\(wrong\)/.test(engine) && /stars: starsFor\(wrong\)/.test(engine), 'Reboot stars ignore hints');
  const hintFn = engine.slice(engine.indexOf('function hint()'), engine.indexOf('render(job, pack, bench'));
  assert.ok(!/\.click\(\)/.test(hintFn), 'Reboot hint 3 never taps the helper for the child');
  ok('answer buttons gone (Bot Factory Hint/Starter, Movie 2.0 Starter, Maze Demo); all 15 games wire their Hint ' +
      'button to ThinkaTutorial.hintButton; Reboot hints never cost stars or tap the helper');
}

// ---------------------------------------------------------------------------

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const clean = (req.url || '/').split('?')[0];
      const rel = clean === '/' ? 'index.html' : clean.replace(/^\/+/, '');
      const full = path.join(ROOT, decodeURIComponent(rel));
      if (!full.startsWith(ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      res.writeHead(200, {'Content-Type': MIME[path.extname(full)] || 'application/octet-stream'});
      fs.createReadStream(full).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({server, base: 'http://127.0.0.1:' + server.address().port}));
  });
}

async function shot(cdp, name) {
  if (!SHOTS) return;
  await chrome.evaluate(cdp, "(function(){var t=document.getElementById('thinkaBadgeToast'); if (t) t.style.display='none'; return 1;})()");
  await chrome.screenshot(cdp, path.join(SHOTS, name));
}

/** The open bubble: state, layout, buttons, text sizes, colours. */
const BUBBLE_JS = `(function(){
  var s = ThinkaTutorial.hintState();
  var c = document.querySelector('.tt-hb');
  var vis = function(e){ if (!e || e.hidden) return false; var r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none'; };
  s.visible = vis(c);
  var r = s.visible ? c.getBoundingClientRect() : null;
  s.rect = r ? [r.left, r.top, r.right, r.bottom].map(Math.round) : null;
  s.onScreen = r ? r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight : false;
  s.buttons = c ? [].slice.call(c.querySelectorAll('button')).filter(vis).map(function(b){ return b.textContent; }) : [];
  s.dots = c ? c.querySelectorAll('.tt-hb-dot').length : 0;
  s.dotsOn = c ? c.querySelectorAll('.tt-hb-dot.is-on').length : 0;
  s.bot = !!(c && c.querySelector('.tt-hb-bot svg.tb'));
  s.pose = c && c.querySelector('.tt-hb-bot svg.tb') ? c.querySelector('.tt-hb-bot svg.tb').getAttribute('data-pose') : '';
  s.shown = c ? c.querySelector('.tt-hb-text').textContent : '';
  var small = [], red = [];
  function isRed(v) {
    var m = /rgba?\\((\\d+), (\\d+), (\\d+)(, ([\\d.]+))?\\)/.exec(v || '');
    if (!m || (m[5] != null && Number(m[5]) === 0)) return false;
    var R = +m[1], G = +m[2], B = +m[3];
    return R > 180 && G < 110 && B < 110;
  }
  if (c) [c].concat([].slice.call(c.querySelectorAll('*'))).forEach(function(e) {
    if (!vis(e) || e.closest('svg')) return;
    var cs = getComputedStyle(e);
    var own = [].slice.call(e.childNodes).some(function(n){ return n.nodeType === 3 && n.textContent.trim(); });
    if (own && parseFloat(cs.fontSize) < 14) small.push((e.className || e.tagName) + ' ' + cs.fontSize);
    ['color', 'backgroundColor', 'borderTopColor'].forEach(function(k){ if (isRed(cs[k])) red.push((e.className || e.tagName) + ' ' + k + ' ' + cs[k]); });
  });
  s.small = small; s.red = red;
  s.cut = c ? [].slice.call(c.querySelectorAll('.tt-hb-text, .tt-hb-label, button')).filter(vis).some(function(e){ return e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2; }) : false;
  var de = document.documentElement;
  s.sh = de.scrollHeight; s.ch = de.clientHeight; s.sw = de.scrollWidth; s.cw = de.clientWidth;
  return s;
})()`;

function assertBubble(b, tag, step, text) {
  assert.ok(b.open && b.visible, tag + ': bubble open ' + JSON.stringify(b));
  assert.strictEqual(b.label, 'Hint ' + step + ' of 3', tag + ': label');
  assert.strictEqual(b.dots, 3, tag + ': 3 dots');
  assert.strictEqual(b.dotsOn, step, tag + ': dots lit up to the step');
  assert.strictEqual(b.shown, text, tag + ': shows the level\'s hint ' + step);
  assert.deepStrictEqual(b.buttons, step < 3 ? ['Got it', 'Another hint'] : ['Got it'], tag + ': one Got it (+ Another hint before 3)');
  assert.ok(b.bot && b.pose === 'hint', tag + ': Thinka Bot in the hint pose (' + b.pose + ')');
  assert.ok(b.onScreen, tag + ': bubble inside 1366x768 ' + b.rect);
  assert.ok(b.sh <= b.ch + 1 && b.sw <= b.cw + 1, tag + ': zero scroll (' + b.sw + 'x' + b.sh + ')');
  assert.deepStrictEqual(b.small, [], tag + ': text 14px or more');
  assert.deepStrictEqual(b.red, [], tag + ': nothing red');
  assert.ok(!b.cut, tag + ': nothing cut off');
}

const MAZE_READY = 'window.ThinkaMazePhaser && ThinkaMazePhaser.current && ThinkaMazePhaser.current.getState().ready';
function browserGames(H5) {
  const lv = (g, n) => H5.find((L) => L.game === g && String(L.n) === String(n)).hints.map(say);
  const nav = (sel, i) => `document.querySelectorAll('${sel} button')[${i}].click()`;
  return [
    {g: 'farmbot', page: 'farmbot.html', ready: '!!window.ThinkaFarmBot', go: 'ThinkaFarmBot.selectLevel(2)', btn: '#fbHintBtn', hints: lv('farmbot', 3)},
    {g: 'codebreaker', page: 'codebreaker.html', ready: '!!window.ThinkaCodeBreaker', go: 'ThinkaCodeBreaker.selectLevel(1)', btn: '#cbHintBtn', hints: lv('codebreaker', 2)},
    {g: 'trafficboss', page: 'trafficboss.html', ready: '!!window.ThinkaTrafficBoss', go: 'ThinkaTrafficBoss.selectLevel(3)', btn: '#tbHintBtn', hints: lv('trafficboss', 4)},
    {g: 'pixelpet', page: 'pixelpet.html', ready: '!!window.ThinkaPixelPet', go: 'ThinkaPixelPet.selectLevel(3)', btn: '#ppHintBtn', hints: lv('pixelpet', 4)},
    {g: 'rhythmrunner', page: 'rhythmrunner.html', ready: '!!window.ThinkaRhythmRunner', go: 'ThinkaRhythmRunner.selectLevel(2)', btn: '#rrHintBtn', hints: lv('rhythmrunner', 3)},
    {g: 'botfactory', page: 'botfactory.html', ready: '!!window.ThinkaBotFactory && document.querySelectorAll("#bfLevelDots button").length > 5', go: nav('#bfLevelDots', 5), btn: '#bfHelpBtn', hints: lv('botfactory', 6)},
    {g: 'robosoccer', page: 'robosoccer.html', ready: '!!window.ThinkaRoboSoccer', go: 'ThinkaRoboSoccer.selectLevel(2)', btn: '#rsHintBtn', hints: lv('robosoccer', 3)},
    {g: 'laservault', page: 'laservault.html', ready: '!!window.ThinkaLaserVault', go: 'ThinkaLaserVault.selectLevel(1)', btn: '#lvHintBtn', hints: lv('laservault', 2)},
    {g: 'beatlab', page: 'beatlab.html', ready: '!!window.ThinkaBeatLab', go: 'ThinkaBeatLab.selectLevel(3)', btn: '#blHintBtn', hints: lv('beatlab', 4)},
    {g: 'movie2', page: 'movie2.html', ready: '!!window.ThinkaMovie2 && document.querySelectorAll("#m2MissionDots button").length > 2', go: nav('#m2MissionDots', 2), btn: '#m2HelpBtn', hints: lv('movie2', 'A3')},
    {g: 'maze', page: 'maze.html?level=3', ready: MAZE_READY, btn: '#mwHintBtn', hints: lv('maze', 3), shot1: 'cycle5-hint1-maze.png'},
    {g: 'drone', page: 'bird.html?level=3', ready: 'window.ThinkaDronePhaser && ThinkaDronePhaser.current && ThinkaDronePhaser.current.getState().ready', btn: '#drHintBtn', hints: lv('drone', 3)},
    {g: 'artbot', page: 'turtle.html?level=3', ready: 'window.ThinkaArtBotPhaser && ThinkaArtBotPhaser.current && ThinkaArtBotPhaser.current.getState().ready', btn: '#abHintBtn', hints: lv('artbot', 3), shot3: 'cycle5-hint3-artbot.png'},
    {g: 'botarena', page: 'pond-tutor.html?level=3', ready: 'window.ThinkaBotArenaPhaser && ThinkaBotArenaPhaser.current && ThinkaBotArenaPhaser.current.getState().ready', btn: '#baHintBtn', hints: lv('botarena', 3)},
    {g: 'puzzle', page: 'puzzle.html', ready: 'window.ThinkaPuzzlePhaser && ThinkaPuzzlePhaser.current && ThinkaPuzzlePhaser.current.getState().ready', go: 'ThinkaPuzzlePhaser.current.selectRound(1)', btn: '#pzHintBtn', hints: lv('puzzle', 2)}
  ];
}

async function bubble(cdp) { return chrome.evaluate(cdp, BUBBLE_JS); }
async function tap(cdp, sel) { await chrome.evaluate(cdp, `document.querySelector(${JSON.stringify(sel)}).click()`); await chrome.sleep(350); }

async function browserChecks(base, H5) {
  const browser = await chrome.launchChrome(W, H);
  const cdp = browser.cdp;
  const errors = [];
  const requests = [];
  cdp.ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.method === 'Network.requestWillBeSent') requests.push(msg.params.request.url);
    if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails || {};
      errors.push((d.exception && d.exception.description) || d.text);
    }
  });
  try {
    console.log('Browser checks at ' + W + 'x' + H + ':');
    for (const G of browserGames(H5)) {
      await chrome.go(cdp, base + '/' + G.page + (G.page.indexOf('?') >= 0 ? '&' : '?') + 'autoadvance=0');
      await chrome.waitFor(cdp, G.ready + ' && !!window.ThinkaTutorial && !!document.querySelector(' + JSON.stringify(G.btn) + ')', 20000);
      await chrome.sleep(600);
      if (G.go) { await chrome.evaluate(cdp, G.go); await chrome.sleep(700); }
      await tap(cdp, G.btn);
      assertBubble(await bubble(cdp), G.g + ' hint 1', 1, G.hints[0]);
      if (G.shot1) await shot(cdp, G.shot1);
      await tap(cdp, '.tt-hb-more');
      assertBubble(await bubble(cdp), G.g + ' hint 2', 2, G.hints[1]);
      await tap(cdp, '.tt-hb-more');
      assertBubble(await bubble(cdp), G.g + ' hint 3', 3, G.hints[2]);
      if (G.shot3) await shot(cdp, G.shot3);
      // Tapping Hint again re-shows the furthest hint (never past 3).
      await tap(cdp, '.tt-hb-got');
      let s = await bubble(cdp);
      assert.ok(!s.open && !s.visible, G.g + ': Got it closes the bubble');
      await tap(cdp, G.btn);
      s = await bubble(cdp);
      assert.ok(s.open && s.step === 3, G.g + ': Hint again opens at the furthest hint ' + JSON.stringify([s.step, s.label]));
      await tap(cdp, '.tt-hb-got');
      ok(G.g + ': Hint → "Hint 1 of 3" (' + G.hints[0].slice(0, 44) + '…) → Another hint ×2 → Hint 3 with one Got it; inside 1366x768, zero scroll, 14px+, no red');
    }

    // Farm Bot: glow, reset on a new level, stars + First try unchanged.
    const FB = H5.filter((L) => L.game === 'farmbot');
    await chrome.go(cdp, base + '/farmbot.html?autoadvance=0');
    await chrome.waitFor(cdp, '!!window.ThinkaFarmBot && !!window.ThinkaTutorial', 20000);
    await chrome.sleep(600);
    await chrome.evaluate(cdp, 'ThinkaFarmBot.selectLevel(2)');
    await chrome.sleep(600);
    await tap(cdp, '#fbHintBtn');
    await shot(cdp, 'cycle5-hint1-farmbot.png');
    await tap(cdp, '.tt-hb-more');
    await tap(cdp, '.tt-hb-more');
    await chrome.sleep(300);
    const glow = await chrome.evaluate(cdp, `(function(){
      var ring = document.querySelector('.tt-hb-ring'); var chip = document.querySelector('#fbPalette [data-add="repeat"]');
      if (!ring || ring.hidden || !chip) return {ring: !!ring, hidden: ring && ring.hidden};
      var a = ring.getBoundingClientRect(), b = chip.getBoundingClientRect();
      return {inside: a.left <= b.left + 1 && a.top <= b.top + 1 && a.right >= b.right - 1 && a.bottom >= b.bottom - 1,
        state: ThinkaTutorial.hintState().glow, colour: getComputedStyle(ring).borderTopColor};
    })()`);
    assert.ok(glow.inside && glow.state, 'Farm Bot hint 3 glows the Repeat block ' + JSON.stringify(glow));
    await shot(cdp, 'cycle5-hint3-farmbot.png');
    await tap(cdp, '.tt-hb-got');
    let g2 = await chrome.evaluate(cdp, "ThinkaTutorial.hintState().glow");
    assert.ok(g2, 'after Got it the glow stays on the block until the next tap');
    ok('Farm Bot hint 3: a sunshine ring (' + glow.colour + ') on the Repeat block; it stays after Got it until the next tap');

    await chrome.evaluate(cdp, 'ThinkaFarmBot.selectLevel(3)');
    await chrome.sleep(500);
    let s = await bubble(cdp);
    assert.ok(!s.open && s.seen === 0 && !s.glow, 'a new level closes the bubble and clears the hints ' + JSON.stringify(s));
    await tap(cdp, '#fbHintBtn');
    s = await bubble(cdp);
    assertBubble(s, 'Farm Bot L4 after L3 hints', 1, say(FB[3].hints[0]));
    // A level pill (no levelVisit from the test) also starts again at 1.
    await tap(cdp, '.tt-hb-more');
    await chrome.evaluate(cdp, "document.querySelectorAll('#fbLevels button')[4].click()");
    await chrome.sleep(700);
    await tap(cdp, '#fbHintBtn');
    s = await bubble(cdp);
    assertBubble(s, 'Farm Bot L5 via level pill', 1, say(FB[4].hints[0]));
    await tap(cdp, '.tt-hb-got');
    ok('a new level (selectLevel or a level pill) closes the bubble and starts again at "Hint 1 of 3"');

    // Hints never cost stars or the First try! badge.
    await chrome.evaluate(cdp, 'ThinkaFarmBot.selectLevel(0)');
    await chrome.sleep(700);
    await tap(cdp, '#fbHintBtn');
    await tap(cdp, '.tt-hb-more');
    await tap(cdp, '.tt-hb-more');
    await tap(cdp, '.tt-hb-got');
    await chrome.evaluate(cdp, 'ThinkaFarmBot.loadSolution()');
    await chrome.sleep(300);
    await tap(cdp, '#fbRunBtn');
    await chrome.waitFor(cdp, 'ThinkaTutorial.autoAdvanceState().open', 15000);
    const card = await chrome.evaluate(cdp, 'ThinkaTutorial.autoAdvanceState()');
    assert.strictEqual(card.stars, 3, 'all 3 hints used, still 3 stars ' + JSON.stringify(card));
    assert.strictEqual(card.firstTry, true, 'all 3 hints used, still First try!');
    ok('using all 3 hints and solving on the first run: ' + card.stars + ' stars and the First try! badge');

    // The updated mission line (Farm Bot Level 12).
    await chrome.evaluate(cdp, 'ThinkaTutorial.cancelAutoAdvance(); ThinkaFarmBot.selectLevel(11)');
    await chrome.sleep(700);
    const mission = await chrome.evaluate(cdp, `(function(){
      var all = [].slice.call(document.querySelectorAll('#fbPanel *')).filter(function(e){ return /for 3 stars/.test(e.textContent) && !e.children.length; });
      var e = all[0]; if (!e) return null; var cs = getComputedStyle(e); var de = document.documentElement;
      return {text: e.textContent, size: parseFloat(cs.fontSize), cut: e.scrollHeight > e.clientHeight + 2,
        chip: (document.getElementById('fbPar') || {}).textContent, sh: de.scrollHeight, sw: de.scrollWidth};
    })()`);
    assert.ok(mission && /Try to use 9 blocks or fewer for 3 stars!/.test(mission.text), 'Farm Bot L12 mission line ' + JSON.stringify(mission));
    assert.strictEqual(mission.chip, 'Target: 9 blocks', 'Target chip matches the mission line');
    assert.ok(mission.size >= 14 && !mission.cut && mission.sh <= H && mission.sw <= W, 'mission line fits ' + JSON.stringify(mission));
    await shot(cdp, 'cycle5-mission-farmbot-l12.png');
    ok('Farm Bot Level 12 mission: "…Try to use 9 blocks or fewer for 3 stars!" beside "Target: 9 blocks", 14px+, zero scroll');

    const outside = requests.filter((u) => !u.startsWith(base) && !/^(data|blob|about):/.test(u));
    assert.deepStrictEqual(outside, [], 'every request stays local');
    assert.deepStrictEqual(errors, [], 'no page errors');
    ok('no page errors and no requests outside the local server');
  } finally {
    await browser.close();
  }
}

async function main() {
  helperChecks();
  hintDataChecks();
  copyChecks();
  const H5 = allLevels();
  if (!process.env.CHROME && !fs.existsSync('/usr/bin/chromium')) {
    console.log('skip browser checks: set CHROME to a Chromium binary');
  } else {
    const {server, base} = await startStaticServer();
    try {
      await browserChecks(base, H5);
    } finally {
      server.close();
    }
  }
  console.log('Cycle 5 hints: ' + passed + ' checks passed');
}

main().catch((err) => {
  console.error(err && err.stack || err);
  process.exit(1);
});
