/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * The child's Term 1 cart. Stored as thinkaCart_t1 so class sync
 * carries the machine, world, hero and later the code to another laptop.
 *
 * Schema v2 (docs/plans/gr4-9-term1-plan.md §8.3): theme, palette,
 * sprites {hero, heroFrame2, sidekick, enemy, collectible}, W3's title,
 * tagline, controls + action, cast names and the Doc Lab brief, soundPack,
 * rules, snapshot. read() upgrades a v1 cart in place (hero → sprites.hero,
 * Karoo Dusk as the default world). The whole cart stays ≤ 40 KB.
 */
(function(root) {
  var KEY = 'thinkaCart_t1';
  var VERSION = 2;
  var MAX_BYTES = 40 * 1024;
  var MAX_SNAPSHOT = 12 * 1024;
  var MAX_SPRITES = 8 * 1024;

  // Each preset is four Signal & Paper colours: ground, light, accent, pop.
  var THEMES = {
    'karoo-dusk': {label: 'Karoo Dusk', colours: ['#2A2147', '#F6E4D0', '#C9772B', '#FFC233']},
    'fynbos-neon': {label: 'Fynbos Neon', colours: ['#1B1530', '#DAF5E6', '#1FA463', '#FF6FA3']},
    'tidepool-coral': {label: 'Tidepool Coral', colours: ['#241C35', '#D5F6F1', '#14B8A6', '#FF5A1F']},
    'rooftop-rain': {label: 'Rooftop Rain', colours: ['#241C35', '#DDF0FE', '#3FA9F5', '#FFC233']},
    'space-veld': {label: 'Space Veld', colours: ['#1B1530', '#FBF6EC', '#8B6CF6', '#FFE066']}
  };
  var THEME_IDS = ['karoo-dusk', 'fynbos-neon', 'tidepool-coral', 'rooftop-rain', 'space-veld'];

  // The swatch card a custom palette is chosen from.
  var SWATCHES = ['#241C35', '#5B5170', '#1B1530', '#3A2F5E', '#FBF6EC', '#FFFFFF', '#E6DBC6',
    '#FF5A1F', '#D9400B', '#FFE3D6', '#3FA9F5', '#1E7FCB', '#DDF0FE', '#8B6CF6', '#ECE6FF',
    '#1FA463', '#DAF5E6', '#FFC233', '#FFE066', '#FFF3CC', '#FF6FA3', '#FFE3EE', '#14B8A6',
    '#D5F6F1', '#C9772B', '#F6E4D0'];

  var SPRITE_SLOTS = ['hero', 'heroFrame2', 'sidekick', 'enemy', 'collectible'];

  function store() {
    try {
      return root.localStorage;
    } catch (err) {
      return null;
    }
  }

  function clone(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }

  function presetPalette(id) {
    var theme = THEMES[id] || THEMES['karoo-dusk'];
    return {preset: THEMES[id] ? id : 'karoo-dusk', colours: theme.colours.slice()};
  }

  function emptySprites() {
    return {hero: null, heroFrame2: null, sidekick: null, enemy: null, collectible: null};
  }

  function empty(grade) {
    return {
      v: VERSION,
      grade: Number(grade) || 0,
      title: '',
      tagline: '',
      controls: '',
      action: '',
      machine: null,
      theme: 'karoo-dusk',
      palette: presetPalette('karoo-dusk'),
      sprites: emptySprites(),
      cast: null,
      project: null,
      docs: null,
      story: '',
      opening: null,
      soundPack: {pack: 'synth', swap: {}},
      balance: null,
      level: null,
      rules: {win: 'collect-all', enemy: 'patrol', points: 10},
      code: null,
      versions: [],
      bugs: [],
      snapshot: null,
      credits: [],
      launchedAt: 0
    };
  }

  function isHex(value) {
    return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
  }

  function cleanPalette(palette, theme) {
    var colours;
    if (!palette || typeof palette !== 'object' || !Array.isArray(palette.colours)) {
      return presetPalette(theme);
    }
    colours = palette.colours.filter(isHex).slice(0, 4);
    if (colours.length !== 4) {
      return presetPalette(theme);
    }
    return {preset: palette.preset || (THEMES[theme] ? theme : 'custom'), colours: colours};
  }

  function cleanSprite(sprite, from) {
    var w;
    var h;
    var frames;
    if (!sprite) {
      return null;
    }
    if (typeof sprite === 'string') {
      sprite = {frames: [sprite]};
    }
    if (typeof sprite !== 'object') {
      return null;
    }
    frames = Array.isArray(sprite.frames) ? sprite.frames :
        (typeof sprite.pixels === 'string' ? [sprite.pixels] : []);
    frames = frames.filter(function(f) { return typeof f === 'string' && f.length; });
    if (!frames.length) {
      return null;
    }
    w = Number(sprite.w) || Math.round(Math.sqrt(frames[0].length)) || 16;
    h = Number(sprite.h) || Math.round(frames[0].length / w) || w;
    return {w: w, h: h, frames: frames, from: sprite.from || from || 'own'};
  }

  /**
   * Bring any stored cart up to v2 without losing a field. Missing
   * fields fall back to the theme's preset so the cart always runs.
   */
  function upgrade(data, grade) {
    var base = empty(grade || (data && data.grade));
    var out;
    var key;
    var oldV;
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return base;
    }
    oldV = Number(data.v) || 1;
    out = clone(data);
    for (key in base) {
      if (Object.prototype.hasOwnProperty.call(base, key) && out[key] === undefined) {
        out[key] = base[key];
      }
    }
    if (!out.sprites || typeof out.sprites !== 'object') {
      out.sprites = emptySprites();
    }
    SPRITE_SLOTS.forEach(function(slot) {
      if (out.sprites[slot] === undefined) {
        out.sprites[slot] = null;
      }
    });
    if (oldV < 2 && out.hero) {
      out.sprites.hero = cleanSprite(out.hero, 'own');
    }
    delete out.hero;
    if (!THEMES[out.theme] && out.theme !== 'custom') {
      out.theme = 'karoo-dusk';
    }
    out.palette = cleanPalette(out.palette, out.theme);
    if (!out.soundPack || typeof out.soundPack !== 'object') {
      out.soundPack = base.soundPack;
    }
    if (!out.rules || typeof out.rules !== 'object') {
      out.rules = base.rules;
    }
    out.versions = Array.isArray(out.versions) ? out.versions : [];
    out.bugs = Array.isArray(out.bugs) ? out.bugs : [];
    out.credits = Array.isArray(out.credits) ? out.credits : [];
    out.v = VERSION;
    return out;
  }

  function byteSize(value) {
    var text = typeof value === 'string' ? value : JSON.stringify(value);
    var bytes = 0;
    var i;
    var code;
    for (i = 0; i < text.length; i++) {
      code = text.charCodeAt(i);
      bytes += code < 0x80 ? 1 : (code < 0x800 ? 2 : (code >= 0xD800 && code <= 0xDBFF ? 2 : 3));
    }
    return bytes;
  }

  function fits(cart) {
    var spriteBytes = byteSize(cart.sprites || {});
    var shotBytes = cart.snapshot ? byteSize(cart.snapshot) : 0;
    return byteSize(cart) <= MAX_BYTES && spriteBytes <= MAX_SPRITES && shotBytes <= MAX_SNAPSHOT;
  }

  function readRaw() {
    var local = store();
    var raw;
    if (!local) {
      return null;
    }
    try {
      raw = local.getItem(KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      return null;
    }
  }

  function write(cart) {
    var local = store();
    if (!local) {
      return cart;
    }
    try {
      local.setItem(KEY, JSON.stringify(cart));
    } catch (err) {
      // Quota. The next laptop still has the last good save.
    }
    return cart;
  }

  function read() {
    var data = readRaw();
    var cart;
    if (!data || typeof data !== 'object') {
      return empty(0);
    }
    cart = upgrade(data);
    if (Number(data.v) !== VERSION) {
      write(cart);
    }
    return cart;
  }

  /**
   * Set one dotted path. Refuses (returns null, cart unchanged) when the
   * write would take the cart over 40 KB, or sprites / snapshot over budget.
   */
  function patch(path, value) {
    var cart = read();
    var parts = String(path || '').split('.');
    var cursor = cart;
    var i;
    if (!path) {
      return cart;
    }
    for (i = 0; i < parts.length - 1; i++) {
      if (!cursor[parts[i]] || typeof cursor[parts[i]] !== 'object') {
        cursor[parts[i]] = {};
      }
      cursor = cursor[parts[i]];
    }
    cursor[parts[parts.length - 1]] = value;
    if (!fits(cart)) {
      api.lastError = 'too-big';
      return null;
    }
    api.lastError = '';
    return write(cart);
  }

  function version(tag, week) {
    var cart = read();
    cart.versions = cart.versions || [];
    cart.versions.push({
      tag: String(tag || ''),
      week: Number(week) || 1,
      at: Math.floor(Date.now() / 1000)
    });
    return write(cart);
  }

  function setTheme(id, colours) {
    var palette;
    if (id === 'custom') {
      palette = cleanPalette({preset: 'custom', colours: colours || []}, 'karoo-dusk');
      if (palette.preset !== 'custom') {
        return null;
      }
    } else {
      palette = presetPalette(id);
      id = palette.preset;
    }
    if (!patch('theme', id)) {
      return null;
    }
    return patch('palette', palette);
  }

  function setSprite(slot, sprite) {
    if (SPRITE_SLOTS.indexOf(slot) === -1) {
      return null;
    }
    return patch('sprites.' + slot, cleanSprite(sprite, sprite && sprite.from));
  }

  /** Pixels are palette slots 0–4 (0 is see-through), one base36 digit each. */
  function encodeSprite(grid, w, h) {
    var out = '';
    var i;
    for (i = 0; i < w * h; i++) {
      out += (Math.max(0, Math.min(35, Number(grid[i]) || 0))).toString(36);
    }
    return out;
  }

  function decodeSprite(text, w, h) {
    var grid = [];
    var i;
    var s = String(text || '');
    for (i = 0; i < w * h; i++) {
      grid.push(i < s.length ? (parseInt(s.charAt(i), 36) || 0) : 0);
    }
    return grid;
  }

  function setSnapshot(img, w, h, week) {
    return patch('snapshot', {img: String(img || ''), w: w || 240, h: h || 136,
      at: Math.floor(Date.now() / 1000), week: Number(week) || 8});
  }

  /** Colour distance in RGB. Two swatches under 64 apart are too close to tell. */
  function colourDistance(a, b) {
    var x = parseInt(String(a).slice(1), 16);
    var y = parseInt(String(b).slice(1), 16);
    var dr = ((x >> 16) & 255) - ((y >> 16) & 255);
    var dg = ((x >> 8) & 255) - ((y >> 8) & 255);
    var db = (x & 255) - (y & 255);
    return Math.sqrt(dr * dr + dg * dg + db * db);
  }

  function tooClose(colours) {
    var pairs = [];
    var i;
    var j;
    for (i = 0; i < colours.length; i++) {
      for (j = i + 1; j < colours.length; j++) {
        if (colourDistance(colours[i], colours[j]) < 64) {
          pairs.push([i, j]);
        }
      }
    }
    return pairs;
  }

  var api = {
    KEY: KEY,
    VERSION: VERSION,
    MAX_BYTES: MAX_BYTES,
    MAX_SNAPSHOT: MAX_SNAPSHOT,
    THEMES: THEMES,
    THEME_IDS: THEME_IDS,
    SWATCHES: SWATCHES,
    SPRITE_SLOTS: SPRITE_SLOTS,
    lastError: '',
    read: read,
    write: write,
    patch: patch,
    version: version,
    empty: empty,
    upgrade: upgrade,
    fits: fits,
    byteSize: byteSize,
    setTheme: setTheme,
    setSprite: setSprite,
    setSnapshot: setSnapshot,
    encodeSprite: encodeSprite,
    decodeSprite: decodeSprite,
    presetPalette: presetPalette,
    colourDistance: colourDistance,
    tooClose: tooClose
  };
  root.ThinkaCart = api;
})(typeof window !== 'undefined' ? window : globalThis);
