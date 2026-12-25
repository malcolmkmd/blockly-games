/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Signal & Paper illustrations for Week 6, Fynbos Garden · module planner:
 * the Fynbos backdrop (a sunny Cape afternoon with a flat-topped mountain,
 * layered fynbos, king proteas and a sugarbird for the Arcade Crew; a
 * night garden with the glowing Seed Bank glasshouse for the Studio Crew),
 * garden-bot boards (stepping-stone paths, fynbos hedges, protea beds that
 * are dry, wet, ripe or visited by a bee, the rain tank goal and the
 * garden bot with its watering can), the sorting network, and the icons
 * for Studio Blocks, the Seed Bank and the rule cards.
 * Scenery has no outline; anything touchable or important does. No
 * gradients: depth is flat paper layers.
 */
(function(root) {
  var INK = '#241C35';
  var INK2 = '#5B5170';
  var PAPER = '#FBF6EC';
  var PAPER2 = '#F2EADB';
  var PAPER3 = '#E6DBC6';
  var NIGHT0 = '#1B1530';
  var NIGHT1 = '#2A2147';
  var NIGHT2 = '#3A2F5E';
  var SUN = '#FFC233';
  var SUN_T = '#FFF3CC';
  var EMBER = '#FF5A1F';
  var SKY = '#3FA9F5';
  var SKY_T = '#DDF0FE';
  var SKY_D = '#1E7FCB';
  var OCHRE = '#C9772B';
  var OCHRE_T = '#F6E4D0';
  var FYN = '#1FA463';
  var FYN_T = '#DAF5E6';
  var FYN_D = '#178A52';
  var JAC = '#8B6CF6';
  var JAC_T = '#ECE6FF';
  var JAC_D = '#6E4FE0';
  var PRO = '#FF6FA3';
  var PRO_T = '#FFE3EE';
  var TIDE = '#14B8A6';
  var TIDE_D = '#0E8A7D';
  var CELL = 40;

  function n(v) {
    return Math.round(v * 10) / 10;
  }

  function esc(text) {
    return String(text == null ? '' : text).replace(/[&<>"]/g, function(ch) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[ch];
    });
  }

  function hash(x, y, salt) {
    var h = (x * 73856093) ^ (y * 19349663) ^ ((salt || 0) * 83492791);
    h = (h ^ (h >>> 13)) * 1274126177;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function scatter(count, seed, w, h) {
    var out = [];
    var s = seed;
    for (var i = 0; i < count; i++) {
      s = (s * 9301 + 49297) % 233280;
      var x = s / 233280 * w;
      s = (s * 9301 + 49297) % 233280;
      var y = s / 233280 * h;
      s = (s * 9301 + 49297) % 233280;
      out.push([n(x), n(y), s / 233280]);
    }
    return out;
  }

  // ---------------------------------------------------------------------
  // Plants.

  /**
   * A king protea: a cup of pointed bracts round a pale crown. opts:
   * {colour, droop (a thirsty lean), seed (a fluffy seed head), outline}.
   */
  function protea(x, y, s, o) {
    var opt = o || {};
    var c = opt.colour || PRO;
    var line = opt.outline === false ? '' : ' stroke="' + INK + '" stroke-width="' + n(1.6 / s) + '" stroke-linejoin="round"';
    var tilt = opt.droop ? ' rotate(24)' : '';
    var stem = '<path d="M0 0 Q' + (opt.droop ? 6 : 1) + ' 10 0 22" stroke="' + FYN_D + '" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      '<path d="M0 14 q-9 -2 -12 -9 q8 0 12 5z" fill="' + FYN + '"/><path d="M0 18 q9 -3 11 -10 q-8 1 -11 6z" fill="' + FYN_D + '"/>';
    if (opt.seed) {
      return '<g transform="translate(' + n(x) + ' ' + n(y) + ') scale(' + s + ')">' + stem +
        '<g transform="translate(0 -2)"><circle r="11" fill="#E9D8B8"' + line + '/>' +
        '<circle cx="-4" cy="-3" r="2" fill="' + OCHRE + '"/><circle cx="3" cy="-5" r="2" fill="' + OCHRE + '"/>' +
        '<circle cx="5" cy="2" r="2" fill="' + OCHRE + '"/><circle cx="-2" cy="4" r="2" fill="' + OCHRE + '"/>' +
        '<circle cx="0" cy="-0.5" r="1.6" fill="' + OCHRE + '"/>' +
        '<path d="M-10 -6 l-5 -4 M10 -6 l5 -4 M-11 3 l-6 1 M11 3 l6 1 M0 -11 v-5" stroke="' + PAPER3 + '" stroke-width="1.6" stroke-linecap="round"/></g></g>';
    }
    var bracts = '';
    [-58, -34, -12, 12, 34, 58].forEach(function(a, i) {
      bracts += '<path transform="rotate(' + a + ')" d="M0 2 Q-6 -8 0 -19 Q6 -8 0 2Z" fill="' + (i % 2 ? c : (opt.light || PRO_T)) + '"' + line + '/>';
    });
    return '<g transform="translate(' + n(x) + ' ' + n(y) + ') scale(' + s + ')">' + stem +
      '<g transform="translate(0 -2)' + tilt + '">' + bracts +
      '<path d="M-7 -2 Q0 -14 7 -2 Q0 4 -7 -2Z" fill="' + (opt.crown || '#F7E7D2') + '"' + line + '/>' +
      '<path d="M-4 -4 l1 -4 M0 -6 v-4 M4 -4 l-1 -4" stroke="' + OCHRE + '" stroke-width="1.2" stroke-linecap="round"/></g></g>';
  }

  /** Restio: a clump of reeds with tan tufts. */
  function restio(x, y, s) {
    var out = '<g transform="translate(' + n(x) + ' ' + n(y) + ') scale(' + s + ')">';
    [-8, -4, 0, 4, 8].forEach(function(dx, i) {
      var h = 22 + (i % 2 ? 6 : 0) - Math.abs(dx);
      out += '<path d="M' + dx * 0.5 + ' 0 Q' + dx + ' ' + (-h / 2) + ' ' + (dx * 1.4) + ' ' + (-h) + '" stroke="' + (i % 2 ? FYN_D : '#2E7D4F') + '" stroke-width="2.2" fill="none" stroke-linecap="round"/>' +
        '<ellipse cx="' + n(dx * 1.4) + '" cy="' + (-h - 2) + '" rx="1.8" ry="3.2" fill="' + OCHRE + '"/>';
    });
    return out + '</g>';
  }

  /** Erica: a dome of tiny pink bells. */
  function erica(x, y, s, tone) {
    var c = tone || PRO;
    var out = '<g transform="translate(' + n(x) + ' ' + n(y) + ') scale(' + s + ')">' +
      '<ellipse cx="0" cy="1" rx="13" ry="3.5" fill="' + INK + '" opacity=".12"/>' +
      '<path d="M-12 0 Q-12 -14 0 -15 Q12 -14 12 0Z" fill="#2E7D4F"/>';
    [[-7, -6], [-2, -11], [4, -9], [8, -4], [-4, -3], [2, -4]].forEach(function(p) {
      out += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="2.2" fill="' + c + '"/>';
    });
    return out + '</g>';
  }

  /** Pincushion: an orange ball of pins. */
  function pincushion(x, y, s) {
    var pins = '';
    for (var i = 0; i < 9; i++) {
      var a = Math.PI + i * Math.PI / 8;
      pins += '<path d="M0 0 L' + n(Math.cos(a) * 11) + ' ' + n(Math.sin(a) * 11) + '" stroke="' + EMBER + '" stroke-width="2" stroke-linecap="round"/>' +
        '<circle cx="' + n(Math.cos(a) * 11) + '" cy="' + n(Math.sin(a) * 11) + '" r="1.5" fill="' + SUN + '"/>';
    }
    return '<g transform="translate(' + n(x) + ' ' + n(y) + ') scale(' + s + ')">' +
      '<path d="M0 0 V14" stroke="' + FYN_D + '" stroke-width="2.6"/>' + pins + '<circle r="4" fill="' + SUN + '"/></g>';
  }

  /** A bee, seen from above. */
  function bee(x, y, s) {
    return '<g class="pl-bee" transform="translate(' + n(x) + ' ' + n(y) + ') scale(' + (s || 1) + ')">' +
      '<ellipse cx="-4" cy="-6" rx="5" ry="3.5" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="1.2" opacity=".9" class="pl-wing"/>' +
      '<ellipse cx="4" cy="-6" rx="5" ry="3.5" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="1.2" opacity=".9" class="pl-wing"/>' +
      '<ellipse cx="0" cy="0" rx="7" ry="5" fill="' + SUN + '" stroke="' + INK + '" stroke-width="1.6"/>' +
      '<path d="M-2 -4.6 V4.6 M2.4 -4.4 V4.4" stroke="' + INK + '" stroke-width="2"/>' +
      '<circle cx="7.5" cy="0" r="2.6" fill="' + INK + '"/></g>';
  }

  /** The Cape sugarbird, a long-tailed flash of colour. */
  function sugarbird(x, y, s) {
    return '<g transform="translate(' + n(x) + ' ' + n(y) + ') scale(' + s + ')">' +
      '<path d="M-4 0 Q-28 18 -46 40" stroke="' + OCHRE + '" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      '<path d="M-2 2 Q-24 16 -38 40" stroke="' + INK2 + '" stroke-width="2" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="0" cy="0" rx="10" ry="7" fill="' + OCHRE + '"/>' +
      '<circle cx="9" cy="-5" r="5" fill="' + INK2 + '"/><path d="M13 -5 L24 -1" stroke="' + INK + '" stroke-width="1.6" stroke-linecap="round"/>' +
      '<ellipse cx="2" cy="4" rx="5" ry="3" fill="' + SUN + '"/></g>';
  }

  // ---------------------------------------------------------------------
  // Backdrops (full bleed behind the lesson chrome).

  function fynbos(mode) {
    var W = 1366;
    var H = 768;
    var svg = '<svg class="pl-backdrop" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMax slice" aria-hidden="true">';
    if (mode === 'night') {
      svg += '<rect width="' + W + '" height="' + H + '" fill="' + NIGHT0 + '"/>' +
        '<rect y="300" width="' + W + '" height="470" fill="' + NIGHT1 + '"/>';
      scatter(80, 17, W, 300).forEach(function(p) {
        svg += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (p[2] > 0.86 ? 2 : 1.2) + '" fill="' + PAPER + '" opacity="' + n(0.25 + p[2] * 0.6) + '"/>';
      });
      svg += '<path d="M0 420 L120 400 L200 300 H720 L800 390 L1000 410 L1100 350 L1366 360 V768 H0Z" fill="' + NIGHT2 + '"/>' +
        '<path d="M200 300 H720" stroke="' + JAC + '" stroke-width="3" opacity=".35"/>';
      // The Seed Bank glasshouse, lit from inside.
      svg += '<g transform="translate(560 430)">' +
        '<path d="M0 120 V40 Q120 -40 240 40 V120Z" fill="' + NIGHT1 + '" stroke="' + INK + '" stroke-width="4"/>' +
        '<path d="M20 120 V50 Q120 -20 220 50 V120Z" fill="' + SUN + '" opacity=".22"/>' +
        '<path d="M60 120 V22 M120 120 V0 M180 120 V22 M0 70 H240" stroke="' + INK + '" stroke-width="3" opacity=".8"/>' +
        '<rect x="100" y="78" width="40" height="42" rx="4" fill="' + EMBER + '" stroke="' + INK + '" stroke-width="3"/>' +
        '<circle cx="120" cy="-10" r="6" fill="' + EMBER + '"/>' +
        '<circle cx="120" cy="-10" r="22" fill="none" stroke="' + EMBER + '" stroke-width="2.5" opacity=".5" class="pl-ring"/>' +
        '<circle cx="120" cy="-10" r="40" fill="none" stroke="' + EMBER + '" stroke-width="2" opacity=".3" class="pl-ring pl-ring--2"/></g>';
      svg += '<path d="M0 610 C240 580 520 600 760 588 C1000 576 1200 596 1366 584 V768 H0Z" fill="' + NIGHT0 + '"/>';
      [[90, 640, 1.6], [250, 670, 1.2], [1110, 650, 1.5], [1270, 690, 1.1], [420, 700, 1]].forEach(function(p, i) {
        svg += protea(p[0], p[1], p[2], {colour: i % 2 ? JAC : PRO, light: NIGHT2, crown: SUN_T, outline: false});
      });
      [[170, 690], [980, 680], [1200, 720], [40, 720]].forEach(function(p) {
        svg += restio(p[0], p[1], 1.8);
      });
      scatter(16, 59, W, 120).forEach(function(p) {
        svg += '<circle cx="' + p[0] + '" cy="' + n(600 + p[1]) + '" r="2.3" fill="#FFE066" opacity="' + n(0.45 + p[2] * 0.45) + '"/>';
      });
      return svg + '</svg>';
    }
    // Afternoon: a flat-topped mountain, layered fynbos slopes, proteas.
    svg += '<rect width="' + W + '" height="' + H + '" fill="' + SKY_T + '"/>' +
      '<circle cx="1180" cy="120" r="86" fill="' + SUN + '" opacity=".22"/><circle cx="1180" cy="120" r="56" fill="' + SUN + '"/>';
    scatter(5, 23, W, 110).forEach(function(p, i) {
      svg += '<ellipse cx="' + p[0] + '" cy="' + n(40 + p[1] * 0.7) + '" rx="' + (60 + i * 14) + '" ry="12" fill="' + PAPER + '" opacity=".8"/>';
    });
    svg += '<path d="M60 420 L170 280 Q190 250 230 248 H760 Q800 250 820 280 L960 430Z" fill="#9AA7C7" opacity=".55"/>' +
      '<path d="M230 248 H760" stroke="' + PAPER + '" stroke-width="10" opacity=".8" stroke-linecap="round"/>' +
      '<path d="M840 440 L980 330 Q1000 315 1030 330 L1180 440Z" fill="#9AA7C7" opacity=".4"/>';
    svg += '<path d="M0 450 C220 420 420 446 700 430 C980 414 1180 440 1366 424 V768 H0Z" fill="#9ED3AE"/>' +
      '<path d="M0 520 C260 496 540 520 820 506 C1060 494 1220 512 1366 502 V768 H0Z" fill="#6DBE89"/>' +
      '<path d="M0 600 C240 580 520 604 800 590 C1040 578 1220 596 1366 586 V768 H0Z" fill="' + FYN + '" opacity=".55"/>';
    scatter(26, 7, W, 70).forEach(function(p) {
      svg += erica(p[0], n(470 + p[1]), 0.8 + p[2] * 0.5, p[2] > 0.5 ? PRO : PRO_T);
    });
    [[70, 650, 1.9], [230, 690, 1.4], [520, 680, 1.2], [880, 700, 1.3], [1110, 660, 1.8], [1290, 700, 1.4]].forEach(function(p, i) {
      svg += i % 3 === 1 ? pincushion(p[0], p[1], p[2] * 1.2) : protea(p[0], p[1], p[2], {});
    });
    [[150, 720], [400, 735], [700, 730], [990, 735], [1220, 740]].forEach(function(p) {
      svg += restio(p[0], p[1], 2);
    });
    svg += sugarbird(1060, 560, 1.1);
    return svg + '</svg>';
  }

  // ---------------------------------------------------------------------
  // Garden board tiles. Cells are 40 units.

  function pathTile(x, y) {
    var X = x * CELL;
    var Y = y * CELL;
    var r = hash(x, y, 3);
    return '<rect x="' + X + '" y="' + Y + '" width="' + CELL + '" height="' + CELL + '" fill="' + ((x + y) % 2 ? '#F4E6CB' : OCHRE_T) + '"/>' +
      '<ellipse cx="' + (X + 20) + '" cy="' + (Y + 21) + '" rx="13" ry="10" fill="' + PAPER2 + '" stroke="' + PAPER3 + '" stroke-width="1.6"/>' +
      '<path d="M' + (X + 12) + ' ' + (Y + 20) + ' q5 -4 11 -1" stroke="' + PAPER + '" stroke-width="1.6" fill="none" opacity=".8"/>' +
      '<circle cx="' + (X + 5 + Math.round(r * 28)) + '" cy="' + (Y + 35) + '" r="1.4" fill="' + OCHRE + '" opacity=".4"/>';
  }

  function hedgeTile(x, y) {
    var X = x * CELL;
    var Y = y * CELL;
    var r = hash(x, y, 4);
    var out = '<rect x="' + X + '" y="' + Y + '" width="' + CELL + '" height="' + CELL + '" fill="#A7D9B5"/>';
    out += '<circle cx="' + (X + 6 + Math.round(r * 26)) + '" cy="' + (Y + 6) + '" r="1.5" fill="' + FYN_D + '" opacity=".5"/>';
    var cx = X + 20;
    var cy = Y + 32;
    var k = Math.floor(r * 5);
    if (k === 0) {
      out += erica(cx, cy, 1.05);
    } else if (k === 1) {
      out += restio(cx, cy + 2, 0.95);
    } else if (k === 2) {
      out += erica(cx - 6, cy, 0.7, PRO_T) + restio(cx + 9, cy + 2, 0.6);
    } else if (k === 3) {
      out += pincushion(cx, cy - 12, 0.85) + '<path d="M' + (cx - 10) + ' ' + cy + ' q10 -6 20 0" stroke="' + FYN_D + '" stroke-width="3" fill="none"/>';
    } else {
      out += erica(cx, cy, 0.95, JAC);
    }
    return out;
  }

  /**
   * A protea bed. state: dry | wet | ripe | bee | watered | picked |
   * unknown. key: the '?' / '!' / '%' label of a changing bed.
   */
  function bedArt(x, y, state, key, opts) {
    var o = opts || {};
    var cx = x * CELL + 20;
    var cy = y * CELL + 22;
    var soil = {dry: '#E2B07A', wet: '#8A5634', ripe: '#B9824F', bee: '#E2B07A', watered: '#8A5634', picked: '#B9824F', unknown: '#C9935E'}[state] || '#C9935E';
    var out = '<g class="pl-bed is-' + state + '" data-bed="' + x + ',' + y + '">' +
      '<ellipse cx="' + cx + '" cy="' + (cy + 8) + '" rx="17" ry="9" fill="' + soil + '" stroke="' + INK + '" stroke-width="1.8"/>';
    if (state === 'dry' || state === 'bee') {
      out += '<path d="M' + (cx - 10) + ' ' + (cy + 7) + ' l4 3 l4 -2 M' + (cx + 4) + ' ' + (cy + 9) + ' l4 -3 l3 2" stroke="' + OCHRE + '" stroke-width="1.3" fill="none"/>';
    }
    if (state === 'wet' || state === 'watered') {
      out += '<path d="M' + (cx - 9) + ' ' + (cy + 8) + ' q4 -3 8 0" stroke="' + SKY + '" stroke-width="1.8" fill="none"/>';
    }
    if (state === 'ripe' || state === 'picked') {
      out += state === 'picked' ? protea(cx, cy - 4, 0.62, {seed: true, colour: PAPER3}) : protea(cx, cy - 4, 0.66, {seed: true});
    } else if (state === 'unknown') {
      out += protea(cx, cy - 4, 0.62, {colour: '#D8CFE0', light: PAPER, crown: PAPER});
    } else {
      out += protea(cx, cy - 4, 0.66, {droop: state === 'dry' || state === 'bee', colour: state === 'dry' || state === 'bee' ? '#F3A9C4' : PRO,
        light: state === 'dry' || state === 'bee' ? '#FBE3EC' : PRO_T});
    }
    if (state === 'bee') {
      out += bee(cx + 8, cy - 14, 0.9);
    }
    if (state === 'dry') {
      out += '<path d="M' + (cx + 12) + ' ' + (cy - 16) + ' c2 3 4 5 4 7 a4 4 0 0 1 -8 0 c0 -2 2 -4 4 -7z" fill="' + PAPER + '" stroke="' + SKY_D + '" stroke-width="1.4" stroke-dasharray="2 1.5"/>';
    }
    if (state === 'wet') {
      out += '<path d="M' + (cx + 12) + ' ' + (cy - 16) + ' c2 3 4 5 4 7 a4 4 0 0 1 -8 0 c0 -2 2 -4 4 -7z" fill="' + SKY + '" stroke="' + INK + '" stroke-width="1.2"/>';
    }
    if (state === 'watered' || state === 'picked') {
      out += '<circle cx="' + (cx + 12) + '" cy="' + (cy - 12) + '" r="6.5" fill="' + FYN + '" stroke="' + INK + '" stroke-width="1.5"/>' +
        '<path d="M' + (cx + 9) + ' ' + (cy - 12) + ' l2 2 l4 -4" stroke="' + PAPER + '" stroke-width="1.8" fill="none" stroke-linecap="round"/>';
    }
    if (key && key !== '*') {
      var label = {'?': 'A', '!': 'B', '%': 'C'}[key] || '?';
      out += '<g class="pl-tag"><rect x="' + (cx - 19) + '" y="' + (cy - 20) + '" width="15" height="15" rx="4" fill="' + (state === 'unknown' ? SUN : PAPER) +
        '" stroke="' + INK + '" stroke-width="1.5"/><text x="' + (cx - 11.5) + '" y="' + (cy - 8.8) + '" text-anchor="middle" font-size="10.5" font-weight="800" fill="' + INK +
        '" font-family="var(--f-display, sans-serif)">' + (state === 'unknown' ? '?' : label) + '</text></g>';
    }
    if (o.fail) {
      out += '<circle cx="' + cx + '" cy="' + (cy + 2) + '" r="19" fill="none" stroke="' + JAC_D + '" stroke-width="3" stroke-dasharray="5 3"/>';
    }
    return out + '</g>';
  }

  /** The goal: a corrugated rain tank with a tap. */
  function tankArt(x, y, lit) {
    var X = x * CELL;
    var Y = y * CELL;
    return '<g class="pl-tank' + (lit ? ' is-lit' : '') + '">' +
      '<ellipse cx="' + (X + 20) + '" cy="' + (Y + 35) + '" rx="15" ry="3.5" fill="' + INK + '" opacity=".16"/>' +
      '<rect x="' + (X + 8) + '" y="' + (Y + 9) + '" width="24" height="25" rx="4" fill="' + (lit ? FYN_T : SKY_T) + '" stroke="' + INK + '" stroke-width="2"/>' +
      '<path d="M' + (X + 13) + ' ' + (Y + 11) + ' V' + (Y + 32) + ' M' + (X + 18) + ' ' + (Y + 11) + ' V' + (Y + 32) + ' M' + (X + 23) + ' ' + (Y + 11) + ' V' + (Y + 32) + ' M' + (X + 28) + ' ' + (Y + 11) + ' V' + (Y + 32) + '" stroke="' + SKY + '" stroke-width="1.4"/>' +
      '<ellipse cx="' + (X + 20) + '" cy="' + (Y + 9) + '" rx="12" ry="3.5" fill="' + (lit ? FYN : SKY) + '" stroke="' + INK + '" stroke-width="2"/>' +
      '<path d="M' + (X + 32) + ' ' + (Y + 26) + ' h4 v4" stroke="' + INK + '" stroke-width="2.2" fill="none" stroke-linecap="round"/>' +
      '<circle cx="' + (X + 36) + '" cy="' + (Y + 33) + '" r="1.8" fill="' + SKY + '"/></g>';
  }

  /** The garden bot, top-down, facing east before rotation, can in hand. */
  function bot(o) {
    var opt = o || {};
    return '<g class="pl-bot-body">' +
      '<ellipse cx="1" cy="4" rx="14" ry="6" fill="' + INK + '" opacity=".18"/>' +
      '<rect x="-10" y="-14" width="8" height="6" rx="2" fill="' + INK + '"/><rect x="-10" y="8" width="8" height="6" rx="2" fill="' + INK + '"/>' +
      '<rect x="2" y="-14" width="8" height="6" rx="2" fill="' + INK + '"/><rect x="2" y="8" width="8" height="6" rx="2" fill="' + INK + '"/>' +
      '<rect x="-12" y="-10" width="22" height="20" rx="7" fill="' + (opt.body || PAPER) + '" stroke="' + INK + '" stroke-width="2.2"/>' +
      '<rect x="-8" y="-6" width="10" height="12" rx="3" fill="' + EMBER + '" stroke="' + INK + '" stroke-width="1.6"/>' +
      '<circle cx="6" cy="-4" r="2" fill="' + INK + '"/><circle cx="6" cy="4" r="2" fill="' + INK + '"/>' +
      '<g class="pl-can"><path d="M10 6 L16 6" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/>' +
      '<rect x="15" y="2" width="8" height="8" rx="2" fill="' + SKY + '" stroke="' + INK + '" stroke-width="1.6"/>' +
      '<path d="M23 5 L28 2" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/></g></g>';
  }

  /**
   * A garden board. puzzle: PlannerBank puzzle; opts: {garden (index or
   * -1 for "unknown"), states: {'x,y': state} overrides, lit, idPrefix}.
   */
  function board(puzzle, opts) {
    var o = opts || {};
    var level = puzzle.level;
    var W = level.w * CELL;
    var H = level.h * CELL;
    var tiles = '';
    var marks = '';
    var pre = o.idPrefix || 'pl';
    for (var y = 0; y < level.h; y++) {
      for (var x = 0; x < level.w; x++) {
        tiles += level.cells[y * level.w + x] === 0 ? hedgeTile(x, y) : pathTile(x, y);
      }
    }
    var states = o.states || {};
    puzzle.beds.forEach(function(b) {
      var k = b.x + ',' + b.y;
      var st = states[k];
      if (!st) {
        if (b.key === '*') {
          st = 'dry';
        } else if (o.garden >= 0) {
          var idx = ['?', '!', '%'].indexOf(b.key);
          st = (puzzle.gardens[o.garden] || [])[idx] || 'dry';
        } else {
          st = 'unknown';
        }
      }
      marks += bedArt(b.x, b.y, st, b.key, {fail: o.fail === k});
    });
    var s = level.start;
    marks += '<ellipse cx="' + (s.x * CELL + 20) + '" cy="' + (s.y * CELL + 22) + '" rx="14" ry="11" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="1.8" stroke-dasharray="4 3"/>';
    marks += tankArt(level.goal.x, level.goal.y, o.lit);
    var grid = '';
    for (var gx = 1; gx < level.w; gx++) {
      grid += 'M' + gx * CELL + ' 0V' + H;
    }
    for (var gy = 1; gy < level.h; gy++) {
      grid += 'M0 ' + gy * CELL + 'H' + W;
    }
    return '<svg class="pl-board" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Fynbos garden">' +
      '<defs><clipPath id="' + pre + 'Clip"><rect width="' + W + '" height="' + H + '" rx="10"/></clipPath></defs><g clip-path="url(#' + pre + 'Clip)">' +
      tiles + '<path d="' + grid + '" stroke="' + INK + '" stroke-width=".6" opacity=".08"/>' + marks +
      '<polyline id="' + pre + 'Trace" class="pl-trace" points="" fill="none" stroke="' + EMBER + '" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<polyline id="' + pre + 'TraceHi" points="" fill="none" stroke="' + PAPER + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>' +
      '<g id="' + pre + 'Fx"></g></g>' +
      '<rect x="1.2" y="1.2" width="' + (W - 2.4) + '" height="' + (H - 2.4) + '" rx="10" fill="none" stroke="' + INK + '" stroke-width="2.4"/>' +
      '<g id="' + pre + 'Bot" class="pl-bot" transform="translate(' + (s.x * CELL + 20) + ' ' + (s.y * CELL + 20) + ') rotate(' + ((s.dir - 1) * 90) + ')">' + bot() + '</g>' +
      '</svg>';
  }

  /** A water splash or a seed puff over a cell (run feedback). */
  function splash(x, y, kind) {
    var cx = x * CELL + 20;
    var cy = y * CELL + 14;
    if (kind === 'pick') {
      return '<g class="pl-puff"><circle cx="' + (cx - 8) + '" cy="' + (cy - 6) + '" r="3" fill="' + OCHRE + '"/><circle cx="' + (cx + 6) + '" cy="' + (cy - 10) + '" r="3" fill="' + OCHRE + '"/>' +
        '<circle cx="' + (cx + 1) + '" cy="' + (cy - 16) + '" r="3" fill="' + OCHRE + '"/></g>';
    }
    return '<g class="pl-splash"><path d="M' + (cx - 10) + ' ' + (cy - 4) + ' l-4 -6 M' + cx + ' ' + (cy - 8) + ' v-8 M' + (cx + 10) + ' ' + (cy - 4) + ' l4 -6" stroke="' + SKY + '" stroke-width="3" stroke-linecap="round"/></g>';
  }

  // ---------------------------------------------------------------------
  // The sorting network (Arcade explore).

  /** values: packet heights per wire; at: comparator index lit (-1 none); done: [comparator ids]. */
  function sortNet(values, at, done, opts) {
    var o = opts || {};
    var net = (root.PlannerBank && PlannerBank.NETWORK) || [[0, 1], [2, 3], [0, 2], [1, 3], [1, 2]];
    var W = 640;
    var H = 300;
    var top = 58;
    var gap = 62;
    var xs = [210, 210, 340, 340, 470];
    var out = '<svg class="pl-net" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Sorting network">';
    out += '<rect x="2" y="2" width="' + (W - 4) + '" height="' + (H - 4) + '" rx="14" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2"/>';
    out += '<text x="100" y="24" text-anchor="middle" font-size="12" font-weight="800" fill="' + INK2 + '" font-family="var(--f-display, sans-serif)">IN</text>' +
      '<text x="566" y="24" text-anchor="middle" font-size="12" font-weight="800" fill="' + INK2 + '" font-family="var(--f-display, sans-serif)">OUT · shortest first</text>';
    for (var w = 0; w < 4; w++) {
      var y = top + w * gap;
      out += '<path d="M150 ' + y + ' H560" stroke="' + INK + '" stroke-width="3" stroke-linecap="round" opacity=".75"/>';
    }
    net.forEach(function(c, k) {
      var x = xs[k] + (k === 1 ? 26 : (k === 3 ? 26 : 0));
      var lit = k === at;
      var fin = (done || []).indexOf(k) !== -1;
      var y1 = top + c[0] * gap;
      var y2 = top + c[1] * gap;
      out += '<g class="pl-comp' + (lit ? ' is-now' : '') + (fin ? ' is-done' : '') + '" data-comp="' + k + '">' +
        '<path d="M' + x + ' ' + y1 + ' V' + y2 + '" stroke="' + (lit ? EMBER : (fin ? FYN : INK)) + '" stroke-width="' + (lit ? 6 : 4) + '" stroke-linecap="round"/>' +
        '<circle cx="' + x + '" cy="' + y1 + '" r="7" fill="' + (lit ? EMBER : PAPER) + '" stroke="' + INK + '" stroke-width="2"/>' +
        '<circle cx="' + x + '" cy="' + y2 + '" r="7" fill="' + (lit ? EMBER : PAPER) + '" stroke="' + INK + '" stroke-width="2"/></g>';
    });
    var px = o.x === undefined ? 100 : o.x;
    values.forEach(function(v, i) {
      var y = top + i * gap;
      var bar = Math.round(v * 0.42);
      out += '<g class="pl-packet" transform="translate(' + px + ' ' + y + ')">' +
        '<rect x="-34" y="-24" width="68" height="48" rx="8" fill="' + SUN_T + '" stroke="' + INK + '" stroke-width="2"/>' +
        '<path d="M-34 -14 H34" stroke="' + INK + '" stroke-width="1.4" opacity=".4"/>' +
        '<rect x="-26" y="' + (18 - bar) + '" width="10" height="' + bar + '" rx="2" fill="' + FYN + '" stroke="' + INK + '" stroke-width="1.2"/>' +
        '<text x="10" y="12" text-anchor="middle" font-size="18" font-weight="800" fill="' + INK + '" font-family="var(--f-display, sans-serif)">' + v + '</text>' +
        '<text x="10" y="-16" text-anchor="middle" font-size="7.5" font-weight="800" fill="' + INK2 + '" font-family="var(--f-display, sans-serif)">CM</text></g>';
    });
    (o.out || []).forEach(function(v, i) {
      var y = top + i * gap;
      out += '<g class="pl-packet is-out" transform="translate(596 ' + y + ')"><rect x="-26" y="-18" width="52" height="36" rx="7" fill="' + FYN_T + '" stroke="' + INK + '" stroke-width="2"/>' +
        '<text x="0" y="6" text-anchor="middle" font-size="16" font-weight="800" fill="' + INK + '" font-family="var(--f-display, sans-serif)">' + v + '</text></g>';
    });
    return out + '</svg>';
  }

  // ---------------------------------------------------------------------
  // Icons (24×24).

  var ICONS = {
    move: '<path d="M4 12h12M12 6l6 6-6 6" fill="none" stroke="' + INK + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    left: '<path d="M17 18V11a4 4 0 0 0-4-4H6M10 3L6 7l4 4" fill="none" stroke="' + PAPER + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    right: '<path d="M7 18V11a4 4 0 0 1 4-4h7M14 3l4 4-4 4" fill="none" stroke="' + PAPER + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    water: '<path d="M4 9h9v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM13 11l6-4M8 9V6a3 3 0 0 1 3-3" fill="' + SKY_T + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="20" cy="10" r="1.3" fill="' + SKY + '"/><circle cx="21" cy="14" r="1.3" fill="' + SKY + '"/>',
    pick: '<circle cx="12" cy="10" r="6" fill="#E9D8B8" stroke="' + INK + '" stroke-width="2"/><circle cx="10" cy="9" r="1.4" fill="' + OCHRE + '"/><circle cx="14" cy="11" r="1.4" fill="' + OCHRE + '"/><path d="M5 18h14l-2 4H7z" fill="' + OCHRE + '" stroke="' + INK + '" stroke-width="1.8" stroke-linejoin="round"/>',
    'if': '<path d="M12 3l9 9-9 9-9-9z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/><path d="M10 9.5a2.2 2.2 0 1 1 2.6 2.2c-.6.2-.6.8-.6 1.6M12 16.2v.3" fill="none" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>',
    run: '<path d="M7 4l13 8-13 8z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2" stroke-linejoin="round"/>',
    garden: '<path d="M12 20V11" stroke="' + FYN_D + '" stroke-width="2.4"/><path d="M12 12l-5-7 3 1 2-3 2 3 3-1z" fill="' + PRO + '" stroke="' + INK + '" stroke-width="1.6" stroke-linejoin="round"/>',
    db: '<ellipse cx="12" cy="6" rx="8" ry="3" fill="' + FYN_T + '" stroke="' + INK + '" stroke-width="1.8"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" fill="none" stroke="' + INK + '" stroke-width="1.8"/>',
    key: '<circle cx="8" cy="12" r="4" fill="' + SUN + '" stroke="' + INK + '" stroke-width="2"/><path d="M12 12h9M18 12v3M21 12v2" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/>',
    filter: '<path d="M4 5h16l-6 7v6l-4 2v-8z" fill="' + SUN_T + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>',
    sort: '<path d="M7 4v16M4 17l3 3 3-3M14 6h6M14 11h4M14 16h2" fill="none" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    send: '<path d="M3 11l18-7-6 17-3-7z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>',
    collect: '<circle cx="12" cy="12" r="8" fill="' + SUN + '" stroke="' + INK + '" stroke-width="2"/><path d="M12 7v10M8.5 9.5h5a2 2 0 0 1 0 4h-3a2 2 0 0 0 0 4h5" fill="none" stroke="' + INK + '" stroke-width="1.6" stroke-linecap="round"/>',
    timer: '<circle cx="12" cy="13" r="8" fill="' + SKY_T + '" stroke="' + INK + '" stroke-width="2"/><path d="M12 13V8M12 13l3 2M9 2h6" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/>',
    flag: '<path d="M6 21V4M6 4h11l-3 4 3 4H6" fill="' + SUN + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>',
    patrol: '<path d="M4 9h13l-3-3M20 15H7l3 3" fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
    chase: '<circle cx="7" cy="14" r="4" fill="' + PRO + '" stroke="' + INK + '" stroke-width="1.8"/><circle cx="18" cy="8" r="3" fill="' + EMBER + '" stroke="' + INK + '" stroke-width="1.8"/><path d="M10 12l5-3" stroke="' + INK + '" stroke-width="2" stroke-dasharray="2 2"/>',
    bounce: '<path d="M3 18l6-12 6 12 6-12" fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="21" cy="6" r="2.5" fill="' + PRO + '" stroke="' + INK + '" stroke-width="1.5"/>',
    freeze: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9" stroke="' + SKY_D + '" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="12" r="3" fill="' + SKY_T + '" stroke="' + INK + '" stroke-width="1.6"/>',
    double: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" fill="' + SUN + '" stroke="' + INK + '" stroke-width="1.8" stroke-linejoin="round"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" fill="' + TIDE + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/><path d="M8.5 12l2.5 2.5 4.5-5" fill="none" stroke="' + PAPER + '" stroke-width="2" stroke-linecap="round"/>',
    search: '<circle cx="10" cy="10" r="6" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2"/><path d="M15 15l5 5" stroke="' + INK + '" stroke-width="2.6" stroke-linecap="round"/>',
    code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16" fill="none" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'
  };

  function icon(name, cls) {
    return '<svg class="' + (cls || 'pl-ico') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || ICONS.move) + '</svg>';
  }

  root.ThinkaPlannerArt = {
    CELL: CELL,
    fynbos: fynbos,
    board: board,
    bot: bot,
    bedArt: bedArt,
    tankArt: tankArt,
    splash: splash,
    protea: protea,
    restio: restio,
    erica: erica,
    bee: bee,
    sortNet: sortNet,
    icon: icon,
    ICONS: ICONS,
    esc: esc
  };
})(typeof window !== 'undefined' ? window : globalThis);
