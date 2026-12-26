/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 2 data and rules for module `precision` (Grades 4–9). No DOM, so
 * build/test_precision.js loads it in Node.
 *
 * Pixel Forge (Gr 4–6): a bank of 40 blueprint sprites, the pixel tools
 * (fill, line, mirror, select-move), click par and scoring.
 * Desk Speedrun (Gr 7–9): ten seeded Signal OS tasks per grade, with
 * CAT file-management tasks for Gr 8–9 and keyboard-only segments.
 */
(function(root) {
  // ---------------------------------------------------------------------
  // Seeded randomness (mulberry32, same as ThinkaKit.rng).

  function rng(seed) {
    var state = (Number(seed) || 1) >>> 0;
    return function() {
      state |= 0;
      state = state + 0x6D2B79F5 | 0;
      var t = Math.imul(state ^ state >>> 15, 1 | state);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function pick(rand, list) {
    return list[Math.floor(rand() * list.length) % list.length];
  }

  function shuffle(rand, list) {
    var out = list.slice();
    var i;
    var j;
    var tmp;
    for (i = out.length - 1; i > 0; i--) {
      j = Math.floor(rand() * (i + 1));
      tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  // ---------------------------------------------------------------------
  // Blueprint bank. Letters are Signal & Paper colours; '.' is empty.

  var INK = {
    k: '#241C35', e: '#FF5A1F', s: '#FFC233', y: '#FFE066', j: '#8B6CF6', p: '#FF6FA3',
    f: '#1FA463', t: '#14B8A6', b: '#3FA9F5', o: '#C9772B', n: '#3A2F5E'
  };
  var DECOYS = ['k', 'b', 'p', 'f', 'e', 's', 'j', 't'];

  /** Mirror each left-half row into a full symmetric row. */
  function sym(rows) {
    return rows.map(function(row) {
      return row + row.split('').reverse().join('');
    });
  }

  function scale2(rows) {
    var out = [];
    rows.forEach(function(row) {
      var wide = row.split('').map(function(ch) { return ch + ch; }).join('');
      out.push(wide, wide);
    });
    return out;
  }

  var S8 = {
    heart: ['........', '.ee..ee.', 'eeeeeeee', 'eeeeeeee', '.eeeeee.', '..eeee..', '...ee...', '........'],
    star: ['...ss...', '...ss...', 'ssssssss', '.ssssss.', '..ssss..', '.ss..ss.', 'ss....ss', '........'],
    moon: ['..yyy...', '.yy.....', 'yy......', 'yy......', 'yy......', '.yy.....', '..yyy...', '........'],
    leaf: ['......ff', '....ffff', '..ffffff', '.ffffff.', '.fffff..', 'ffff....', 'ff......', 'f.......'],
    hut: ['...oo...', '..oooo..', '.oooooo.', 'oooooooo', '.oo..oo.', '.oo..oo.', '.oooooo.', '........'],
    firefly: ['..y..y..', '...yy...', '..kkkk..', '.kkkkkk.', '.kyyyyk.', '..yyyy..', '...yy...', '........'],
    mushroom: ['..eeee..', '.eseese.', 'eeeeeeee', 'esseesse', '...ss...', '...ss...', '..ssss..', '........'],
    tree: ['..ffff..', '.ffffff.', 'ffffffff', 'ffffffff', '.ffffff.', '...oo...', '...oo...', '..oooo..'],
    potion: ['...kk...', '...kk...', '..kkkk..', '.k....k.', 'k.jjjj.k', 'kjjjjjjk', 'kjjjjjjk', '.kkkkkk.'],
    bot: ['.kkkkkk.', 'keeeeeek', 'keyeeyek', 'keeeeeek', 'kekkkkek', 'keeeeeek', '.kkkkkk.', '..k..k..'],
    protea: ['.p.pp.p.', '.pppppp.', 'ppsssspp', 'ppsssspp', '.pppppp.', '...ff...', '.f.ff.f.', '..ffff..'],
    jar: ['.kkkkkk.', '..k..k..', '.kbbbbk.', 'kbbyybbk', 'kbyyyybk', 'kbbyybbk', 'kbbbbbbk', '.kkkkkk.'],
    ghost: ['..jjjj..', '.jjjjjj.', 'jjkjjkjj', 'jjkjjkjj', 'jpjjjjpj', 'jjjjjjjj', 'jjjjjjjj', 'jj.jj.jj']
  };

  var S12 = {
    diamond: ['.....bb.....', '....b..b....', '...b....b...', '..b......b..', '.b........b.', 'b..........b',
      'b..........b', '.b........b.', '..b......b..', '...b....b...', '....b..b....', '.....bb.....'],
    window: ['kkkkkkkkkkkk', 'k....kk....k', 'k....kk....k', 'k....kk....k', 'k....kk....k', 'kkkkkkkkkkkk',
      'kkkkkkkkkkkk', 'k....kk....k', 'k....kk....k', 'k....kk....k', 'k....kk....k', 'kkkkkkkkkkkk'],
    bolt: ['.......sss..', '......sss...', '.....sss....', '....sss.....', '...ssssssss.', '..ssssssss..',
      '.......sss..', '......sss...', '.....sss....', '....sss.....', '...ss.......', '..s.........'],
    arrow: ['.....ee.....', '....eeee....', '...eeeeee...', '..eeeeeeee..', '.eeeeeeeeee.', 'eeeeeeeeeeee',
      '....eeee....', '....eeee....', '....eeee....', '....eeee....', '....eeee....', '....eeee....'],
    ring: ['....tttt....', '..tt....tt..', '.t........t.', '.t........t.', 't..........t', 't..........t',
      't..........t', 't..........t', '.t........t.', '.t........t.', '..tt....tt..', '....tttt....'],
    sun: sym(['.....e', '.e...e', '..e...', '....ss', '...sss', 'ee.sss', 'ee.sss', '...sss', '....ss', '..e...',
      '.e...e', '.....e']),
    shield: sym(['kkkkkk', 'kbbbbb', 'kbbbbb', 'kbbbbb', 'kbbbbb', 'kbbbbb', '.kbbbb', '.kbbbb', '..kbbb',
      '...kbb', '....kb', '.....k']),
    planet: ['............', '............', '....jjjj....', '...jjjjjj...', '..jjjjjjjj..', 'ssssssssssss',
      '.ssjjjjjjss.', '..jjjjjjjj..', '...jjjjjj...', '....jjjj....', '............', '............'],
    balloon: ['....pppp....', '...pppppp...', '..pppppppp..', '..pppppppp..', '..pppppppp..', '...pppppp...',
      '....pppp....', '.....pp.....', '......k.....', '.....k......', '......k.....', '.....k......'],
    thinka: ['.....y......', '.....k......', '..kkkkkkkk..', '..kbbbbbbk..', '..kbkbbkbk..', '..kbbbbbbk..',
      '..kkkkkkkk..', '.keeeeeeeek.', '.keeyeeeeek.', '.keeeeeeeek.', '..kkkkkkkk..', '...kk..kk...'],
    lantern: sym(['....kk', '...k..', '..kkkk', '.koooo', '.koyyy', '.koyyy', '.koyyy', '.koyyy', '.koooo',
      '..kkkk', '...kkk', '......']),
    jacaranda: ['...jjjjjj...', '..jjpjjjjj..', '.jjjjjjpjjj.', '.jpjjjjjjjj.', '.jjjjjpjjjj.', '..jjjjjjjj..',
      '...jjjjjj...', '.....oo.....', '.....oo.....', '....oooo....', '...oo..oo...', '............'],
    gem: sym(['.kkk..', 'kpppk.', 'kpsppk', 'kppppp', 'kppppp', 'kppppp', '.kpppp', '..kppp', '...kpp', '....kp',
      '.....k', '......'])
  };

  var S16 = {
    heart: sym(['........', '..eeee..', '.eeeeee.', 'eeeeeeee', 'eeeeeeee', 'eeeeeeee', 'eeeeeeee', '.eeeeeee',
      '..eeeeee', '...eeeee', '....eeee', '.....eee', '......ee', '.......e', '........', '........']),
    crown: sym(['........', '........', 's.......', 'ss.....s', 'sss...ss', 'ssss.sss', 'ssssssss', 'ssssssss',
      'ssssssss', 'ssssssss', '........', 'ssssssss', 'ssssssss', '........', '........', '........']),
    invader: scale2(['..f..f..', '...ff...', '..ffff..', '.f.ff.f.', 'ffffffff', 'f.ffff.f', 'f.f..f.f', '...ff...']),
    moon: scale2(S8.moon),
    mushroom: sym(['.....eee', '...eeeee', '..eeesse', '.eeeesse', '.eeeeeee', 'eessseee', 'eessseee', 'eeeeeeee',
      '.eeeeeee', '....ssss', '....ssss', '....ssss', '....ssss', '...sssss', '........', '........']),
    tree: scale2(S8.tree),
    potion: scale2(S8.potion),
    firefly: scale2(S8.firefly),
    thinka: sym(['.......y', '.......k', '.......k', '..kkkkkk', '..kbbbbb', '..kbkkbb', '..kbkkbb', '..kbbbbb',
      '..kbbkkk', '..kkkkkk', '.keeeeee', 'keeeeeee', 'keeyyeee', 'keeeeeee', '.keeeeee', '..kk..kk']),
    lantern: sym(['......kk', '.....k..', '....kkkk', '...koooo', '...koyyy', '..koyyyy', '..koyyyy', '..koyyyy',
      '..koyyyy', '..koyyyy', '...koyyy', '...koooo', '....kkkk', '.....kkk', '........', '........']),
    protea: sym(['...p..p.', '..pp.pp.', '..pppppp', '.ppppppp', '.pppssss', 'pppsssss', '.ppsssss', '.ppppsss',
      '..pppppp', '...ppppp', '.......f', '.......f', '...ff..f', '....ff.f', '.....fff', '.......f']),
    crest: sym(['kkkkkkkk', 'kbbbbbss', 'kbbbbbss', 'kbbbbbss', 'kbbbbbss', 'kbbbbbss', 'kbbbbbss', '.kbbbbss',
      '.kbbbbss', '..kbbbss', '..kbbbss', '...kbbss', '....kbss', '.....kss', '......kk', '........']),
    jar: scale2(S8.jar),
    ghost: scale2(S8.ghost)
  };

  var NAMES = {
    heart: 'Heart', star: 'Star', moon: 'Moon', leaf: 'Leaf', hut: 'Hut', firefly: 'Firefly',
    mushroom: 'Mushroom', tree: 'Thorn tree', potion: 'Potion', bot: 'Bot face', protea: 'Protea',
    jar: 'Firefly jar', ghost: 'Ghost', diamond: 'Diamond', window: 'Window', bolt: 'Bolt',
    arrow: 'Arrow', ring: 'Ring', sun: 'Sun', shield: 'Shield', planet: 'Planet', balloon: 'Balloon',
    thinka: 'Thinka Bot', lantern: 'Lantern', jacaranda: 'Jacaranda', gem: 'Heart gem',
    crown: 'Crown', invader: 'Invader', crest: 'Crest'
  };

  // Round 1 copies a shape, round 2 adds a colour, round 3 adds an outline or symmetry.
  var TIERS = {
    8: {1: ['heart', 'star', 'moon', 'leaf', 'hut'], 2: ['firefly', 'mushroom', 'tree', 'potion'],
      3: ['bot', 'protea', 'jar', 'ghost']},
    12: {1: ['diamond', 'window', 'bolt', 'arrow', 'ring'], 2: ['sun', 'shield', 'planet', 'balloon'],
      3: ['thinka', 'lantern', 'jacaranda', 'gem']},
    16: {1: ['heart', 'crown', 'invader', 'moon'], 2: ['mushroom', 'tree', 'potion', 'firefly'],
      3: ['thinka', 'lantern', 'protea', 'crest', 'jar', 'ghost']}
  };

  var INTRODUCES = {1: 'a shape', 2: 'a second colour', 3: 'an outline'};

  var FORGE = {
    4: {size: 8, colours: 3, tools: ['pencil', 'fill'], slack: 0.40, timer: false, hero: 12},
    5: {size: 12, colours: 4, tools: ['pencil', 'fill', 'line'], slack: 0.25, timer: true, hero: 16},
    6: {size: 16, colours: 4, tools: ['pencil', 'fill', 'line', 'mirror', 'select'], slack: 0.15, timer: true,
      hero: 16, frames: 2}
  };

  function forgeSpec(grade) {
    var g = Math.max(4, Math.min(6, Number(grade) || 5));
    return FORGE[g];
  }

  function bankRows(size) {
    return size === 8 ? S8 : (size === 12 ? S12 : S16);
  }

  function allBlueprints() {
    var out = [];
    [8, 12, 16].forEach(function(size) {
      [1, 2, 3].forEach(function(tier) {
        TIERS[size][tier].forEach(function(key) {
          out.push(blueprint(size, key, tier));
        });
      });
    });
    return out;
  }

  /** Build a blueprint: colour letters → palette slots 1..n, grid of slots. */
  function blueprint(size, key, tier) {
    var rows = bankRows(size)[key];
    var letters = [];
    var grid = [];
    rows.forEach(function(row) {
      row.split('').forEach(function(ch) {
        if (ch !== '.' && letters.indexOf(ch) === -1) {
          letters.push(ch);
        }
      });
    });
    rows.forEach(function(row) {
      row.split('').forEach(function(ch) {
        grid.push(ch === '.' ? 0 : letters.indexOf(ch) + 1);
      });
    });
    return {
      id: size + ':' + key,
      key: key,
      name: NAMES[key] || key,
      size: size,
      w: size,
      h: size,
      tier: tier,
      introduces: INTRODUCES[tier],
      letters: letters,
      palette: letters.map(function(ch) { return INK[ch]; }),
      grid: grid,
      symmetric: isSymmetric(grid, size, size)
    };
  }

  function isSymmetric(grid, w, h) {
    var x;
    var y;
    for (y = 0; y < h; y++) {
      for (x = 0; x < Math.floor(w / 2); x++) {
        if (grid[y * w + x] !== grid[y * w + (w - 1 - x)]) {
          return false;
        }
      }
    }
    return true;
  }

  /** Pad the palette with decoys so Gr 4 sees 3 swatches and Gr 5–6 see 4. */
  function withDecoys(bp, count, rand) {
    var letters = bp.letters.slice();
    var pool = shuffle(rand, DECOYS.filter(function(ch) { return letters.indexOf(ch) === -1; }));
    while (letters.length < count && pool.length) {
      letters.push(pool.shift());
    }
    var out = Object.assign({}, bp);
    out.letters = letters;
    out.palette = letters.map(function(ch) { return INK[ch]; });
    return out;
  }

  // ---------------------------------------------------------------------
  // Pixel tools. A grid is a flat array of palette slots (0 = empty).

  function floodFill(grid, w, h, x, y, value) {
    var out = grid.slice();
    var from = out[y * w + x];
    var stack = [[x, y]];
    var cell;
    var cx;
    var cy;
    if (from === value) {
      return out;
    }
    while (stack.length) {
      cell = stack.pop();
      cx = cell[0];
      cy = cell[1];
      if (cx < 0 || cy < 0 || cx >= w || cy >= h || out[cy * w + cx] !== from) {
        continue;
      }
      out[cy * w + cx] = value;
      stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
    }
    return out;
  }

  function lineCells(x0, y0, x1, y1) {
    var cells = [];
    var dx = Math.abs(x1 - x0);
    var dy = -Math.abs(y1 - y0);
    var sx = x0 < x1 ? 1 : -1;
    var sy = y0 < y1 ? 1 : -1;
    var err = dx + dy;
    var e2;
    for (;;) {
      cells.push([x0, y0]);
      if (x0 === x1 && y0 === y1) {
        break;
      }
      e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
    return cells;
  }

  function paintCells(grid, w, h, cells, value, mirror) {
    var out = grid.slice();
    cells.forEach(function(c) {
      if (c[0] < 0 || c[1] < 0 || c[0] >= w || c[1] >= h) {
        return;
      }
      out[c[1] * w + c[0]] = value;
      if (mirror) {
        out[c[1] * w + (w - 1 - c[0])] = value;
      }
    });
    return out;
  }

  /** Move the pixels inside rect by (dx, dy). The source becomes empty. */
  function moveSelection(grid, w, h, rect, dx, dy) {
    var out = grid.slice();
    var lifted = [];
    var x;
    var y;
    for (y = rect.y; y < rect.y + rect.h; y++) {
      for (x = rect.x; x < rect.x + rect.w; x++) {
        if (x >= 0 && y >= 0 && x < w && y < h) {
          lifted.push([x, y, grid[y * w + x]]);
          out[y * w + x] = 0;
        }
      }
    }
    lifted.forEach(function(c) {
      var nx = c[0] + dx;
      var ny = c[1] + dy;
      if (nx >= 0 && ny >= 0 && nx < w && ny < h && c[2]) {
        out[ny * w + nx] = c[2];
      }
    });
    return out;
  }

  function accuracy(grid, target) {
    var same = 0;
    var i;
    for (i = 0; i < target.length; i++) {
      if ((grid[i] || 0) === target[i]) {
        same++;
      }
    }
    return Math.floor(same / target.length * 100);
  }

  function diffCells(grid, target) {
    var out = [];
    var i;
    for (i = 0; i < target.length; i++) {
      if ((grid[i] || 0) !== target[i]) {
        out.push(i);
      }
    }
    return out;
  }

  // ---------------------------------------------------------------------
  // Click par. The expert paints each patch of one colour the cheap way:
  // one fill press if an outline already encloses it, otherwise one drag
  // (or line) per row or per column, whichever is fewer. Straight
  // diagonal runs of single pixels are one line each. Mirror halves the
  // work on symmetric sprites. Select-move fixes a slipped part in two.

  function runs(cells, horizontal) {
    var keyed = {};
    var count = 0;
    cells.forEach(function(c) {
      var line = horizontal ? c[1] : c[0];
      (keyed[line] = keyed[line] || []).push(horizontal ? c[0] : c[1]);
    });
    Object.keys(keyed).forEach(function(line) {
      var list = keyed[line].sort(function(a, b) { return a - b; });
      count++;
      for (var i = 1; i < list.length; i++) {
        if (list[i] !== list[i - 1] + 1) {
          count++;
        }
      }
    });
    return count;
  }

  function enclosed(grid, w, h, cells) {
    var inPatch = {};
    var seen = {};
    var stack = [];
    cells.forEach(function(c) {
      inPatch[c[1] * w + c[0]] = 1;
    });
    stack.push(cells[0]);
    seen[cells[0][1] * w + cells[0][0]] = 1;
    while (stack.length) {
      var c = stack.pop();
      var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (var d = 0; d < 4; d++) {
        var nx = c[0] + dirs[d][0];
        var ny = c[1] + dirs[d][1];
        var k = ny * w + nx;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen[k]) {
          continue;
        }
        if (grid[k] === 0) {
          return false;
        }
        if (inPatch[k]) {
          seen[k] = 1;
          stack.push([nx, ny]);
        }
      }
    }
    return true;
  }

  function strokes(grid, w, h, value, opts) {
    var seen = {};
    var cost = 0;
    var x;
    var y;
    var half = opts && opts.mirror ? Math.ceil(w / 2) : w;
    var singles = [];
    function at(cx, cy) {
      return cx >= 0 && cy >= 0 && cx < w && cy < h && grid[cy * w + cx] === value;
    }
    for (y = 0; y < h; y++) {
      for (x = 0; x < w; x++) {
        if (!at(x, y) || seen[y * w + x]) {
          continue;
        }
        var stack = [[x, y]];
        var cells = [];
        seen[y * w + x] = 1;
        while (stack.length) {
          var c = stack.pop();
          cells.push(c);
          [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function(d) {
            var nx = c[0] + d[0];
            var ny = c[1] + d[1];
            if (at(nx, ny) && !seen[ny * w + nx]) {
              seen[ny * w + nx] = 1;
              stack.push([nx, ny]);
            }
          });
        }
        var mine = cells.filter(function(cell) { return cell[0] < half; });
        if (!mine.length) {
          continue;
        }
        if (cells.length === 1) {
          singles.push(cells[0]);
        } else if (enclosed(grid, w, h, cells)) {
          cost++;
        } else {
          cost += Math.min(runs(mine, true), runs(mine, false));
        }
      }
    }
    var used = {};
    singles.forEach(function(c) {
      var key = c[1] * w + c[0];
      if (used[key]) {
        return;
      }
      var best = [c];
      [[1, 1], [1, -1]].forEach(function(d) {
        var run = [c];
        var nx = c[0] + d[0];
        var ny = c[1] + d[1];
        while (singles.some(function(s) { return s[0] === nx && s[1] === ny && !used[ny * w + nx]; })) {
          run.push([nx, ny]);
          nx += d[0];
          ny += d[1];
        }
        if (run.length > best.length) {
          best = run;
        }
      });
      best.forEach(function(s) {
        used[s[1] * w + s[0]] = 1;
      });
      cost++;
    });
    return cost;
  }

  function expertClicks(bp, tools, start) {
    var mirror = tools.indexOf('mirror') !== -1 && bp.symmetric;
    var total = 0;
    var i;
    for (i = 1; i <= bp.letters.length; i++) {
      if (start && start.kind === 'offset' && i === start.slot) {
        total += 2;
        continue;
      }
      if (bp.grid.indexOf(i) !== -1) {
        total += strokes(bp.grid, bp.w, bp.h, i, {mirror: mirror});
      }
    }
    return Math.max(1, total);
  }

  function clickPar(bp, grade, start) {
    var spec = forgeSpec(grade);
    return Math.ceil(expertClicks(bp, spec.tools, start) * (1 + spec.slack));
  }

  /** Base 500 at 100%, up to +300 for staying inside par, −50 per miss or ghost. */
  function forgeScore(clicks, par, misses, ghosts) {
    var bonus = clicks <= par ? 300 : Math.max(0, 300 - 30 * (clicks - par));
    return Math.max(100, 500 + bonus - 50 * (Number(misses) || 0) - 50 * (Number(ghosts) || 0));
  }

  /**
   * Three rounds at tiers 1, 2, 3 for the grade, no sprite twice. Gr 6
   * round 3 starts with its outline slipped, so select-move pays off.
   */
  function forgeRounds(grade, seed) {
    var spec = forgeSpec(grade);
    var rand = rng((Number(seed) || 1) ^ 0x5eed);
    var used = {};
    var rounds = [];
    [1, 2, 3].forEach(function(tier) {
      var pool = TIERS[spec.size][tier].filter(function(key) { return !used[key]; });
      var key = pick(rand, pool);
      var bp = withDecoys(blueprint(spec.size, key, tier), spec.colours, rand);
      var start = null;
      used[key] = 1;
      if (spec.tools.indexOf('select') !== -1 && tier === 3) {
        // The ink outline slips if it can; otherwise the biggest colour that can.
        var order = bp.letters.map(function(ch, i) {
          return {slot: i + 1, ink: ch === 'k', n: bp.grid.filter(function(v) { return v === i + 1; }).length};
        }).filter(function(c) { return c.n > 0; }).sort(function(a, b) {
          return (b.ink - a.ink) || (b.n - a.n);
        });
        var slot = 0;
        var shift = null;
        order.some(function(c) {
          shift = safeShift(bp.grid, bp.w, bp.h, c.slot);
          slot = c.slot;
          return !!shift;
        });
        if (shift) {
          start = {kind: 'offset', slot: slot, dx: shift.dx, dy: shift.dy};
          bp.start = start;
          bp.startGrid = offsetGrid(bp.grid, bp.w, bp.h, slot, start.dx, start.dy);
        }
      }
      bp.round = tier;
      bp.tools = spec.tools.slice();
      bp.par = clickPar(bp, grade, start);
      bp.expert = expertClicks(bp, spec.tools, start);
      rounds.push(bp);
    });
    return rounds;
  }

  /** A slip that keeps every outline pixel on the canvas, so a move undoes it. */
  function safeShift(grid, w, h, slot) {
    var minX = w;
    var maxX = -1;
    var minY = h;
    var maxY = -1;
    var i;
    for (i = 0; i < grid.length; i++) {
      if (grid[i] === slot) {
        minX = Math.min(minX, i % w);
        maxX = Math.max(maxX, i % w);
        minY = Math.min(minY, Math.floor(i / w));
        maxY = Math.max(maxY, Math.floor(i / w));
      }
    }
    if (maxX < 0) {
      return null;
    }
    function pickShift(lo, hi, size, want) {
      var d;
      for (d = want; d >= 1; d--) {
        if (hi + d < size) {
          return d;
        }
        if (lo - d >= 0) {
          return -d;
        }
      }
      return 0;
    }
    var dx = pickShift(minX, maxX, w, 2);
    var dy = pickShift(minY, maxY, h, 1);
    return dx || dy ? {dx: dx, dy: dy} : null;
  }

  function offsetGrid(grid, w, h, slot, dx, dy) {
    var out = [];
    var x;
    var y;
    for (y = 0; y < h; y++) {
      for (x = 0; x < w; x++) {
        out.push(0);
      }
    }
    for (y = 0; y < h; y++) {
      for (x = 0; x < w; x++) {
        if (grid[y * w + x] === slot && x + dx >= 0 && y + dy >= 0 && x + dx < w && y + dy < h) {
          out[(y + dy) * w + x + dx] = slot;
        }
      }
    }
    return out;
  }

  /** Starter heroes, so nobody faces a blank page (pick, then make it yours). */
  var HERO_STARTERS = {
    runner: sym(['........', '.....111', '....1111', '....1221', '....1222', '.....222', '....3333', '...33333',
      '..3.3333', '....3333', '....3333', '.....4.4', '.....4..', '....44..', '........', '........']),
    blob: sym(['........', '........', '.....111', '...11111', '..111111', '..112211', '..112211', '..111111',
      '..111111', '..113111', '...11333', '....1111', '........', '........', '........', '........']),
    bot: sym(['.......4', '.......1', '....1111', '...12222', '...12122', '...12222', '....1111', '...13333',
      '..133333', '..133433', '..133333', '...13333', '....1..1', '....1..1', '...11..1', '........'])
  };

  function starter(key, size) {
    var rows = HERO_STARTERS[key] || HERO_STARTERS.runner;
    var grid = [];
    var off = (16 - size) / 2;
    var x;
    var y;
    for (y = 0; y < size; y++) {
      for (x = 0; x < size; x++) {
        var ch = (rows[y + off] || '').charAt(x + off);
        grid.push(ch && ch !== '.' ? Number(ch) : 0);
      }
    }
    return grid;
  }

  // ---------------------------------------------------------------------
  // Desk Speedrun: ten Signal OS tasks per grade.

  var T0 = 1772450000;
  var ART = ['hero.png', 'jackal.png', 'tiles.png', 'coin.png', 'firefly.png', 'moon.png', 'bg_dusk.png',
    'protea.png', 'windpump.png', 'star.png', 'lamp.png', 'rock.png', 'cloud.png', 'gate.png'];
  var SFX = ['jump.wav', 'coin.wav', 'hit.wav', 'win.mp3', 'lose.mp3', 'theme.mp3'];
  var DOCS = ['story.docx', 'plan.xlsx', 'scores.csv', 'credits.md', 'controls.txt', 'budget.xlsx'];
  var CODE = ['main.js', 'enemy.js', 'level.json', 'sfx.js'];

  var SPEED_GRADES = {
    7: {par: 1.5, kb: 0, plan: ['range-move', 'rename', 'undo-delete', 'find-replace', 'sort-size', 'snap',
      'zoom', 'delete', 'copy-all', 'bold']},
    8: {par: 1.4, kb: 3, plan: ['range-move', 'rename', 'cat-ext', 'find-replace', 'cat-sort', 'snap',
      'cat-zip', 'kb:cat-name', 'kb:undo-delete', 'kb:zoom']},
    9: {par: 1.3, kb: 5, plan: ['range-move', 'cat-ext', 'cat-sort|cat-search', 'snap', 'cat-zip',
      'kb:rename', 'kb:find-replace', 'kb:undo-delete', 'kb:cat-name', 'kb:copy-all']}
  };

  var EXPERT_SEC = {
    'range-move': 8, rename: 6, 'undo-delete': 3, 'find-replace': 12, 'sort-size': 3, 'cat-sort': 5,
    snap: 4, zoom: 4, delete: 4, 'copy-all': 9, bold: 5, 'cat-ext': 10, 'cat-search': 9, 'cat-zip': 8,
    'cat-name': 20
  };

  var KEYS_FOR = {
    'range-move': {mouse: ['Click', 'Shift-click', 'Drag onto art'], keys: ['Ctrl+X', 'Ctrl+V']},
    rename: {mouse: ['Click'], keys: ['F2', 'Enter']},
    'undo-delete': {keys: ['Ctrl+Z']},
    'find-replace': {keys: ['Ctrl+F', 'Enter', 'Ctrl+S']},
    'sort-size': {mouse: ['Click the Size header']},
    'cat-sort': {mouse: ['Click a column header', 'Click']},
    snap: {mouse: ['Drag the title bar to the edge']},
    zoom: {mouse: ['Scroll'], keys: ['ArrowUp']},
    delete: {keys: ['ArrowDown', 'Delete']},
    'copy-all': {keys: ['Ctrl+A', 'Ctrl+C', 'Ctrl+ArrowUp', 'Enter', 'Ctrl+V']},
    bold: {mouse: ['Triple-click'], keys: ['Home', 'Shift+End', 'Ctrl+B']},
    'cat-ext': {mouse: ['Ctrl-click', 'Drag onto docs'], keys: ['Ctrl+X', 'Ctrl+V']},
    'cat-search': {keys: ['Ctrl+F', 'Ctrl+A', 'Ctrl+X', 'Ctrl+V']},
    'cat-zip': {mouse: ['Right-click', 'Compress']},
    'cat-name': {keys: ['ArrowDown', 'F2', 'Enter']}
  };

  function files(names, rand, base, dir) {
    return names.map(function(name, i) {
      var ext = name.split('.').pop();
      var size = {png: 9000, wav: 180000, mp3: 2600000, docx: 24000, xlsx: 15000, csv: 3000, md: 2000,
        txt: 1500, js: 6000, json: 4000, zip: 40000}[ext] || 5000;
      return {name: name, size: Math.round(size * (0.4 + rand() * 1.6)), modified: (base || T0) - i * 3600 -
        Math.floor(rand() * 3000) + (dir || 0)};
    });
  }

  function studio(rand, extra) {
    var tree = {
      name: 'Studio',
      children: [
        {name: 'art', children: []},
        {name: 'code', children: files(CODE.slice(0, 3), rand)},
        {name: 'docs', children: []},
        {name: 'inbox', children: []},
        {name: 'sfx', children: files(SFX.slice(0, 4), rand)}
      ]
    };
    (extra || []).forEach(function(fn) {
      fn(tree);
    });
    return tree;
  }

  function dir(tree, name) {
    return tree.children.filter(function(child) { return child.name === name; })[0];
  }

  function makeTask(kind, grade, rand, n, kb) {
    var task = {kind: kind, n: n, kb: !!kb, cat: kind.indexOf('cat-') === 0, grade: grade,
      expertSec: EXPERT_SEC[kind] || 6, keys: KEYS_FOR[kind] || {}, windows: ['files'], cwd: '/Studio'};
    var count;
    var pool;
    var names;
    var tree;
    if (kind === 'range-move') {
      count = grade >= 9 ? 12 : 9;
      pool = shuffle(rand, ART).slice(0, count).sort();
      var from = 1 + Math.floor(rand() * 2);
      var len = grade >= 9 ? 6 : 5;
      names = pool.slice(from, from + len);
      task.title = 'Select a range';
      task.text = 'Move ' + names[0] + ' through ' + names[names.length - 1] + ' into art.';
      task.fs = studio(rand, [function(t) { dir(t, 'inbox').children = files(pool, rand); }]);
      task.cwd = '/Studio/inbox';
      task.target = {names: names, src: '/Studio/inbox', dest: '/Studio/art'};
    } else if (kind === 'rename') {
      pool = shuffle(rand, ART.filter(function(x) { return x !== 'hero.png'; })).slice(0, 6);
      var upper = pick(rand, ['HERO.PNG', 'Hero.PNG', 'HERO.png']);
      task.title = 'Rename';
      task.text = 'Rename ' + upper + ' to hero.png.';
      task.fs = studio(rand, [function(t) { dir(t, 'art').children = files(pool.concat([upper]), rand); }]);
      task.cwd = '/Studio/art';
      task.target = {from: '/Studio/art/' + upper, to: 'hero.png'};
    } else if (kind === 'undo-delete') {
      pool = shuffle(rand, ART).slice(0, 7);
      var lost = pick(rand, pool);
      task.title = 'Undo a delete';
      task.text = 'Thinka Bot binned ' + lost + '. Bring it back.';
      task.fs = studio(rand, [function(t) { dir(t, 'art').children = files(pool, rand); }]);
      task.cwd = '/Studio/art';
      task.pre = {remove: '/Studio/art/' + lost};
      task.target = {path: '/Studio/art/' + lost, parent: '/Studio/art'};
    } else if (kind === 'find-replace') {
      var lines = ['Dune Dash notes', 'TODO draw the jackal frames', 'Level 1 has 12 coins',
        'TODO add a win sound', 'Playtest with Grade 5 on Friday', 'TODO fix the jump height'];
      if (grade >= 9) {
        lines.push('todo list lives in docs', 'TODO check the mastodon sprite');
      }
      task.title = 'Find and replace';
      task.text = 'Replace every TODO in notes.txt with DONE, then save.';
      task.windows = ['notes'];
      task.notes = {name: 'notes.txt', lines: lines};
      task.target = {find: 'TODO', replace: 'DONE', expected: lines.map(function(line) {
        return line.split('TODO').join('DONE');
      })};
      task.fs = studio(rand);
    } else if (kind === 'sort-size') {
      task.title = 'Sort by size';
      task.text = 'Sort art by size, biggest at the top.';
      task.fs = studio(rand, [function(t) { dir(t, 'art').children = files(shuffle(rand, ART).slice(0, 8), rand); }]);
      task.cwd = '/Studio/art';
      task.target = {key: 'size', dir: 'desc'};
    } else if (kind === 'cat-sort') {
      var variant = pick(rand, ['size', 'modified', 'type']);
      tree = studio(rand, [function(t) {
        dir(t, 'inbox').children = files(shuffle(rand, ART).slice(0, 4).concat(SFX.slice(0, 3), DOCS.slice(0, 3)), rand);
      }]);
      var inbox = dir(tree, 'inbox').children;
      task.fs = tree;
      task.cwd = '/Studio/inbox';
      task.title = 'Sort and pick';
      if (variant === 'size') {
        var big = inbox.slice().sort(function(a, b) { return b.size - a.size; })[0];
        task.text = 'Sort by size, then select the biggest file.';
        task.target = {key: 'size', dir: 'desc', pick: [big.name]};
      } else if (variant === 'modified') {
        var newest = inbox.slice().sort(function(a, b) { return b.modified - a.modified; })[0];
        task.text = 'Sort by date, then select the newest file.';
        task.target = {key: 'modified', dir: 'desc', pick: [newest.name]};
      } else {
        task.text = 'Sort by type, then select every Audio file.';
        task.target = {key: 'type', pick: inbox.filter(function(f) { return /\.(wav|mp3)$/.test(f.name); })
            .map(function(f) { return f.name; })};
      }
    } else if (kind === 'snap') {
      var zone = pick(rand, grade >= 8 ? ['top-right', 'bottom-left', 'top-left', 'right'] : ['left', 'right']);
      task.title = 'Snap a window';
      task.text = 'Drag the notes window into the ' + zone.replace('-', ' ') + ' zone.';
      task.windows = ['files', 'notes-float'];
      task.notes = {name: 'notes.txt', lines: ['Dune Dash notes', 'Snap me']};
      task.zone = zone;
      task.target = {win: 'notes', zone: zone};
      task.fs = studio(rand);
      task.mouseOnly = true;
    } else if (kind === 'zoom') {
      task.title = 'Zoom in';
      task.text = 'Open hero.png and zoom to 400%.';
      task.windows = ['viewer'];
      task.target = {zoom: 400};
      task.fs = studio(rand);
    } else if (kind === 'delete') {
      pool = shuffle(rand, ART).slice(0, 6);
      var dup = 'old_' + pool[2];
      task.title = 'Delete a duplicate';
      task.text = 'Delete ' + dup + '. Keep everything else.';
      task.fs = studio(rand, [function(t) { dir(t, 'art').children = files(pool.concat([dup]), rand); }]);
      task.cwd = '/Studio/art';
      task.target = {path: '/Studio/art/' + dup};
    } else if (kind === 'copy-all') {
      task.title = 'Back up';
      task.text = 'Copy every file in sfx into backup.';
      task.fs = studio(rand, [function(t) {
        dir(t, 'sfx').children = files(SFX, rand);
        t.children.push({name: 'backup', children: []});
      }]);
      task.cwd = '/Studio/sfx';
      task.target = {src: '/Studio/sfx', dest: '/Studio/backup', names: SFX.slice()};
    } else if (kind === 'bold') {
      task.title = 'Bold a line';
      task.text = 'Make the title line of notes.txt bold.';
      task.windows = ['notes'];
      task.notes = {name: 'notes.txt', lines: ['Dune Dash: the manual', 'Arrows move. Space jumps.',
        'Collect every water drop.']};
      task.target = {bold: 'Dune Dash: the manual'};
      task.fs = studio(rand);
    } else if (kind === 'cat-ext') {
      var sheets = grade >= 9 ? ['plan.xlsx', 'scores.csv', 'budget.xlsx', 'lvl_times.csv'] :
          ['plan.xlsx', 'scores.csv', 'budget.xlsx'];
      var others = shuffle(rand, ART).slice(0, 3).concat(['story.docx', 'credits.md', 'jump.wav'],
          grade >= 9 ? ['xlsx_notes.txt', 'csv_export.png'] : []);
      task.title = 'By file ending';
      task.text = 'Move every .xlsx and .csv file into docs.';
      task.fs = studio(rand, [function(t) { dir(t, 'inbox').children = files(sheets.concat(others).sort(), rand); }]);
      task.cwd = '/Studio/inbox';
      task.target = {names: sheets, src: '/Studio/inbox', dest: '/Studio/docs'};
    } else if (kind === 'cat-search') {
      var lv = ['lvl1_map.json', 'lvl2_map.json', 'lvl3_map.json', 'lvl_bg.png'];
      task.title = 'Search';
      task.text = 'Search for lvl and move every match into code.';
      task.fs = studio(rand, [function(t) {
        dir(t, 'inbox').children = files(lv.concat(shuffle(rand, ART).slice(0, 4), ['level_ideas.txt',
          'travel.png']).sort(), rand);
      }]);
      task.cwd = '/Studio/inbox';
      task.target = {names: lv, src: '/Studio/inbox', dest: '/Studio/code'};
    } else if (kind === 'cat-zip') {
      var folder = pick(rand, ['art', 'docs', 'code']);
      task.title = 'Compress';
      task.text = 'Compress the ' + folder + ' folder. How much smaller is the zip?';
      task.fs = studio(rand, [function(t) {
        dir(t, 'art').children = files(shuffle(rand, ART).slice(0, 6), rand);
        dir(t, 'docs').children = files(['story.docx', 'manual.txt', 'scores.csv', 'credits.md', 'notes.txt'], rand);
        dir(t, 'code').children = files(CODE, rand);
      }]);
      task.cwd = '/Studio';
      task.target = {path: '/Studio/' + folder, choices: ['About 5% smaller', 'About half the size',
        'About a third of the size']};
    } else if (kind === 'cat-name') {
      var sets = [
        [['Level 1 Forest.png', 'lvl01_forest.png'], ['level2-cave.PNG', 'lvl02_cave.png'],
          ['LEVEL_3_sky.png', 'lvl03_sky.png']],
        [['Level 1 Dunes.png', 'lvl01_dunes.png'], ['level2-pans.PNG', 'lvl02_pans.png'],
          ['LEVEL_3_koppie.png', 'lvl03_koppie.png']]
      ];
      var pairs = pick(rand, sets);
      task.title = 'Naming rule';
      task.text = 'Rename the three level files to lvlNN_word.png.';
      task.fs = studio(rand, [function(t) {
        dir(t, 'art').children = files(pairs.map(function(p) { return p[0]; }).concat(['hero.png', 'coin.png']), rand);
      }]);
      task.cwd = '/Studio/art';
      task.target = {pairs: pairs.map(function(p) { return {from: '/Studio/art/' + p[0], to: p[1]}; }),
        rule: '^lvl\\d\\d_[a-z]+\\.png$'};
    }
    return task;
  }

  function speedPlan(grade) {
    var g = Math.max(7, Math.min(9, Number(grade) || 7));
    return SPEED_GRADES[g];
  }

  function speedrun(grade, seed) {
    var plan = speedPlan(grade);
    var g = Math.max(7, Math.min(9, Number(grade) || 7));
    var rand = rng((Number(seed) || 1) ^ 0xd35c);
    var tasks = plan.plan.map(function(entry, i) {
      var kb = entry.indexOf('kb:') === 0;
      var kind = kb ? entry.slice(3) : entry;
      if (kind.indexOf('|') !== -1) {
        kind = pick(rand, kind.split('|'));
      }
      return makeTask(kind, g, rand, i + 1, kb);
    });
    var expert = tasks.reduce(function(sum, task) { return sum + task.expertSec; }, 0);
    return {grade: g, seed: Number(seed) || 1, tasks: tasks, expertSec: expert,
      parSec: Math.round(expert * plan.par), parFactor: plan.par};
  }

  /** Run time counts +5 s per wrong action. Score rises as time falls under par. */
  function speedScore(sec, wrong, parSec) {
    var run = Number(sec) + 5 * (Number(wrong) || 0);
    return Math.max(200, Math.round(2000 * Math.min(2, parSec / Math.max(1, run))));
  }

  // ---------------------------------------------------------------------
  // Validators. world: {fs, files: {cwd, sort, sel}, notes: {lines, saved,
  // dirty, bold}, snapped: {notes: zone}, zoom, answer, zipped}.

  function idOf(fs, path) {
    var node = fs.byPath(path);
    return node ? node.id : null;
  }

  function namesIn(fs, path) {
    var node = fs.byPath(path);
    return node ? fs.children(node.id).map(function(c) { return c.name; }) : [];
  }

  function sameSet(a, b) {
    if (a.length !== b.length) {
      return false;
    }
    return a.every(function(x) { return b.indexOf(x) !== -1; });
  }

  /** Resolve the task's paths into node ids once, right after the fs is built. */
  function prepare(task, fs) {
    var ids = {};
    if (task.target.from) {
      ids.from = idOf(fs, task.target.from);
    }
    if (task.target.path) {
      ids.path = idOf(fs, task.target.path);
      var node = fs.byPath(task.target.path);
      ids.parent = node ? node.parent : null;
    }
    if (task.target.src) {
      ids.src = idOf(fs, task.target.src);
      ids.srcKids = fs.children(ids.src).map(function(c) { return c.id; });
    }
    if (task.target.dest) {
      ids.dest = idOf(fs, task.target.dest);
      ids.destKids = fs.children(ids.dest).map(function(c) { return c.id; });
    }
    if (task.target.pairs) {
      ids.pairs = task.target.pairs.map(function(p) { return {id: idOf(fs, p.from), to: p.to}; });
    }
    if (task.pre && task.pre.remove) {
      fs.remove([idOf(fs, task.pre.remove)]);
    }
    task.ids = ids;
    return ids;
  }

  function zipChoice(task, fs) {
    var id = task.ids.path;
    var raw = fs.dirSize(id);
    var packed = fs.zipSize(id);
    var ratio = packed / Math.max(1, raw);
    if (ratio > 0.8) {
      return 0;
    }
    return ratio > 0.42 ? 1 : 2;
  }

  function check(task, world) {
    var fs = world.fs;
    var t = task.target;
    var ids = task.ids || {};
    var sel;
    switch (task.kind) {
      case 'range-move':
      case 'cat-ext':
      case 'cat-search':
        var arrived = fs.children(ids.dest).filter(function(c) {
          return (ids.destKids || []).indexOf(c.id) === -1;
        }).map(function(c) { return c.name; });
        return sameSet(arrived, t.names);
      case 'rename':
        return !!fs.get(ids.from) && fs.get(ids.from).name === t.to;
      case 'undo-delete':
        return !!fs.get(ids.path) && fs.get(ids.path).parent === ids.parent;
      case 'find-replace':
        return !!world.notes && world.notes.saved && !world.notes.dirty &&
          world.notes.lines.join('\n').trim() === t.expected.join('\n').trim();
      case 'sort-size':
        return world.files && world.files.sort.key === t.key && world.files.sort.dir === t.dir;
      case 'cat-sort':
        if (!world.files || world.files.sort.key !== t.key || (t.dir && world.files.sort.dir !== t.dir)) {
          return false;
        }
        sel = (world.files.sel || []).map(function(id) { return fs.get(id) && fs.get(id).name; });
        return sameSet(sel, t.pick);
      case 'snap':
        return !!world.snapped && world.snapped[t.win] === t.zone;
      case 'zoom':
        return Number(world.zoom) === t.zoom;
      case 'delete':
        var bin = fs.children(fs.binId).map(function(c) { return c.id; });
        return bin.length === 1 && bin[0] === ids.path;
      case 'copy-all':
        var have = namesIn(fs, t.dest);
        return t.names.every(function(name) { return have.indexOf(name) !== -1; }) &&
          sameSet(namesIn(fs, t.src), t.names);
      case 'bold':
        return !!world.notes && String(world.notes.bold || '').trim() === t.bold;
      case 'cat-zip':
        return !!world.zipped && world.answer === zipChoice(task, fs);
      case 'cat-name':
        return ids.pairs.every(function(p) { return fs.get(p.id) && fs.get(p.id).name === p.to; });
    }
    return false;
  }

  /**
   * Decide whether an action was a wrong one. Returns null, or
   * {wrong: true, undo: bool, note: 'one short line'}.
   */
  function judge(task, entry, world) {
    var fs = world.fs;
    var t = task.target;
    var ids = task.ids || {};
    var names;
    if (!entry) {
      return null;
    }
    if ((task.kind === 'range-move' || task.kind === 'cat-ext' || task.kind === 'cat-search') &&
        entry.op === 'move') {
      names = entry.ids.map(function(id) { return fs.get(id).name; });
      if (entry.dest !== ids.dest) {
        return {wrong: true, undo: true, note: 'Wrong folder. Undone. Aim for ' + t.dest.split('/').pop() + '.'};
      }
      if (!names.every(function(n) { return t.names.indexOf(n) !== -1; })) {
        return {wrong: true, undo: true, note: 'Not every file belongs there. Undone.'};
      }
    }
    if ((task.kind === 'rename') && entry.op === 'rename') {
      if (entry.id !== ids.from) {
        return {wrong: true, undo: true, note: 'That was a different file. Undone.'};
      }
      if (entry.to !== t.to) {
        return {wrong: true, undo: true, note: 'Close. The name must be exactly ' + t.to + '.'};
      }
    }
    if (task.kind === 'cat-name' && entry.op === 'rename') {
      var pair = ids.pairs.filter(function(p) { return p.id === entry.id; })[0];
      if (!pair) {
        return {wrong: true, undo: true, note: 'Only the three level files need new names.'};
      }
      if (entry.to !== pair.to) {
        return {wrong: true, undo: true, note: 'Lowercase, two digits, one word: ' + pair.to.replace(/[a-z]+\.png$/, 'word.png')};
      }
    }
    if (task.kind === 'delete' && entry.op === 'remove') {
      if (entry.ids.length !== 1 || entry.ids[0] !== ids.path) {
        return {wrong: true, undo: true, note: 'Only the duplicate goes. Undone.'};
      }
    }
    if (task.kind === 'copy-all') {
      if (entry.op === 'move') {
        return {wrong: true, undo: true, note: 'Copy, do not cut. The originals stay.'};
      }
      if (entry.op === 'copy' && entry.dest !== ids.dest) {
        return {wrong: true, undo: true, note: 'Paste into backup. Undone.'};
      }
    }
    if (task.kind === 'find-replace' && entry.op === 'replace') {
      if (entry.find !== t.find || entry.replace !== t.replace) {
        return {wrong: true, undo: true, note: 'Find TODO, replace with DONE. Restored.'};
      }
    }
    if (task.kind === 'cat-zip' && entry.op === 'answer') {
      if (entry.choice !== zipChoice(task, fs)) {
        return {wrong: true, undo: false, note: 'Compare the two sizes again.'};
      }
    }
    return null;
  }

  /** Gr 9 project brief: lowercase words joined by hyphens. */
  function projectNameOk(name, grade) {
    var clean = String(name || '').trim();
    if (!clean || /[\\/:*?"<>|]/.test(clean) || clean.length > 32) {
      return false;
    }
    if (Number(grade) >= 9) {
      return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(clean);
    }
    return true;
  }

  function slug(title) {
    return String(title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32);
  }

  root.PrecisionBank = {
    INK: INK,
    TIERS: TIERS,
    FORGE: FORGE,
    SPEED_GRADES: SPEED_GRADES,
    HERO_STARTERS: HERO_STARTERS,
    rng: rng,
    forgeSpec: forgeSpec,
    blueprint: blueprint,
    allBlueprints: allBlueprints,
    isSymmetric: isSymmetric,
    floodFill: floodFill,
    lineCells: lineCells,
    paintCells: paintCells,
    moveSelection: moveSelection,
    accuracy: accuracy,
    diffCells: diffCells,
    strokes: strokes,
    expertClicks: expertClicks,
    clickPar: clickPar,
    forgeScore: forgeScore,
    forgeRounds: forgeRounds,
    starter: starter,
    speedPlan: speedPlan,
    speedrun: speedrun,
    speedScore: speedScore,
    prepare: prepare,
    check: check,
    judge: judge,
    zipChoice: zipChoice,
    projectNameOk: projectNameOk,
    slug: slug
  };
})(typeof window !== 'undefined' ? window : globalThis);
