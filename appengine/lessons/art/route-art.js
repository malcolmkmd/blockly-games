/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Signal & Paper illustrations for Week 5, Karoo Trails · module route:
 * the Karoo backdrop (an afternoon of banded sky, layered mesas and a
 * windpump for the Arcade Crew; a starry night with the signal relay tower
 * for the Studio Crew), sun-baked trail tiles, scrub tiles (koppies, aloes,
 * karoo bushes), hazards (thorns, rockfall, puddles, craters), the water
 * drop, the switch and its gate, the windpump goal, the delivery drone,
 * themed Level 1 tiles in the cart's own palette with the W2/W3 sprites,
 * the Signal Relay station and the Network Lab topology.
 * Scenery has no outline; anything touchable or important does. No
 * gradients: depth is flat paper layers.
 */
(function(root) {
  var INK = '#241C35';
  var INK3 = '#8E86A0';
  var PAPER = '#FBF6EC';
  var PAPER3 = '#E6DBC6';
  var NIGHT0 = '#1B1530';
  var NIGHT1 = '#2A2147';
  var NIGHT2 = '#3A2F5E';
  var SUN = '#FFC233';
  var SUN_T = '#FFF3CC';
  var EMBER = '#FF5A1F';
  var EMBER_T = '#FFE3D6';
  var SKY = '#3FA9F5';
  var SKY_T = '#DDF0FE';
  var SKY_D = '#1E7FCB';
  var OCHRE = '#C9772B';
  var OCHRE_T = '#F6E4D0';
  var FYN = '#1FA463';
  var FYN_T = '#DAF5E6';
  var JAC = '#8B6CF6';
  var JAC_T = '#ECE6FF';
  var JAC_D = '#6E4FE0';
  var PRO = '#FF6FA3';
  var TIDE = '#14B8A6';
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
  // Props.

  /** The windpump: lattice tower, 12-blade wheel, tail vane, a sky-blue tank. */
  function windpump(x, y, s, o) {
    var opt = o || {};
    var stroke = opt.colour || INK;
    var blades = '';
    for (var i = 0; i < 12; i++) {
      var a = i * Math.PI / 6;
      blades += '<path d="M0 0 L' + n(Math.cos(a) * 22) + ' ' + n(Math.sin(a) * 22) + '"/>';
    }
    return '<g transform="translate(' + n(x) + ' ' + n(y) + ') scale(' + s + ')" stroke="' + stroke + '" stroke-linecap="round" fill="none">' +
      (opt.tank === false ? '' : '<rect x="10" y="-16" width="26" height="16" rx="3" fill="' + SKY + '" stroke-width="2.5"/>' +
        '<path d="M14 -10 H32" stroke="' + PAPER + '" stroke-width="2" opacity=".7"/>') +
      '<path d="M-14 0 L-3 -70 M14 0 L3 -70 M-11 -18 H11 M-8 -38 H8 M-5 -56 H5 M-11 -18 L8 -38 M11 -18 L-8 -38" stroke-width="2.5"/>' +
      '<g transform="translate(0 -76)' + (opt.spin ? '" class="rt-spin' : '') + '" stroke-width="2">' + blades +
        '<circle r="22" stroke-width="2" opacity=".5"/></g>' +
      '<circle cx="0" cy="-76" r="3.5" fill="' + stroke + '"/>' +
      '<path d="M2 -76 L30 -76 L36 -84 L36 -68 Z" fill="' + (opt.vane || EMBER) + '" stroke-width="2" stroke-linejoin="round"/></g>';
  }

  function mesa(x, y, w, h, fill, opacity) {
    var t = n(w * 0.18);
    return '<path d="M' + n(x) + ' ' + n(y) + ' L' + n(x + t) + ' ' + n(y - h) + ' L' + n(x + w - t) + ' ' + n(y - h) +
      ' L' + n(x + w) + ' ' + n(y) + ' Z" fill="' + fill + '"' + (opacity ? ' opacity="' + opacity + '"' : '') + '/>' +
      '<path d="M' + n(x + t - 4) + ' ' + n(y - h + 6) + ' H' + n(x + w - t + 4) + '" stroke="' + fill + '" stroke-width="10"' +
      (opacity ? ' opacity="' + opacity + '"' : '') + '/>';
  }

  function aloe(x, y, s, flower) {
    var leaves = '';
    [-60, -35, -12, 12, 35, 60].forEach(function(a, i) {
      var r = a * Math.PI / 180;
      var len = 18 - Math.abs(a) / 10;
      leaves += '<path d="M0 0 Q' + n(Math.sin(r) * len * 0.6) + ' ' + n(-len * 0.5) + ' ' + n(Math.sin(r) * len) + ' ' +
        n(-Math.cos(r) * len) + '" stroke="' + (i % 2 ? FYN : '#178A52') + '" stroke-width="4" stroke-linecap="round" fill="none"/>';
    });
    return '<g transform="translate(' + n(x) + ' ' + n(y) + ') scale(' + s + ')">' + leaves +
      (flower ? '<path d="M0 -6 V-30" stroke="#178A52" stroke-width="2.5"/><path d="M-3 -30 Q0 -44 3 -30 Z" fill="' + EMBER + '"/>' +
        '<circle cx="0" cy="-41" r="2.5" fill="' + SUN + '"/>' : '') + '</g>';
  }

  function bush(x, y, s, tone) {
    var c = tone || FYN;
    return '<g transform="translate(' + n(x) + ' ' + n(y) + ') scale(' + s + ')">' +
      '<ellipse cx="0" cy="2" rx="15" ry="4" fill="' + INK + '" opacity=".12"/>' +
      '<circle cx="-7" cy="-4" r="7" fill="' + c + '" opacity=".78"/><circle cx="6" cy="-5" r="8" fill="' + c + '" opacity=".9"/>' +
      '<circle cx="0" cy="-10" r="7" fill="' + c + '"/><circle cx="-2" cy="-12" r="2.4" fill="' + PAPER + '" opacity=".35"/></g>';
  }

  function koppie(x, y, s, fill) {
    var f = fill || OCHRE;
    return '<g transform="translate(' + n(x) + ' ' + n(y) + ') scale(' + s + ')">' +
      '<ellipse cx="0" cy="3" rx="17" ry="4" fill="' + INK + '" opacity=".14"/>' +
      '<path d="M-16 2 Q-16 -10 -6 -12 Q-2 -20 6 -16 Q16 -14 16 2 Z" fill="' + f + '"/>' +
      '<path d="M-6 -12 Q-2 -20 6 -16" stroke="' + INK + '" stroke-width="2" fill="none" opacity=".25"/>' +
      '<path d="M-8 -3 Q-2 -6 4 -3 M2 -10 Q6 -8 10 -9" stroke="' + PAPER + '" stroke-width="1.6" fill="none" opacity=".35"/>' +
      '<circle cx="-11" cy="0" r="4.5" fill="' + f + '"/><circle cx="12" cy="0" r="4" fill="' + f + '" opacity=".85"/></g>';
  }

  /** The delivery drone, seen from above, nose pointing east before rotation. */
  function drone(o) {
    var opt = o || {};
    var rotor = function(x, y) {
      return '<g transform="translate(' + x + ' ' + y + ')"><circle r="7.5" fill="' + SKY_T + '" stroke="' + INK + '" stroke-width="1.8"/>' +
        '<path d="M-6 0 H6" stroke="' + INK + '" stroke-width="2" stroke-linecap="round" class="rt-rotor"/></g>';
    };
    return '<g class="rt-drone-body">' +
      '<ellipse cx="2" cy="4" rx="14" ry="5" fill="' + INK + '" opacity=".18"/>' +
      '<path d="M-11 -11 L11 11 M-11 11 L11 -11" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/>' +
      rotor(-11, -11) + rotor(11, -11) + rotor(-11, 11) + rotor(11, 11) +
      '<rect x="-9" y="-7" width="18" height="14" rx="6" fill="' + (opt.body || PAPER) + '" stroke="' + INK + '" stroke-width="2.2"/>' +
      '<rect x="-6" y="-4" width="8" height="8" rx="2.5" fill="' + SKY + '" stroke="' + INK + '" stroke-width="1.6"/>' +
      '<circle cx="6.5" cy="0" r="2.6" fill="' + EMBER + '"/></g>';
  }

  // ---------------------------------------------------------------------
  // Backdrops (full bleed behind the lesson chrome).

  function karoo(mode) {
    var W = 1366;
    var H = 768;
    var night = mode === 'night';
    var svg = '<svg class="rt-backdrop" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMax slice" aria-hidden="true">';
    if (night) {
      svg += '<rect width="' + W + '" height="' + H + '" fill="' + NIGHT0 + '"/>' +
        '<rect y="250" width="' + W + '" height="520" fill="' + NIGHT1 + '"/>' +
        '<rect y="380" width="' + W + '" height="400" fill="' + NIGHT2 + '" opacity=".55"/>';
      scatter(70, 31, W, 340).forEach(function(p) {
        svg += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (p[2] > 0.86 ? 2 : 1.2) + '" fill="' + PAPER + '" opacity="' + n(0.25 + p[2] * 0.6) + '"/>';
      });
      svg += '<circle cx="1120" cy="120" r="62" fill="' + SUN_T + '" opacity=".08"/><circle cx="1120" cy="120" r="38" fill="' + SUN_T + '" opacity=".92"/>' +
        '<circle cx="1108" cy="110" r="7" fill="' + PAPER3 + '" opacity=".55"/><circle cx="1132" cy="132" r="4" fill="' + PAPER3 + '" opacity=".55"/>';
      svg += mesa(40, 520, 380, 120, NIGHT2) + mesa(330, 540, 300, 90, '#30264F') + mesa(820, 520, 420, 140, NIGHT2) +
        mesa(1100, 545, 300, 80, '#30264F');
      // The relay tower with its signal rings.
      svg += '<g transform="translate(684 540)">' +
        '<path d="M-30 0 L-6 -300 M30 0 L6 -300 M-24 -60 L22 -120 M24 -60 L-22 -120 M-18 -140 L14 -200 M18 -140 L-14 -200 M-12 -220 L8 -260 M12 -220 L-8 -260" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/>' +
        '<circle cx="0" cy="-306" r="9" fill="' + EMBER + '"/>' +
        '<circle cx="0" cy="-306" r="30" fill="none" stroke="' + EMBER + '" stroke-width="3" opacity=".55" class="rt-ring"/>' +
        '<circle cx="0" cy="-306" r="56" fill="none" stroke="' + EMBER + '" stroke-width="2.5" opacity=".3" class="rt-ring rt-ring--2"/></g>';
      svg += '<path d="M0 640 C220 600 420 628 684 610 C940 594 1140 622 1366 604 V768 H0Z" fill="' + NIGHT0 + '"/>' +
        '<path d="M80 700 H420 Q470 700 500 660 T620 620 H684" fill="none" stroke="' + EMBER + '" stroke-width="4" stroke-linecap="round" opacity=".75"/>' +
        '<path d="M1300 700 H960 Q900 700 870 660 T760 620 H700" fill="none" stroke="' + SKY + '" stroke-width="4" stroke-linecap="round" opacity=".6"/>';
      scatter(14, 77, W, 90).forEach(function(p) {
        svg += '<circle cx="' + p[0] + '" cy="' + n(660 + p[1]) + '" r="2.4" fill="#FFE066" opacity="' + n(0.5 + p[2] * 0.4) + '"/>';
      });
      return svg + '</svg>';
    }
    // Afternoon: banded sky, layered mesas, veld and a windpump.
    svg += '<rect width="' + W + '" height="' + H + '" fill="' + SUN_T + '"/>' +
      '<rect y="150" width="' + W + '" height="620" fill="' + OCHRE_T + '"/>' +
      '<rect y="250" width="' + W + '" height="520" fill="#F3D7B0"/>' +
      '<circle cx="1150" cy="150" r="96" fill="' + SUN + '" opacity=".22"/><circle cx="1150" cy="150" r="64" fill="' + SUN + '"/>';
    scatter(5, 13, W, 120).forEach(function(p, i) {
      svg += '<ellipse cx="' + p[0] + '" cy="' + n(40 + p[1] * 0.7) + '" rx="' + (60 + i * 14) + '" ry="12" fill="' + PAPER + '" opacity=".65"/>';
    });
    svg += mesa(-20, 430, 420, 150, OCHRE, '.35') + mesa(300, 440, 260, 96, OCHRE, '.28') + mesa(820, 430, 520, 180, OCHRE, '.35') +
      mesa(560, 470, 300, 80, OCHRE, '.55') + mesa(40, 500, 300, 70, OCHRE, '.7') + mesa(1060, 500, 340, 90, OCHRE, '.65');
    svg += '<path d="M0 520 C200 500 420 520 700 506 C960 494 1180 512 1366 500 V768 H0Z" fill="#E7B884"/>' +
      '<path d="M0 600 C240 580 520 604 800 590 C1040 578 1220 596 1366 586 V768 H0Z" fill="' + OCHRE + '" opacity=".45"/>';
    svg += windpump(1240, 560, 1.25, {colour: INK, spin: true});
    svg += '<path d="M1180 560 H1300" stroke="' + INK + '" stroke-width="3" opacity=".35"/>';
    [[60, 610, 1], [220, 640, 0.8], [520, 620, 0.9], [880, 640, 1.1], [1080, 610, 0.8]].forEach(function(b, i) {
      svg += i % 2 ? bush(b[0], b[1], b[2], '#178A52') : aloe(b[0], b[1], b[2] * 1.4, i === 2);
    });
    scatter(30, 41, W, 170).forEach(function(p) {
      svg += '<circle cx="' + p[0] + '" cy="' + n(600 + p[1]) + '" r="' + n(1.5 + p[2] * 2) + '" fill="' + OCHRE + '" opacity=".35"/>';
    });
    return svg + '</svg>';
  }

  // ---------------------------------------------------------------------
  // Trail tiles (Karoo, fixed palette). Cells are 40 units.

  function trailTile(x, y) {
    var X = x * CELL;
    var Y = y * CELL;
    var r = hash(x, y, 1);
    var out = '<rect x="' + X + '" y="' + Y + '" width="' + CELL + '" height="' + CELL + '" fill="' + ((x + y) % 2 ? '#F3D7B0' : OCHRE_T) + '"/>';
    out += '<rect x="' + (X + 2) + '" y="' + (Y + 2) + '" width="' + (CELL - 4) + '" height="' + (CELL - 4) + '" rx="5" fill="none" stroke="' + OCHRE + '" stroke-width="1" opacity=".28"/>';
    if (r > 0.45) {
      out += '<path d="M' + (X + 8) + ' ' + (Y + 12 + Math.round(r * 10)) + ' l7 3 l5 -4 l8 5" fill="none" stroke="' + OCHRE + '" stroke-width="1.3" opacity=".4" stroke-linecap="round"/>';
    }
    out += '<circle cx="' + (X + 10 + Math.round(r * 20)) + '" cy="' + (Y + 30 - Math.round(r * 8)) + '" r="1.8" fill="' + OCHRE + '" opacity=".4"/>' +
      '<circle cx="' + (X + 30 - Math.round(r * 9)) + '" cy="' + (Y + 9 + Math.round(r * 6)) + '" r="1.3" fill="' + OCHRE + '" opacity=".35"/>';
    return out;
  }

  function scrubTile(x, y, theme) {
    var X = x * CELL;
    var Y = y * CELL;
    var r = hash(x, y, 2);
    var out = '<rect x="' + X + '" y="' + Y + '" width="' + CELL + '" height="' + CELL + '" fill="#E2AE76"/>';
    out += '<circle cx="' + (X + 6 + Math.round(r * 26)) + '" cy="' + (Y + 34) + '" r="1.6" fill="' + OCHRE + '" opacity=".6"/>';
    var cx = X + 20;
    var cy = Y + 31;
    var k = Math.floor(r * 5);
    if (k === 0) {
      out += koppie(cx, cy, 0.95);
    } else if (k === 1) {
      out += aloe(cx, cy + 2, 0.85, r > 0.15);
    } else if (k === 2) {
      out += bush(cx, cy, 0.95, '#178A52');
    } else if (k === 3) {
      out += bush(cx - 7, cy, 0.6, FYN) + koppie(cx + 8, cy + 2, 0.55);
    } else {
      out += '<path d="M' + (cx - 12) + ' ' + cy + ' q4 -12 8 0 q3 -9 7 0 q4 -11 8 0" fill="none" stroke="#178A52" stroke-width="2.4" stroke-linecap="round"/>';
    }
    return out;
  }

  /** Hazards are important, so they carry an ink outline. */
  function hazardArt(kind, x, y, colours) {
    var X = x * CELL;
    var Y = y * CELL;
    var c = colours || {};
    var cx = X + 20;
    var cy = Y + 22;
    if (kind === 'puddle') {
      return '<ellipse cx="' + cx + '" cy="' + (cy + 2) + '" rx="16" ry="11" fill="' + (c.water || SKY) + '" stroke="' + INK + '" stroke-width="2"/>' +
        '<path d="M' + (cx - 8) + ' ' + cy + ' q4 -3 8 0 q4 3 8 0" fill="none" stroke="' + PAPER + '" stroke-width="1.8" opacity=".8"/>' +
        '<circle cx="' + (cx + 8) + '" cy="' + (cy + 6) + '" r="2" fill="' + PAPER + '" opacity=".7"/>';
    }
    if (kind === 'rockfall') {
      return '<path d="M' + (cx - 14) + ' ' + (cy - 14) + ' l5 -4 M' + (cx - 6) + ' ' + (cy - 16) + ' l3 -5 M' + (cx + 4) + ' ' + (cy - 15) + ' l4 -4" stroke="' + INK + '" stroke-width="1.8" stroke-linecap="round" opacity=".55"/>' +
        '<path d="M' + (cx - 15) + ' ' + (cy + 12) + ' l4 -12 l9 -4 l7 6 l-2 10 z" fill="' + (c.rock || INK3) + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>' +
        '<path d="M' + (cx + 2) + ' ' + (cy + 12) + ' l3 -10 l8 -1 l4 11 z" fill="' + (c.rock2 || '#A79FB6') + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>' +
        '<circle cx="' + (cx - 2) + '" cy="' + (cy - 6) + '" r="4" fill="' + (c.rock || INK3) + '" stroke="' + INK + '" stroke-width="1.8"/>';
    }
    if (kind === 'crater') {
      return '<ellipse cx="' + cx + '" cy="' + (cy + 2) + '" rx="16" ry="11" fill="' + (c.rim || NIGHT2) + '" stroke="' + INK + '" stroke-width="2"/>' +
        '<ellipse cx="' + (cx + 1) + '" cy="' + (cy + 4) + '" rx="10" ry="6" fill="' + (c.pit || NIGHT0) + '"/>' +
        '<path d="M' + (cx - 12) + ' ' + (cy - 2) + ' q6 -6 14 -5" fill="none" stroke="' + PAPER + '" stroke-width="1.6" opacity=".45"/>';
    }
    // Thorns: a tangle of dark branches with ember berries.
    return '<ellipse cx="' + cx + '" cy="' + (cy + 10) + '" rx="15" ry="4" fill="' + INK + '" opacity=".15"/>' +
      '<path d="M' + (cx - 14) + ' ' + (cy + 8) + ' L' + (cx - 4) + ' ' + (cy - 8) + ' L' + (cx + 2) + ' ' + (cy + 4) + ' L' + (cx + 8) + ' ' + (cy - 12) +
        ' L' + (cx + 14) + ' ' + (cy + 8) + '" fill="' + (c.thorn || '#5B5170') + '" stroke="' + INK + '" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<path d="M' + (cx - 9) + ' ' + (cy) + ' l-5 -3 M' + (cx - 1) + ' ' + (cy - 4) + ' l2 -6 M' + (cx + 6) + ' ' + (cy - 4) + ' l6 -2 M' + (cx + 10) + ' ' + (cy + 2) +
        ' l5 1 M' + (cx - 4) + ' ' + (cy + 4) + ' l-2 5" stroke="' + INK + '" stroke-width="1.8" stroke-linecap="round"/>' +
      '<circle cx="' + (cx - 6) + '" cy="' + (cy - 2) + '" r="2.4" fill="' + EMBER + '" stroke="' + INK + '" stroke-width="1"/>' +
      '<circle cx="' + (cx + 7) + '" cy="' + (cy - 6) + '" r="2.4" fill="' + EMBER + '" stroke="' + INK + '" stroke-width="1"/>';
  }

  function dropArt(x, y, order, got) {
    var cx = x * CELL + 20;
    var cy = y * CELL + 20;
    var out = '<g class="rt-drop' + (got ? ' is-got' : '') + '" data-item="' + x + ',' + y + '">' +
      '<ellipse cx="' + cx + '" cy="' + (cy + 13) + '" rx="8" ry="2.5" fill="' + INK + '" opacity=".15"/>' +
      '<path d="M' + cx + ' ' + (cy - 13) + ' C' + (cx + 4) + ' ' + (cy - 5) + ' ' + (cx + 10) + ' ' + (cy) + ' ' + (cx + 10) + ' ' + (cy + 4) +
        ' A10 10 0 0 1 ' + (cx - 10) + ' ' + (cy + 4) + ' C' + (cx - 10) + ' ' + cy + ' ' + (cx - 4) + ' ' + (cy - 5) + ' ' + cx + ' ' + (cy - 13) + 'Z" fill="' + SKY + '" stroke="' + INK + '" stroke-width="2.2"/>' +
      '<path d="M' + (cx - 5) + ' ' + (cy + 2) + ' q0 -4 3 -7" fill="none" stroke="' + PAPER + '" stroke-width="2" stroke-linecap="round"/>';
    if (order) {
      out += '<circle cx="' + (cx + 11) + '" cy="' + (cy - 10) + '" r="7.5" fill="' + SUN + '" stroke="' + INK + '" stroke-width="1.8"/>' +
        '<text x="' + (cx + 11) + '" y="' + (cy - 6.6) + '" text-anchor="middle" font-size="10" font-weight="800" fill="' + INK + '" font-family="var(--f-display, sans-serif)">' + order + '</text>';
    }
    return out + '</g>';
  }

  function switchArt(x, y, on) {
    var cx = x * CELL + 20;
    var cy = y * CELL + 24;
    return '<g class="rt-switch' + (on ? ' is-on' : '') + '">' +
      '<rect x="' + (cx - 12) + '" y="' + (cy - 2) + '" width="24" height="10" rx="3" fill="' + SUN + '" stroke="' + INK + '" stroke-width="2"/>' +
      '<path d="M' + cx + ' ' + cy + ' L' + (cx + (on ? 9 : -9)) + ' ' + (cy - 14) + '" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/>' +
      '<circle cx="' + (cx + (on ? 9 : -9)) + '" cy="' + (cy - 15) + '" r="4" fill="' + EMBER + '" stroke="' + INK + '" stroke-width="1.8"/></g>';
  }

  function gateArt(x, y, open) {
    var X = x * CELL;
    var Y = y * CELL;
    if (open) {
      return '<g class="rt-gate is-open"><path d="M' + (X + 4) + ' ' + (Y + 8) + ' V' + (Y + 34) + ' M' + (X + 36) + ' ' + (Y + 8) + ' V' + (Y + 34) + '" stroke="' + OCHRE + '" stroke-width="4" stroke-linecap="round"/>' +
        '<path d="M' + (X + 6) + ' ' + (Y + 12) + ' l8 -6 M' + (X + 6) + ' ' + (Y + 26) + ' l8 -6" stroke="' + INK + '" stroke-width="2" opacity=".55"/></g>';
    }
    return '<g class="rt-gate"><rect x="' + (X + 4) + '" y="' + (Y + 9) + '" width="32" height="24" rx="2" fill="' + OCHRE + '" stroke="' + INK + '" stroke-width="2.2"/>' +
      '<path d="M' + (X + 4) + ' ' + (Y + 21) + ' H' + (X + 36) + ' M' + (X + 13) + ' ' + (Y + 9) + ' V' + (Y + 33) + ' M' + (X + 22) + ' ' + (Y + 9) + ' V' + (Y + 33) + ' M' + (X + 31) + ' ' + (Y + 9) + ' V' + (Y + 33) + '" stroke="' + INK + '" stroke-width="1.6" opacity=".6"/>' +
      '<rect x="' + (X + 16) + '" y="' + (Y + 17) + '" width="8" height="8" rx="2" fill="' + SUN + '" stroke="' + INK + '" stroke-width="1.6"/></g>';
  }

  function startArt(x, y) {
    var cx = x * CELL + 20;
    var cy = y * CELL + 20;
    return '<g class="rt-start"><ellipse cx="' + cx + '" cy="' + (cy + 2) + '" rx="15" ry="12" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2" stroke-dasharray="4 3"/>' +
      '</g>';
  }

  /** The goal: a windpump with its reservoir. */
  function goalArt(x, y, lit) {
    var cx = x * CELL + 20;
    var cy = y * CELL + 37;
    return '<g class="rt-goal' + (lit ? ' is-lit' : '') + '">' +
      '<ellipse cx="' + (cx - 2) + '" cy="' + (cy - 2) + '" rx="17" ry="5" fill="' + SKY + '" stroke="' + INK + '" stroke-width="1.8"/>' +
      windpump(cx - 4, cy - 4, 0.38, {spin: true}) + '</g>';
  }

  /**
   * A Karoo Trails board. level: a ThinkaSolver level. opts: {got: {i: 1},
   * keys: bool, preview: [{x,y}], trace: [{x,y}], blocked: [{x,y}]}.
   */
  function board(level, opts) {
    var o = opts || {};
    var W = level.w * CELL;
    var H = level.h * CELL;
    var tiles = '';
    var marks = '';
    var x;
    var y;
    for (y = 0; y < level.h; y++) {
      for (x = 0; x < level.w; x++) {
        var t = level.cells[y * level.w + x];
        tiles += t === 0 ? scrubTile(x, y) : trailTile(x, y);
        if (t === 5) {
          marks += hazardArt('thorns', x, y);
        }
      }
    }
    Object.keys(level.doors || {}).forEach(function(id) {
      level.doors[id].forEach(function(p) {
        marks += gateArt(p.x, p.y, !!o.open);
      });
    });
    Object.keys(level.keys || {}).forEach(function(id) {
      marks += switchArt(level.keys[id].x, level.keys[id].y, !!o.open);
    });
    (level.items || []).forEach(function(it, i) {
      marks += dropArt(it.x, it.y, level.ordered ? it.order : 0, o.got && o.got[i]);
    });
    marks += startArt(level.start.x, level.start.y);
    marks += goalArt(level.goal.x, level.goal.y, o.lit);
    var line = '';
    if (o.preview && o.preview.length > 1) {
      line += '<polyline class="rt-preview" points="' + o.preview.map(function(p) {
        return (p.x * CELL + 20) + ',' + (p.y * CELL + 20);
      }).join(' ') + '" fill="none" stroke="' + EMBER + '" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round" stroke-linejoin="round"/>';
    }
    line += '<polyline id="rtTrace" class="rt-trace" points="" fill="none" stroke="' + EMBER + '" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<polyline id="rtTraceHi" class="rt-trace-hi" points="" fill="none" stroke="' + PAPER + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>';
    var grid = '<path d="' + (function() {
      var d = '';
      for (var gx = 1; gx < level.w; gx++) {
        d += 'M' + gx * CELL + ' 0V' + H;
      }
      for (var gy = 1; gy < level.h; gy++) {
        d += 'M0 ' + gy * CELL + 'H' + W;
      }
      return d;
    })() + '" stroke="' + INK + '" stroke-width=".6" opacity=".08"/>';
    var frame = '<rect x="1.2" y="1.2" width="' + (W - 2.4) + '" height="' + (H - 2.4) + '" rx="10" fill="none" stroke="' + INK + '" stroke-width="2.4"/>';
    return '<svg class="rt-board" viewBox="0 0 ' + W + ' ' + H + '" data-w="' + level.w + '" data-h="' + level.h + '" role="img" aria-label="Karoo trail">' +
      '<defs><clipPath id="rtClip"><rect width="' + W + '" height="' + H + '" rx="10"/></clipPath></defs><g clip-path="url(#rtClip)">' +
      tiles + grid + marks + line + '</g>' + frame +
      '<g id="rtDrone" class="rt-drone" transform="translate(' + (level.start.x * CELL + 20) + ' ' + (level.start.y * CELL + 20) + ') rotate(' + ((level.start.dir - 1) * 90) + ')">' +
        drone() + '</g>' +
      '<g id="rtSay" class="rt-say" hidden></g>' +
      '</svg>';
  }

  /** A speech bubble over a cell. */
  function sayBubble(x, y, text, w, h) {
    var bw = Math.max(52, String(text).length * 7 + 18);
    var bx = Math.min(Math.max(4, x * CELL + 20 - bw / 2), w * CELL - bw - 4);
    var by = Math.max(2, y * CELL - 26);
    return '<rect x="' + n(bx) + '" y="' + by + '" width="' + n(bw) + '" height="22" rx="8" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2"/>' +
      '<path d="M' + (x * CELL + 16) + ' ' + (by + 21) + ' l4 7 l4 -7" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>' +
      '<text x="' + n(bx + bw / 2) + '" y="' + (by + 15) + '" text-anchor="middle" font-size="12" font-weight="800" fill="' + INK + '" font-family="var(--f-display, sans-serif)">' + esc(text) + '</text>';
  }

  // ---------------------------------------------------------------------
  // Themed Level 1 map (the child's palette and sprites).

  function spriteRects(grid, w, h, palette, X, Y, size) {
    var px = size / Math.max(w, h);
    var ox = X + (size - w * px) / 2;
    var oy = Y + (size - h * px) / 2;
    var out = '';
    for (var i = 0; i < w * h; i++) {
      if (grid[i]) {
        out += '<rect x="' + n(ox + (i % w) * px) + '" y="' + n(oy + Math.floor(i / w) * px) + '" width="' + n(px + 0.05) + '" height="' + n(px + 0.05) +
          '" fill="' + (palette[grid[i] - 1] || INK) + '"/>';
      }
    }
    return out;
  }

  function themeGoal(kind, x, y, c) {
    var X = x * CELL;
    var Y = y * CELL;
    var cx = X + 20;
    if (kind === 'protea') {
      return '<path d="M' + cx + ' ' + (Y + 36) + ' V' + (Y + 22) + '" stroke="' + c[2] + '" stroke-width="3"/>' +
        '<path d="M' + (cx - 11) + ' ' + (Y + 20) + ' L' + (cx - 6) + ' ' + (Y + 6) + ' L' + (cx - 1) + ' ' + (Y + 15) + ' L' + cx + ' ' + (Y + 3) +
        ' L' + (cx + 1) + ' ' + (Y + 15) + ' L' + (cx + 6) + ' ' + (Y + 6) + ' L' + (cx + 11) + ' ' + (Y + 20) + ' Q' + cx + ' ' + (Y + 28) + ' ' + (cx - 11) + ' ' + (Y + 20) +
        'Z" fill="' + c[3] + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>';
    }
    if (kind === 'lighthouse') {
      return '<path d="M' + (cx - 8) + ' ' + (Y + 36) + ' L' + (cx - 5) + ' ' + (Y + 10) + ' H' + (cx + 5) + ' L' + (cx + 8) + ' ' + (Y + 36) + 'Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2"/>' +
        '<path d="M' + (cx - 7) + ' ' + (Y + 22) + ' H' + (cx + 7) + '" stroke="' + c[3] + '" stroke-width="5"/>' +
        '<rect x="' + (cx - 6) + '" y="' + (Y + 4) + '" width="12" height="7" rx="2" fill="' + c[3] + '" stroke="' + INK + '" stroke-width="2"/>';
    }
    if (kind === 'antenna') {
      return '<path d="M' + cx + ' ' + (Y + 36) + ' V' + (Y + 10) + ' M' + (cx - 9) + ' ' + (Y + 16) + ' H' + (cx + 9) + ' M' + (cx - 6) + ' ' + (Y + 24) + ' H' + (cx + 6) + '" stroke="' + INK + '" stroke-width="2.5" stroke-linecap="round"/>' +
        '<circle cx="' + cx + '" cy="' + (Y + 8) + '" r="4" fill="' + c[3] + '" stroke="' + INK + '" stroke-width="1.8"/>' +
        '<path d="M' + (cx - 10) + ' ' + (Y + 4) + ' a12 12 0 0 1 20 0" fill="none" stroke="' + c[3] + '" stroke-width="2"/>';
    }
    if (kind === 'pad') {
      return '<ellipse cx="' + cx + '" cy="' + (Y + 24) + '" rx="16" ry="10" fill="' + c[2] + '" stroke="' + INK + '" stroke-width="2"/>' +
        '<text x="' + cx + '" y="' + (Y + 29) + '" text-anchor="middle" font-size="13" font-weight="900" fill="' + c[3] + '" font-family="var(--f-display, sans-serif)">H</text>';
    }
    return windpump(cx - 3, Y + 34, 0.38, {colour: INK});
  }

  /**
   * The Level 1 map in the cart's palette. tiles: 12×8 legend string.
   * opts: {theme, palette, sprites: {hero, enemy, collectible} grids,
   * hazards: {a, b}, goal, preview: [{x,y}], blocked: [{x,y}], solved}.
   */
  function themedMap(tiles, opts) {
    var o = opts || {};
    var c = o.palette || ['#2A2147', '#F6E4D0', '#C9772B', '#FFC233'];
    var w = 12;
    var h = 8;
    var W = w * CELL;
    var H = h * CELL;
    var out = '';
    var top = '';
    var sp = o.sprites || {};
    var hz = o.hazards || {a: 'thorns', b: 'rockfall'};
    var hzCol = {water: c[2], rock: c[2], rock2: c[1], rim: c[2], pit: c[0], thorn: c[0]};
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var ch = tiles.charAt(y * w + x);
        var X = x * CELL;
        var Y = y * CELL;
        var r = hash(x, y, 5);
        if (ch === '#') {
          out += '<rect x="' + X + '" y="' + Y + '" width="' + CELL + '" height="' + CELL + '" fill="' + c[0] + '"/>';
          var k = Math.floor(r * 4);
          if (k === 0) {
            out += '<path d="M' + (X + 6) + ' ' + (Y + 32) + ' Q' + (X + 8) + ' ' + (Y + 16) + ' ' + (X + 20) + ' ' + (Y + 14) + ' Q' + (X + 33) + ' ' + (Y + 16) + ' ' + (X + 34) + ' ' + (Y + 32) + 'Z" fill="' + c[2] + '" opacity=".75"/>';
          } else if (k === 1) {
            out += '<circle cx="' + (X + 14) + '" cy="' + (Y + 24) + '" r="8" fill="' + c[2] + '" opacity=".6"/><circle cx="' + (X + 25) + '" cy="' + (Y + 22) + '" r="9" fill="' + c[2] + '" opacity=".8"/>';
          } else if (k === 2) {
            out += '<path d="M' + (X + 8) + ' ' + (Y + 30) + ' l6 -14 l6 14 l6 -10 l6 10" fill="none" stroke="' + c[2] + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>';
          } else {
            out += '<rect x="' + (X + 10) + '" y="' + (Y + 14) + '" width="20" height="18" rx="4" fill="' + c[2] + '" opacity=".55"/>';
          }
          out += '<circle cx="' + (X + 8 + Math.round(r * 24)) + '" cy="' + (Y + 8) + '" r="1.3" fill="' + c[1] + '" opacity=".4"/>';
          continue;
        }
        out += '<rect x="' + X + '" y="' + Y + '" width="' + CELL + '" height="' + CELL + '" fill="' + c[1] + '"/>' +
          '<rect x="' + (X + 2) + '" y="' + (Y + 2) + '" width="' + (CELL - 4) + '" height="' + (CELL - 4) + '" rx="5" fill="none" stroke="' + c[0] + '" stroke-width="1" opacity=".14"/>' +
          '<circle cx="' + (X + 10 + Math.round(r * 18)) + '" cy="' + (Y + 28) + '" r="1.5" fill="' + c[0] + '" opacity=".18"/>';
        if (ch === '^' || ch === '~') {
          top += hazardArt(ch === '^' ? hz.a : hz.b, x, y, hzCol);
        } else if (ch === '*') {
          top += sp.collectible ? '<g class="rt-mapitem">' + spriteRects(sp.collectible.grid, sp.collectible.w, sp.collectible.h, c, X + 9, Y + 9, 22) + '</g>' :
              dropArt(x, y, 0);
        } else if (ch === 'r') {
          top += sp.enemy ? spriteRects(sp.enemy.grid, sp.enemy.w, sp.enemy.h, c, X + 4, Y + 4, 32) :
              '<circle cx="' + (X + 20) + '" cy="' + (Y + 20) + '" r="12" fill="' + c[3] + '" stroke="' + INK + '" stroke-width="2"/>';
        } else if (ch === 'S') {
          top += '<ellipse cx="' + (X + 20) + '" cy="' + (Y + 34) + '" rx="13" ry="3.5" fill="' + INK + '" opacity=".2"/>' +
            (sp.hero ? spriteRects(sp.hero.grid, sp.hero.w, sp.hero.h, c, X + 3, Y + 2, 34) :
              '<circle cx="' + (X + 20) + '" cy="' + (Y + 20) + '" r="12" fill="' + EMBER + '" stroke="' + INK + '" stroke-width="2"/>');
        } else if (ch === 'G') {
          top += '<circle cx="' + (X + 20) + '" cy="' + (Y + 22) + '" r="17" fill="' + c[3] + '" opacity=".28"/>' + themeGoal(o.goal, x, y, c);
        }
      }
    }
    var grid = '';
    for (var gx = 1; gx < w; gx++) {
      grid += 'M' + gx * CELL + ' 0V' + H;
    }
    for (var gy = 1; gy < h; gy++) {
      grid += 'M0 ' + gy * CELL + 'H' + W;
    }
    var shade = (o.blocked || []).map(function(p) {
      return '<rect class="rt-blocked" x="' + (p.x * CELL + 2) + '" y="' + (p.y * CELL + 2) + '" width="' + (CELL - 4) + '" height="' + (CELL - 4) +
        '" rx="6" fill="' + JAC + '" fill-opacity=".38" stroke="' + JAC_D + '" stroke-width="2.5" stroke-dasharray="5 3"/>';
    }).join('');
    var path = o.preview && o.preview.length > 1 ? '<polyline class="rt-preview" points="' + o.preview.map(function(p) {
      return (p.x * CELL + 20) + ',' + (p.y * CELL + 20);
    }).join(' ') + '" fill="none" stroke="' + EMBER + '" stroke-width="3.5" stroke-dasharray="1 8" stroke-linecap="round" stroke-linejoin="round"/>' : '';
    return '<svg class="rt-map" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Your Level 1 map">' + out +
      '<path d="' + grid + '" stroke="' + INK + '" stroke-width=".7" opacity=".12"/>' + path + top + shade +
      '<g id="rtMapFx"></g></svg>';
  }

  // ---------------------------------------------------------------------
  // Signal Relays: the relay station (Studio Crew).

  function packet(x, y, value, cls) {
    return '<g class="rt-packet' + (cls ? ' ' + cls : '') + '" transform="translate(' + n(x) + ' ' + n(y) + ')">' +
      '<rect x="-22" y="-14" width="44" height="28" rx="6" fill="' + SUN_T + '" stroke="' + INK + '" stroke-width="2"/>' +
      '<path d="M-22 -10 L0 2 L22 -10" fill="none" stroke="' + OCHRE + '" stroke-width="1.6" opacity=".7"/>' +
      '<text y="7" text-anchor="middle" font-size="15" font-weight="800" fill="' + INK + '" font-family="JetBrains Mono, monospace">' + esc(value) + '</text></g>';
  }

  /**
   * state: {inbox: [], outbox: [], pads: [], hand, at: 'in'|'out'|0|1|2, flash}
   * The worker walks between the inbox belt, the floor pads and the outbox.
   */
  function relayStation(state) {
    var s = state || {};
    var W = 720;
    var H = 380;
    var at = s.at === undefined ? 'in' : s.at;
    var wx = at === 'in' ? 170 : (at === 'out' ? 550 : 270 + Number(at) * 90);
    var svg = '<svg class="rt-station" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Signal relay station">' +
      '<rect width="' + W + '" height="' + H + '" rx="14" fill="' + NIGHT1 + '"/>' +
      '<rect y="250" width="' + W + '" height="130" fill="' + NIGHT2 + '"/>';
    scatter(30, 5, W, 150).forEach(function(p) {
      svg += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="1.2" fill="' + PAPER + '" opacity="' + n(0.25 + p[2] * 0.5) + '"/>';
    });
    svg += mesa(10, 250, 230, 60, '#30264F') + mesa(470, 250, 260, 80, '#30264F');
    svg += '<g transform="translate(360 250)"><path d="M-16 0 L-3 -170 M16 0 L3 -170 M-12 -40 L10 -80 M12 -40 L-10 -80 M-8 -100 L6 -140 M8 -100 L-6 -140" stroke="' + INK + '" stroke-width="3.5" stroke-linecap="round"/>' +
      '<circle cx="0" cy="-174" r="6" fill="' + EMBER + '"/><circle cx="0" cy="-174" r="18" fill="none" stroke="' + EMBER + '" stroke-width="2" opacity=".5" class="rt-ring"/></g>';
    // Belts.
    svg += '<g><rect x="18" y="52" width="104" height="300" rx="10" fill="' + NIGHT0 + '" stroke="' + INK + '" stroke-width="2"/>' +
      '<text x="70" y="44" text-anchor="middle" font-size="12" font-weight="800" fill="' + SUN_T + '" letter-spacing="1.5" font-family="var(--f-display, sans-serif)">INBOX</text>' +
      '<rect x="598" y="52" width="104" height="300" rx="10" fill="' + NIGHT0 + '" stroke="' + INK + '" stroke-width="2"/>' +
      '<text x="650" y="44" text-anchor="middle" font-size="12" font-weight="800" fill="' + SUN_T + '" letter-spacing="1.5" font-family="var(--f-display, sans-serif)">OUTBOX</text>';
    for (var b = 0; b < 9; b++) {
      svg += '<path d="M28 ' + (70 + b * 32) + ' H112 M608 ' + (70 + b * 32) + ' H692" stroke="' + NIGHT2 + '" stroke-width="2"/>';
    }
    svg += '</g>';
    (s.inbox || []).slice(0, 9).forEach(function(v, i) {
      svg += packet(70, 76 + i * 32, v, i === 0 ? 'is-next' : '');
    });
    if ((s.inbox || []).length > 9) {
      svg += '<text x="70" y="364" text-anchor="middle" font-size="11" fill="' + PAPER + '" opacity=".7">+' + (s.inbox.length - 9) + ' more</text>';
    }
    (s.outbox || []).slice(-9).forEach(function(v, i, arr) {
      svg += packet(650, 76 + (arr.length - 1 - i) * 32, v, (s.wrongOut === (s.outbox.length - arr.length + i)) ? 'is-wrong' : '');
    });
    // Floor pads.
    for (var p = 0; p < 3; p++) {
      var px = 270 + p * 90;
      var val = s.pads && s.pads[p] !== null && s.pads[p] !== undefined ? s.pads[p] : null;
      svg += '<g class="rt-pad' + (s.flash === p ? ' is-flash' : '') + '">' +
        '<ellipse cx="' + px + '" cy="318" rx="38" ry="14" fill="' + NIGHT0 + '" opacity=".5"/>' +
        '<path d="M' + (px - 36) + ' 310 L' + (px - 18) + ' 296 H' + (px + 18) + ' L' + (px + 36) + ' 310 L' + (px + 18) + ' 324 H' + (px - 18) + ' Z" fill="' + SKY_D + '" stroke="' + INK + '" stroke-width="2"/>' +
        '<text x="' + px + '" y="346" text-anchor="middle" font-size="12" font-weight="800" fill="' + SKY_T + '" font-family="JetBrains Mono, monospace">pad ' + p + '</text>' +
        (val !== null ? packet(px, 296, val) : '') + '</g>';
    }
    // The worker: a small Signal bot on a hover disc.
    svg += '<g class="rt-worker" style="transform: translate(' + wx + 'px, 222px)">' +
      '<ellipse cx="0" cy="44" rx="26" ry="7" fill="' + EMBER + '" opacity=".35"/>' +
      '<rect x="-20" y="-6" width="40" height="40" rx="12" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.5"/>' +
      '<rect x="-13" y="2" width="26" height="14" rx="5" fill="' + NIGHT1 + '"/>' +
      '<circle cx="-6" cy="9" r="3" fill="' + SUN + '"/><circle cx="6" cy="9" r="3" fill="' + SUN + '"/>' +
      '<path d="M0 -6 V-14" stroke="' + INK + '" stroke-width="2.5"/><circle cx="0" cy="-17" r="3.5" fill="' + EMBER + '" stroke="' + INK + '" stroke-width="1.5"/>' +
      '<path d="M-20 18 L-30 6 M20 18 L30 6" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/>' +
      (s.hand !== null && s.hand !== undefined ? packet(0, -34, s.hand, 'is-hand') : '') + '</g>';
    if (s.error) {
      svg += '<g class="rt-station-oops"><rect x="200" y="14" width="320" height="30" rx="10" fill="' + JAC_T + '" stroke="' + JAC_D + '" stroke-width="2"/>' +
        '<text x="360" y="34" text-anchor="middle" font-size="13" font-weight="700" fill="' + JAC_D + '">' + esc(s.error) + '</text></g>';
    }
    return svg + '</svg>';
  }

  // ---------------------------------------------------------------------
  // Network Lab topology (CAT Desk, Grades 8–9).

  function laptopIcon(x, y, label, opts) {
    var o = opts || {};
    return '<g class="rt-node' + (o.me ? ' is-me' : '') + (o.broken ? ' is-broken' : '') + '" data-node="' + esc(o.id || label) + '" transform="translate(' + x + ' ' + y + ')">' +
      '<rect x="-20" y="-16" width="40" height="26" rx="3" fill="' + (o.me ? EMBER_T : PAPER) + '" stroke="' + INK + '" stroke-width="2"/>' +
      '<rect x="-15" y="-11" width="30" height="16" rx="1.5" fill="' + (o.broken ? JAC_T : (o.me ? EMBER : SKY_T)) + '"/>' +
      '<path d="M-26 12 H26 L22 17 H-22 Z" fill="' + PAPER3 + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>' +
      '<text y="32" text-anchor="middle" font-size="10.5" font-weight="700" fill="' + INK + '">' + esc(label) + '</text></g>';
  }

  /**
   * spec: {clients: n, me: index, hubIp, lab, broken: bool, fixed: bool}
   * Positions are fixed so the packet can follow named hops.
   */
  function netMap(spec) {
    var s = spec || {};
    var W = 470;
    var H = 380;
    var N = Math.max(2, Math.min(8, s.clients || 4));
    var svg = '<svg class="rt-net" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Class network map">' +
      '<rect width="' + W + '" height="' + H + '" rx="10" fill="' + PAPER + '"/>' +
      '<rect x="10" y="96" width="' + (W - 20) + '" height="' + (H - 106) + '" rx="12" fill="' + FYN_T + '" stroke="' + FYN + '" stroke-width="2" stroke-dasharray="6 4"/>' +
      '<text x="22" y="116" font-size="11" font-weight="800" fill="#178A52" letter-spacing="1">LAN · THE CLASSROOM</text>' +
      // WAN cloud.
      '<g data-node="wan"><path d="M180 66 Q172 40 198 38 Q206 16 234 24 Q256 8 276 28 Q304 26 300 52 Q312 72 288 74 H192 Q170 76 180 66Z" fill="' + SKY_T + '" stroke="' + INK + '" stroke-width="2"/>' +
        '<text x="240" y="58" text-anchor="middle" font-size="11" font-weight="800" fill="' + SKY_D + '">INTERNET · WAN</text></g>';
    var links = '';
    var nodes = '';
    var P = {router: [240, 142], sw: [240, 214], ap: [370, 214], hub: [110, 214]};
    links += '<path d="M240 74 V128" stroke="' + SKY_D + '" stroke-width="3"/>' +
      '<path d="M240 156 V200 M256 214 H354 M224 214 H134" stroke="' + INK + '" stroke-width="3"/>';
    nodes += '<g data-node="router" transform="translate(240 142)"><rect x="-30" y="-13" width="60" height="26" rx="6" fill="' + SUN + '" stroke="' + INK + '" stroke-width="2"/>' +
      '<path d="M-18 -13 V-22 M18 -13 V-22" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>' +
      '<text y="5" text-anchor="middle" font-size="11" font-weight="800" fill="' + INK + '">Router</text></g>' +
      '<g data-node="switch" transform="translate(240 214)"><rect x="-32" y="-12" width="64" height="24" rx="5" fill="' + TIDE + '" stroke="' + INK + '" stroke-width="2"/>' +
      [-20, -10, 0, 10, 20].map(function(dx) { return '<rect x="' + (dx - 3) + '" y="-2" width="6" height="6" fill="' + NIGHT0 + '"/>'; }).join('') +
      '<text y="-17" text-anchor="middle" font-size="10.5" font-weight="800" fill="' + INK + '">Switch</text></g>' +
      '<g data-node="ap" transform="translate(370 214)"><rect x="-22" y="-10" width="44" height="20" rx="10" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2"/>' +
      '<path d="M-10 -16 a14 14 0 0 1 20 0 M-6 -21 a20 20 0 0 1 12 0" fill="none" stroke="' + SKY + '" stroke-width="2.4" stroke-linecap="round"/>' +
      '<circle r="3" fill="' + SKY + '"/><text y="25" text-anchor="middle" font-size="10.5" font-weight="800" fill="' + INK + '">Wi-Fi AP</text></g>' +
      '<g data-node="hub" transform="translate(110 214)"><rect x="-26" y="-22" width="52" height="40" rx="5" fill="' + NIGHT1 + '" stroke="' + INK + '" stroke-width="2"/>' +
      '<path d="M-18 -12 H18 M-18 -3 H18 M-18 6 H18" stroke="' + SUN + '" stroke-width="2.2"/><circle cx="14" cy="12" r="2.2" fill="' + FYN + '"/>' +
      '<text y="34" text-anchor="middle" font-size="10.5" font-weight="800" fill="' + INK + '">Hub server</text>' +
      '<text y="46" text-anchor="middle" font-size="9.5" fill="' + INK + '" opacity=".7" font-family="JetBrains Mono, monospace">' + esc(s.hubIp || '192.168.1.10') + '</text></g>';
    // Clients in an arc under the access point.
    var cl = '';
    for (var i = 0; i < N; i++) {
      var cx = 70 + i * ((W - 140) / Math.max(1, N - 1));
      var cy = 318 + (i % 2) * 14;
      var me = i === (s.me === undefined ? N - 1 : s.me);
      var broken = s.broken && !s.fixed && i === 0;
      links += '<path d="M370 224 L' + n(cx) + ' ' + (cy - 18) + '" stroke="' + (broken ? JAC : SKY) + '" stroke-width="2" stroke-dasharray="' + (broken ? '3 5' : '5 4') + '" opacity="' + (broken ? 1 : 0.65) + '"/>';
      cl += laptopIcon(n(cx), cy, me ? 'You' : (broken ? s.lab || 'Lab-3' : 'Laptop ' + (i + 1)), {me: me, broken: broken, id: me ? 'me' : 'client' + i});
    }
    svg += links + nodes + cl +
      '<circle id="rtPacket" class="rt-netpacket" r="7" cx="0" cy="0" fill="' + EMBER + '" stroke="' + INK + '" stroke-width="2" opacity="0"/>' +
      '</svg>';
    return svg;
  }

  /** Hop points for the packet: me → AP → switch → hub (and back). */
  function netHops(spec) {
    var N = Math.max(2, Math.min(8, (spec && spec.clients) || 4));
    var meI = spec && spec.me !== undefined ? spec.me : N - 1;
    var mx = 70 + meI * ((470 - 140) / Math.max(1, N - 1));
    var my = 318 + (meI % 2) * 14;
    return [{id: 'laptop', x: n(mx), y: my - 20}, {id: 'ap', x: 370, y: 214}, {id: 'switch', x: 240, y: 214}, {id: 'hub', x: 110, y: 214}];
  }

  // ---------------------------------------------------------------------
  // Small icons for the chrome.

  var ICONS = {
    move: '<path d="M4 12h12M12 6l6 6-6 6" fill="none" stroke="' + INK + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    left: '<path d="M17 18V11a4 4 0 0 0-4-4H6M10 3L6 7l4 4" fill="none" stroke="' + PAPER + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    right: '<path d="M7 18V11a4 4 0 0 1 4-4h7M14 3l4 4-4 4" fill="none" stroke="' + PAPER + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    say: '<path d="M4 6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-6l-4 4v-4H7a3 3 0 0 1-3-3z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>',
    run: '<path d="M7 4l13 8-13 8z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2" stroke-linejoin="round"/>',
    step: '<path d="M5 5l9 7-9 7zM16 5v14" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>',
    reset: '<path d="M5 12a7 7 0 1 0 2-5M5 4v4h4" fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
    trail: '<rect x="3" y="3" width="18" height="18" rx="3" fill="#F3D7B0" stroke="' + INK + '" stroke-width="2"/><circle cx="9" cy="15" r="1.5" fill="' + OCHRE + '"/>',
    wall: '<rect x="3" y="3" width="18" height="18" rx="3" fill="' + OCHRE + '" stroke="' + INK + '" stroke-width="2"/><path d="M7 17q2-8 5-8t5 8" fill="' + FYN + '"/>',
    item: '<path d="M12 3c3 5 6 7 6 11a6 6 0 0 1-12 0c0-4 3-6 6-11z" fill="' + SKY + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>',
    start: '<circle cx="12" cy="12" r="8" fill="' + EMBER + '" stroke="' + INK + '" stroke-width="2"/><path d="M10 8l5 4-5 4z" fill="' + PAPER + '"/>',
    goal: '<path d="M6 21V4M6 4h11l-3 4 3 4H6" fill="' + SUN + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>',
    rival: '<circle cx="12" cy="13" r="7" fill="' + PRO + '" stroke="' + INK + '" stroke-width="2"/><circle cx="9.5" cy="12" r="1.5" fill="' + INK + '"/><circle cx="14.5" cy="12" r="1.5" fill="' + INK + '"/><path d="M8 6l2 3M16 6l-2 3" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>',
    ping: '<circle cx="12" cy="12" r="3" fill="' + EMBER + '" stroke="' + INK + '" stroke-width="1.8"/><path d="M6 6a8.5 8.5 0 0 0 0 12M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>',
    net: '<circle cx="12" cy="5" r="2.6" fill="' + SUN + '" stroke="' + INK + '" stroke-width="1.8"/><circle cx="5" cy="18" r="2.6" fill="' + SKY + '" stroke="' + INK + '" stroke-width="1.8"/><circle cx="19" cy="18" r="2.6" fill="' + FYN + '" stroke="' + INK + '" stroke-width="1.8"/><path d="M11 7.4L6 15.6M13 7.4l5 8.2M7.6 18h8.8" stroke="' + INK + '" stroke-width="1.8"/>',
    relay: '<path d="M8 21L11 6h2l3 15M9 15h6" fill="none" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="4" r="2" fill="' + EMBER + '"/><path d="M6.5 3.5a7 7 0 0 0 0 7M17.5 3.5a7 7 0 0 1 0 7" fill="none" stroke="' + EMBER + '" stroke-width="1.8" stroke-linecap="round"/>'
  };

  function icon(name, cls) {
    return '<svg class="' + (cls || 'rt-ico') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
  }

  root.ThinkaRouteArt = {
    CELL: CELL,
    karoo: karoo,
    board: board,
    drone: drone,
    windpump: windpump,
    sayBubble: sayBubble,
    themedMap: themedMap,
    hazardArt: hazardArt,
    relayStation: relayStation,
    packet: packet,
    netMap: netMap,
    netHops: netHops,
    icon: icon,
    aloe: aloe,
    koppie: koppie,
    bush: bush
  };
})(typeof window !== 'undefined' ? window : globalThis);
