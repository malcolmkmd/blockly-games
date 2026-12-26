#!/usr/bin/env node
/**
 * Signal OS shortcut whitelist. Chrome will not let a page block
 * Ctrl+W/T/N/Tab, Alt+Tab, Alt+F4 or the Windows key, so no lesson may
 * ever ask for them. Checks the kit's lists, bindKeys(), and every
 * shortcut string in the Week 2, 4, 5, 6, 7 and 8 sources (Week 8: the
 * launch module, the cart player, Play-Swap and the Grades 1–3 showcase).
 * Run: node build/test_shortcuts.js
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const sandbox = {console: console};
vm.createContext(sandbox);
['appengine/lessons/kit-os.js', 'appengine/lessons/precision-bank.js'].forEach((rel) => {
  vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sandbox);
});
const OS = sandbox.ThinkaOS;

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('ok  ' + name);
}

const WHITELIST = ['Ctrl+A', 'Ctrl+C', 'Ctrl+X', 'Ctrl+V', 'Ctrl+Z', 'Ctrl+Y', 'Ctrl+F', 'Ctrl+S',
  'Ctrl+B', 'Ctrl+I', 'Ctrl+U', 'Home', 'End', 'Shift+Home', 'Shift+End', 'F2', 'Delete', 'Enter', 'Escape'];
['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].forEach((key) => {
  WHITELIST.push(key, 'Shift+' + key, 'Ctrl+' + key, 'Ctrl+Shift+' + key);
});
const NEVER = ['Ctrl+W', 'Ctrl+T', 'Ctrl+N', 'Ctrl+Tab', 'Ctrl+Shift+Tab', 'Ctrl+Shift+T', 'Ctrl+Shift+N',
  'Ctrl+Shift+W', 'Alt+Tab', 'Alt+F4', 'Meta'];

test('the allowed list is exactly the browser-capturable whitelist', () => {
  assert.deepStrictEqual(Array.from(OS.ALLOWED).sort(), WHITELIST.slice().sort());
});

test('no uncapturable shortcut is allowed', () => {
  NEVER.forEach((combo) => {
    assert.strictEqual(OS.isAllowed(combo), false, combo);
    assert.strictEqual(OS.isForbidden(combo), true, combo);
  });
});

test('bindKeys refuses forbidden and unknown combos', () => {
  const target = {addEventListener() {}, removeEventListener() {}};
  NEVER.concat(['Ctrl+P', 'Ctrl+H', 'Ctrl+Shift+Z', 'Alt+ArrowLeft', 'F5', 'Ctrl+R']).forEach((combo) => {
    const map = {};
    map[combo] = () => {};
    assert.throws(() => OS.bindKeys(target, map), /not capturable/, combo);
  });
  const ok = {};
  WHITELIST.forEach((combo) => { ok[combo] = () => {}; });
  assert.strictEqual(typeof OS.bindKeys(target, ok), 'function');
});

test('key events normalise the way Chrome reports them (Cmd counts as Ctrl)', () => {
  const ev = (key, mods) => Object.assign({key: key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false}, mods || {});
  assert.strictEqual(OS.normalize(ev('c', {ctrlKey: true})), 'Ctrl+C');
  assert.strictEqual(OS.normalize(ev('z', {metaKey: true})), 'Ctrl+Z');
  assert.strictEqual(OS.normalize(ev('ArrowDown', {shiftKey: true})), 'Shift+ArrowDown');
  assert.strictEqual(OS.normalize(ev('ArrowLeft', {ctrlKey: true, shiftKey: true})), 'Ctrl+Shift+ArrowLeft');
  assert.strictEqual(OS.normalize(ev('F2')), 'F2');
  assert.strictEqual(OS.normalize(ev('Esc')), 'Escape');
  assert.strictEqual(OS.normalize(ev('A', {shiftKey: true})), 'A');
  assert.strictEqual(OS.normalize(ev('Tab', {altKey: true})), 'Alt+Tab');
  assert.strictEqual(OS.isAllowed(OS.normalize(ev('w', {ctrlKey: true}))), false);
});

function shortcutStrings(src) {
  const out = [];
  const re = /'((?:Ctrl|Alt|Shift|Meta)\+[A-Za-z0-9+]*[A-Za-z0-9])'/g;
  let m;
  while ((m = re.exec(src))) {
    out.push(m[1]);
  }
  return out;
}

test('every shortcut string in the Week 2 sources is whitelisted', () => {
  ['appengine/lessons/kit-os.js', 'appengine/lessons/precision.js', 'appengine/lessons/precision-bank.js'].forEach((rel) => {
    let src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    // The kit's own FORBIDDEN list names the bad combos on purpose.
    src = src.replace(/var FORBIDDEN = \[[\s\S]*?\];/, '');
    const found = shortcutStrings(src);
    assert.ok(found.length > 0 || rel.indexOf('bank') === -1, rel);
    found.forEach((combo) => {
      assert.ok(OS.isAllowed(combo), rel + ' uses ' + combo);
    });
    NEVER.filter((combo) => combo.indexOf('+') !== -1).forEach((combo) => {
      assert.strictEqual(src.indexOf("'" + combo + "'"), -1, rel + ' mentions ' + combo);
    });
  });
});

test('every shortcut string in the Week 4 sources (Evening Rush, Market Ledger) is whitelisted', () => {
  ['appengine/lessons/rush.js', 'appengine/lessons/rush-bank.js', 'appengine/lessons/art/rush-art.js'].forEach((rel) => {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    shortcutStrings(src).forEach((combo) => {
      assert.ok(OS.isAllowed(combo), rel + ' uses ' + combo);
    });
    NEVER.filter((combo) => combo.indexOf('+') !== -1).forEach((combo) => {
      assert.strictEqual(src.indexOf("'" + combo + "'"), -1, rel + ' mentions ' + combo);
    });
  });
  // The ledger binds its keys through the kit, which throws on anything else.
  const ledger = fs.readFileSync(path.join(ROOT, 'appengine/lessons/rush.js'), 'utf8');
  assert.ok(/ThinkaOS\.bindKeys\(document, \{\s*'Ctrl\+S'/.test(ledger));
});

test('every shortcut string in the Week 5 sources (Karoo Trails, Relays, Network Lab) is whitelisted', () => {
  ['appengine/lessons/route.js', 'appengine/lessons/route-bank.js', 'appengine/lessons/art/route-art.js',
    'appengine/common/thinka_solver.js'].forEach((rel) => {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    shortcutStrings(src).forEach((combo) => {
      assert.ok(OS.isAllowed(combo), rel + ' uses ' + combo);
    });
    NEVER.filter((combo) => combo.indexOf('+') !== -1).forEach((combo) => {
      assert.strictEqual(src.indexOf("'" + combo + "'"), -1, rel + ' mentions ' + combo);
    });
  });
  // Trails bind only Enter (run), Delete (remove a block) and Escape.
  const route = fs.readFileSync(path.join(ROOT, 'appengine/lessons/route.js'), 'utf8');
  const keys = route.match(/onKeys\(ctx, \{([\s\S]*?)\n {4}\}\);/);
  assert.ok(keys, 'trail keys are bound through onKeys');
  (keys[1].match(/^\s{6}(\w+):/gm) || []).map((k) => k.trim().replace(':', '')).forEach((k) => {
    assert.ok(OS.isAllowed(k), 'route binds ' + k);
  });
});

test('every shortcut string in the Week 6 sources (Fynbos Garden, jump relays, Seed Bank) is whitelisted', () => {
  ['appengine/lessons/planner.js', 'appengine/lessons/planner-bank.js', 'appengine/lessons/art/planner-art.js'].forEach((rel) => {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    shortcutStrings(src).forEach((combo) => {
      assert.ok(OS.isAllowed(combo), rel + ' uses ' + combo);
    });
    NEVER.filter((combo) => combo.indexOf('+') !== -1).forEach((combo) => {
      assert.strictEqual(src.indexOf("'" + combo + "'"), -1, rel + ' mentions ' + combo);
    });
  });
  // The gardens and the Seed Bank bind only Enter (run), Delete (remove a block) and Escape, and never inside a text field.
  const planner = fs.readFileSync(path.join(ROOT, 'appengine/lessons/planner.js'), 'utf8');
  const blocks = planner.match(/onKeys\(ctx, \{([\s\S]*?)\n {4}\}\);/g) || [];
  assert.ok(blocks.length >= 2, 'the garden and the Seed Bank bind keys through onKeys');
  blocks.forEach((block) => {
    (block.match(/^\s{6}(\w+):/gm) || []).map((k) => k.trim().replace(':', '')).forEach((k) => {
      assert.ok(['Enter', 'Delete', 'Escape'].indexOf(k) !== -1 && OS.isAllowed(k), 'planner binds ' + k);
    });
  });
  assert.ok(/t\.tagName === 'TEXTAREA' \|\| t\.tagName === 'INPUT' \|\| t\.tagName === 'SELECT'/.test(planner), 'keys never fire inside a text field');
});

test('every shortcut string in the Week 7 sources (Tidepool Coast, console loops, Survey Loop) is whitelisted', () => {
  ['appengine/lessons/tides.js', 'appengine/lessons/tides-bank.js', 'appengine/lessons/art/tides-art.js'].forEach((rel) => {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    shortcutStrings(src).forEach((combo) => {
      assert.ok(OS.isAllowed(combo), rel + ' uses ' + combo);
    });
    NEVER.filter((combo) => combo.indexOf('+') !== -1).forEach((combo) => {
      assert.strictEqual(src.indexOf("'" + combo + "'"), -1, rel + ' mentions ' + combo);
    });
  });
  // The tide puzzles bind only Enter (run), Delete (remove a block) and Escape, and never inside a text field.
  const tides = fs.readFileSync(path.join(ROOT, 'appengine/lessons/tides.js'), 'utf8');
  const blocks = tides.match(/onKeys\(ctx, \{([\s\S]*?)\n {4}\}\);/g) || [];
  assert.ok(blocks.length >= 1, 'the tide puzzles bind keys through onKeys');
  blocks.forEach((block) => {
    (block.match(/^\s{6}(\w+):/gm) || []).map((k) => k.trim().replace(':', '')).forEach((k) => {
      assert.ok(['Enter', 'Delete', 'Escape'].indexOf(k) !== -1 && OS.isAllowed(k), 'tides binds ' + k);
    });
  });
  assert.ok(/t\.tagName === 'TEXTAREA' \|\| t\.tagName === 'INPUT' \|\| t\.tagName === 'SELECT'/.test(tides), 'keys never fire inside a text field');
  // The console screen steers with the arrow keys only (once clicked), all capturable.
  const keyMap = tides.match(/var keyMap = \{([^}]*)\}/);
  assert.ok(keyMap, 'the console keys are listed in one place');
  (keyMap[1].match(/(\w+):/g) || []).map((k) => k.replace(':', '')).forEach((k) => {
    assert.ok(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(k) !== -1 && OS.isAllowed(k), 'the console binds ' + k);
  });
  // No keydown handler anywhere else in the Week 7 files.
  assert.strictEqual((tides.match(/addEventListener\('keydown'/g) || []).length, 2, 'onKeys and the console screen only');
});

test('every shortcut string in the Week 8 sources (Signal Tower, Fix it, launch, Play-Swap, showcase) is whitelisted', () => {
  const files = ['appengine/lessons/launch.js', 'appengine/lessons/launch-bank.js', 'appengine/lessons/art/launch-art.js',
    'appengine/common/cart_player.js', 'appengine/common/cart_sandbox.js', 'appengine/playswap.js', 'appengine/lessons/showcase.js',
    'appengine/common/showcase_art.js'];
  files.forEach((rel) => {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    shortcutStrings(src).forEach((combo) => {
      assert.ok(OS.isAllowed(combo), rel + ' uses ' + combo);
    });
    NEVER.filter((combo) => combo.indexOf('+') !== -1).forEach((combo) => {
      assert.strictEqual(src.indexOf("'" + combo + "'"), -1, rel + ' mentions ' + combo);
    });
  });
  // The module binds only Enter (run) and the arrow keys (the trail lamp), never inside a text field or the game screen.
  const launch = fs.readFileSync(path.join(ROOT, 'appengine/lessons/launch.js'), 'utf8');
  // Each onKeys(ctx, {...}) map, read by matching braces; its top-level keys are the bound keys.
  const maps = [];
  let at = launch.indexOf('onKeys(ctx, {');
  while (at !== -1) {
    let i = launch.indexOf('{', at);
    const start = i;
    let depth = 0;
    for (; i < launch.length; i++) {
      if (launch[i] === '{') depth++;
      if (launch[i] === '}' && --depth === 0) break;
    }
    const body = launch.slice(start + 1, i);
    let d = 0;
    let top = '';
    for (const ch of body) {
      if (ch === '{') d++;
      if (d === 0) top += ch;
      if (ch === '}') d--;
    }
    maps.push((top.match(/(\w+):\s*function/g) || []).map((k) => k.replace(/:\s*function/, '')));
    at = launch.indexOf('onKeys(ctx, {', i);
  }
  assert.ok(maps.length >= 2, 'the Studio Blocks desk and the trail lamp bind keys through onKeys');
  maps.forEach((keys) => {
    assert.ok(keys.length > 0);
    keys.forEach((k) => {
      assert.ok(['Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(k) !== -1 && OS.isAllowed(k), 'launch binds ' + k);
    });
  });
  assert.ok(/t\.tagName === 'TEXTAREA' \|\| t\.tagName === 'INPUT' \|\| t\.tagName === 'SELECT' \|\| t\.tagName === 'CANVAS'/.test(launch),
    'keys never fire inside a text field or while the game screen has focus');
  assert.strictEqual((launch.match(/addEventListener\('keydown'/g) || []).length, 1, 'one keydown handler (onKeys); fields only listen for Enter');
  assert.ok(/event\.key === 'Enter'/.test(launch), 'a field submits on Enter only');
  // The cart player steers with the arrow keys (or W A S D) and starts on Space or Enter: all capturable.
  const player = fs.readFileSync(path.join(ROOT, 'appengine/common/cart_player.js'), 'utf8');
  const map = player.match(/var KEYMAP = \{([^}]*)\}/);
  assert.ok(map, 'the player keys are listed in one place');
  (map[1].match(/(\w+):/g) || []).map((k) => k.replace(':', '')).forEach((k) => {
    assert.ok(/^(Arrow(Up|Down|Left|Right)|[wasdWASD])$/.test(k) && (k.length === 1 || OS.isAllowed(k)), 'the player binds ' + k);
  });
  // Play-Swap and the Grades 1–3 maker bind no shortcuts of their own.
  ['appengine/playswap.js', 'appengine/lessons/showcase.js'].forEach((rel) => {
    assert.strictEqual(/addEventListener\('key(down|up)'/.test(fs.readFileSync(path.join(ROOT, rel), 'utf8')), false, rel);
  });
});

test('speedrun hints only teach whitelisted keys', () => {
  [7, 8, 9].forEach((grade) => {
    for (let seed = 1; seed <= 20; seed++) {
      sandbox.PrecisionBank.speedrun(grade, seed).tasks.forEach((task) => {
        (task.keys.keys || []).forEach((combo) => {
          assert.ok(OS.isAllowed(combo), task.kind + ' hints ' + combo);
        });
      });
    }
  });
});

test('keyboard-only tasks never need the mouse', () => {
  const mouseOnly = ['snap', 'sort-size', 'cat-sort', 'cat-zip', 'range-move', 'cat-ext', 'cat-search'];
  [8, 9].forEach((grade) => {
    for (let seed = 1; seed <= 20; seed++) {
      sandbox.PrecisionBank.speedrun(grade, seed).tasks.filter((t) => t.kb).forEach((task) => {
        assert.strictEqual(mouseOnly.indexOf(task.kind), -1, task.kind);
        assert.ok((task.keys.keys || []).length > 0, task.kind + ' has a key route');
      });
    }
  });
});

console.log('\n' + passed + ' tests passed');
