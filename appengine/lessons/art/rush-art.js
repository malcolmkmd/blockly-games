/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Signal & Paper illustrations for Week 4, Market Lane · Evening Rush:
 * the dusk lane (banded sunset, koppies, lit stalls, paper lanterns,
 * street lamps, a taxi with its headlights on), cut-paper typists for the
 * net-speed hook, the four sound-pack stickers, sound icons and waveforms,
 * the accuracy-floor gauge, the opening screen, the Signal Console run of
 * cart v0.0 and the Market Dash cart. Scenery has no outline; anything
 * touchable or important does. No gradients: depth is flat paper layers.
 */
(function(root) {
  var INK = '#241C35';
  var PAPER = '#FBF6EC';
  var NIGHT0 = '#1B1530';
  var NIGHT1 = '#2A2147';
  var NIGHT2 = '#3A2F5E';
  var SUN = '#FFC233';
  var SUN_T = '#FFF3CC';
  var TIDE = '#14B8A6';
  var TIDE_T = '#D5F6F1';
  var PRO = '#FF6FA3';
  var PRO_T = '#FFE3EE';
  var EMBER = '#FF5A1F';
  var EMBER_T = '#FFE3D6';
  var SKY = '#3FA9F5';
  var OCHRE = '#C9772B';
  var OCHRE_T = '#F6E4D0';
  var FYN = '#1FA463';
  var JAC = '#8B6CF6';
  var JAC_T = '#ECE6FF';

  function n(v) {
    return Math.round(v * 10) / 10;
  }

  function esc(text) {
    return String(text == null ? '' : text).replace(/[&<>"]/g, function(ch) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[ch];
    });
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

  function KA() {
    return root.ThinkaKeylineArt;
  }

  // ---------------------------------------------------------------------
  // Lanterns.

  /** A round paper lantern. lit adds a soft halo (two flat circles). */
  function lantern(x, y, s, colour, opts) {
    var o = opts || {};
    var stroke = o.outline ? ' stroke="' + INK + '" stroke-width="' + n(2.5 / s) + '"' : '';
    var halo = o.lit === false ? '' :
        '<circle cx="0" cy="14" r="30" fill="' + SUN + '" opacity=".14"/><circle cx="0" cy="14" r="20" fill="' + SUN + '" opacity=".2"/>';
    return '<g transform="translate(' + n(x) + ' ' + n(y) + ') scale(' + s + ')">' + halo +
      '<path d="M0 -6 V0" stroke="' + INK + '" stroke-width="1.5" opacity=".6"/>' +
      '<rect x="-6" y="0" width="12" height="4" rx="1.5" fill="' + INK + '" opacity=".75"/>' +
      '<ellipse cx="0" cy="14" rx="13" ry="11" fill="' + colour + '"' + stroke + '/>' +
      '<path d="M-7 5 C-10 10 -10 18 -7 23 M7 5 C10 10 10 18 7 23 M0 3 V25" stroke="' + INK + '" stroke-width="1.1" opacity=".22" fill="none"/>' +
      '<ellipse cx="-4" cy="10" rx="3" ry="4" fill="' + PAPER + '" opacity=".45"/>' +
      '<rect x="-5" y="24" width="10" height="3.5" rx="1.5" fill="' + INK + '" opacity=".75"/>' +
      '<path d="M0 27.5 V33" stroke="' + EMBER + '" stroke-width="2" stroke-linecap="round"/></g>';
  }

  /** A sagging string of lanterns between two points. */
  function lanternString(x0, y0, x1, y1, sag, count, seed, scale) {
    var colours = [EMBER, SUN, PRO, TIDE, SUN, JAC];
    var mx = (x0 + x1) / 2;
    var my = Math.max(y0, y1) + sag;
    var out = '<path d="M' + x0 + ' ' + y0 + ' Q' + n(mx) + ' ' + n(my) + ' ' + x1 + ' ' + y1 + '" fill="none" stroke="' + INK +
      '" stroke-width="1.6" opacity=".45"/>';
    for (var i = 1; i < count; i++) {
      var t = i / count;
      var px = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * mx + t * t * x1;
      var py = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * my + t * t * y1;
      out += lantern(px, py + 4, scale || 0.8, colours[(i + seed) % colours.length], {});
    }
    return out;
  }

  // ---------------------------------------------------------------------
  // The dusk lane, full-bleed behind the lesson.

  function stallRow(top, h, dark) {
    var out = '';
    var stalls = [[0, 232, PRO], [232, 214, TIDE], [446, 236, EMBER], [682, 214, SUN], [896, 236, TIDE], [1132, 234, PRO]];
    stalls.forEach(function(st, i) {
      var x = st[0];
      var sw = st[1];
      var t = top + (i % 2) * 10;
      var back = dark ? (i % 2 ? '#4A3B6E' : '#433566') : (i % 2 ? '#F2D9C2' : '#EED0B6');
      out += '<rect x="' + (x + 8) + '" y="' + (t + 40) + '" width="' + (sw - 16) + '" height="' + (h - t) + '" fill="' + back + '"/>' +
        // The lit window of the stall.
        '<rect x="' + (x + 24) + '" y="' + (t + 62) + '" width="' + (sw - 48) + '" height="78" fill="' + SUN_T + '" opacity="' + (dark ? '.85' : '.95') + '"/>' +
        '<rect x="' + (x + 24) + '" y="' + (t + 62) + '" width="' + (sw - 48) + '" height="78" fill="' + SUN + '" opacity=".25"/>';
      scatter(7, 11 + i * 5, sw - 60, 30).forEach(function(p, k) {
        out += '<circle cx="' + n(x + 34 + p[0]) + '" cy="' + n(t + 124 - p[1] * 0.4) + '" r="' + n(8 + p[2] * 5) + '" fill="' +
          [EMBER, SUN, FYN, PRO][k % 4] + '" opacity=".7"/>';
      });
      // A shopkeeper silhouette in some windows.
      if (i % 2 === 0) {
        out += '<circle cx="' + (x + sw / 2) + '" cy="' + (t + 96) + '" r="12" fill="' + NIGHT2 + '" opacity=".55"/>' +
          '<path d="M' + (x + sw / 2 - 20) + ' ' + (t + 140) + ' C' + (x + sw / 2 - 18) + ' ' + (t + 112) + ' ' + (x + sw / 2 + 18) + ' ' + (t + 112) +
          ' ' + (x + sw / 2 + 20) + ' ' + (t + 140) + 'Z" fill="' + NIGHT2 + '" opacity=".55"/>';
      }
      out += '<g opacity="' + (dark ? '.8' : '1') + '">' + (KA() ? KA().awning(x + 4, t, sw - 8, 34, st[2], dark ? '#5A4A82' : PAPER, false) : '') + '</g>' +
        '<rect x="' + (x + 8) + '" y="' + (t + 34) + '" width="6" height="' + (h - t) + '" fill="' + OCHRE + '" opacity=".5"/>' +
        '<rect x="' + (x + sw - 14) + '" y="' + (t + 34) + '" width="6" height="' + (h - t) + '" fill="' + OCHRE + '" opacity=".5"/>';
    });
    return out;
  }

  /**
   * Market Lane at dusk. mode 'dusk' (Arcade Crew, sunset bands) or
   * 'night' (Studio Crew, deeper sky and stars).
   */
  function lane(mode) {
    var w = 1366;
    var h = 720;
    var night = mode === 'night';
    var svg = '<svg class="rs-lane" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="xMidYMax slice" aria-hidden="true">';
    // Sky in flat bands, deep to warm.
    var bands = night ? [[0, NIGHT0], [70, NIGHT1], [150, NIGHT2], [210, '#56407E'], [250, '#7A4E8A']] :
        [[0, NIGHT2], [60, '#5B4486'], [118, '#8A5A9C'], [172, '#C9709A'], [214, '#F08E86'], [246, '#FFB38A']];
    bands.forEach(function(b) {
      svg += '<rect y="' + b[0] + '" width="' + w + '" height="' + (h - b[0]) + '" fill="' + b[1] + '"/>';
    });
    scatter(night ? 60 : 26, 41, w, night ? 200 : 110).forEach(function(p) {
      svg += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + n(0.8 + p[2] * 1.2) + '" fill="' + PAPER + '" opacity="' + n(0.25 + p[2] * 0.5) + '"/>';
    });
    // The setting sun (or the moon at night).
    if (night) {
      svg += '<circle cx="1160" cy="96" r="58" fill="' + SUN_T + '" opacity=".1"/><circle cx="1160" cy="96" r="34" fill="' + SUN_T + '" opacity=".92"/>' +
        '<circle cx="1174" cy="88" r="30" fill="' + NIGHT1 + '"/>';
    } else {
      svg += '<circle cx="1110" cy="268" r="120" fill="' + EMBER + '" opacity=".18"/>' +
        '<circle cx="1110" cy="268" r="74" fill="' + EMBER + '" opacity=".85"/>' +
        '<rect x="1020" y="250" width="180" height="5" fill="#FFB38A"/><rect x="1020" y="262" width="180" height="4" fill="#FFB38A"/>';
    }
    // Koppies and the city line, flat silhouettes.
    svg += '<path d="M0 296 L80 266 L150 232 L230 228 L300 264 L420 276 L520 242 L600 210 L700 206 L770 248 L900 266 ' +
      'L1010 236 L1080 202 L1180 198 L1250 236 L1366 252 V360 H0 Z" fill="' + (night ? '#2E2450' : '#6B4A7E') + '"/>';
    [[60, 232, 46, 70], [120, 206, 38, 96], [176, 246, 50, 56], [960, 222, 40, 80], [1010, 196, 34, 106], [1060, 240, 56, 62]].forEach(function(b, i) {
      svg += '<rect x="' + b[0] + '" y="' + b[1] + '" width="' + b[2] + '" height="' + b[3] + '" fill="' + (night ? '#241C3F' : '#5A3E70') + '"/>';
      for (var k = 0; k < 3; k++) {
        svg += '<rect x="' + (b[0] + 8 + (k % 2) * 16) + '" y="' + (b[1] + 12 + k * 18) + '" width="8" height="8" fill="' + SUN + '" opacity="' + ((i + k) % 3 ? '.7' : '.25') + '"/>';
      }
    });
    // The stall row, lit from inside.
    svg += stallRow(296, 430, night);
    // Lantern strings across the lane.
    svg += lanternString(0, 292, 690, 300, 54, 9, 0, 0.82) + lanternString(676, 296, 1366, 288, 52, 9, 3, 0.82);
    // Street lamps, on.
    [330, 1010].forEach(function(x) {
      svg += '<circle cx="' + (x + 3) + '" cy="256" r="46" fill="' + SUN + '" opacity=".14"/>' +
        '<circle cx="' + (x + 3) + '" cy="256" r="24" fill="' + SUN + '" opacity=".28"/>' +
        '<rect x="' + x + '" y="250" width="6" height="200" fill="' + NIGHT1 + '" opacity=".7"/>' +
        '<path d="M' + (x - 12) + ' 250 h30 l-6 -16 h-18z" fill="' + NIGHT1 + '" opacity=".8"/>' +
        '<circle cx="' + (x + 3) + '" cy="256" r="7" fill="' + SUN_T + '"/>';
    });
    // Pavement in the lamp glow, the kerb, the road and the taxi.
    svg += '<rect y="430" width="' + w + '" height="290" fill="' + (night ? '#4A3B5E' : '#D9B79C') + '"/>' +
      '<rect y="430" width="' + w + '" height="10" fill="' + (night ? '#5A4A70' : '#E6C6A8') + '"/>';
    [[330, 470], [1010, 470]].forEach(function(p) {
      svg += '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="160" ry="34" fill="' + SUN + '" opacity=".16"/>';
    });
    for (var x = 0; x < w; x += 48) {
      svg += '<path d="M' + x + ' 470 h40 M' + (x + 22) + ' 510 h40 M' + x + ' 552 h40" stroke="' + (night ? '#5A4A70' : '#E6C6A8') + '" stroke-width="3"/>';
    }
    svg += '<rect y="600" width="' + w + '" height="120" fill="' + (night ? '#3A2F4E' : '#C9A38A') + '"/>' +
      '<path d="M0 660 H' + w + '" stroke="' + PAPER + '" stroke-width="6" stroke-dasharray="40 30" opacity=".6"/>' +
      '<path d="M948 640 L1020 616 L1020 664 Z" fill="' + SUN + '" opacity=".25"/>' +
      '<g transform="translate(1020 590) scale(0.9)">' +
        '<path d="M0 40 V14 C0 6 6 0 14 0 H120 C134 0 144 10 150 24 L156 40 Z" fill="' + PAPER + '"/>' +
        '<rect x="0" y="30" width="158" height="22" rx="6" fill="' + PAPER + '"/>' +
        '<rect x="0" y="34" width="158" height="6" fill="' + TIDE + '"/>' +
        '<path d="M12 6 h28 v20 h-28z M48 6 h28 v20 h-28z M84 6 h28 v20 h-28z" fill="' + SUN + '" opacity=".6"/>' +
        '<circle cx="4" cy="44" r="5" fill="' + SUN_T + '"/>' +
        '<circle cx="34" cy="52" r="11" fill="' + INK + '" opacity=".85"/><circle cx="124" cy="52" r="11" fill="' + INK + '" opacity=".85"/>' +
        '<circle cx="34" cy="52" r="4" fill="' + SUN_T + '"/><circle cx="124" cy="52" r="4" fill="' + SUN_T + '"/></g>';
    return svg + '</svg>';
  }

  /** The awning strip with lanterns hanging under it, for card tops. */
  function awningLanterns(w) {
    var width = w || 600;
    var out = '<svg viewBox="0 0 ' + width + ' 70" preserveAspectRatio="none" aria-hidden="true">' +
      (KA() ? KA().awning(0, 0, width, 26, EMBER, PAPER, true) : '');
    var count = Math.max(4, Math.round(width / 90));
    for (var i = 0; i < count; i++) {
      var x = (i + 0.5) * width / count;
      out += lantern(x, 30, 0.72, [SUN, PRO, TIDE, SUN, EMBER][i % 5], {outline: true, lit: true});
    }
    return out + '</svg>';
  }

  // ---------------------------------------------------------------------
  // The net-speed hook: two typists at laptops.

  function typist(look, opts) {
    var o = opts || {};
    var person = KA() ? KA().customer(look, o.happy ? 'happy' : 'wait') : '';
    person = person.replace('<svg class="kl-cust-art"', '<svg x="40" y="2" width="120" height="170"');
    var marks = '';
    for (var i = 0; i < (o.mistakes || 0); i++) {
      var mx = 26 + (i % 5) * 34;
      var my = 18 + Math.floor(i / 5) * 22;
      marks += '<g transform="translate(' + mx + ' ' + my + ') rotate(' + ((i * 37) % 30 - 15) + ')"><path d="M-5 -5 L5 5 M5 -5 L-5 5" stroke="' + JAC +
        '" stroke-width="3.2" stroke-linecap="round"/></g>';
    }
    var speed = '';
    var lines = Math.round((o.wpm || 0) / 10);
    for (var k = 0; k < lines; k++) {
      speed += '<path d="M' + (8 + k * 4) + ' ' + (110 + k * 9) + ' h' + (24 - k * 3) + '" stroke="' + EMBER + '" stroke-width="3" stroke-linecap="round" opacity=".75"/>';
    }
    return '<svg class="rs-typist-art" viewBox="0 0 200 190" aria-hidden="true">' +
      '<ellipse cx="100" cy="182" rx="80" ry="6" fill="' + INK + '" opacity=".14"/>' +
      person + speed +
      // The laptop in front.
      '<path d="M48 120 H152 L160 170 H40 Z" fill="' + NIGHT1 + '" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"/>' +
      '<rect x="56" y="126" width="88" height="36" rx="3" fill="' + SKY + '" opacity=".35"/>' +
      '<circle cx="100" cy="144" r="6" fill="' + PAPER + '" opacity=".7"/>' +
      '<rect x="30" y="168" width="140" height="10" rx="3" fill="#E6DBC6" stroke="' + INK + '" stroke-width="3"/>' +
      marks + '</svg>';
  }

  // ---------------------------------------------------------------------
  // Sound packs: four stickers.

  var PACK_ART = {
    synth: function() {
      var keys = '';
      for (var i = 0; i < 9; i++) {
        keys += '<rect x="' + (14 + i * 10) + '" y="56" width="10" height="24" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="1.6"/>';
      }
      [0, 1, 3, 4, 5, 7].forEach(function(i) {
        keys += '<rect x="' + (21 + i * 10) + '" y="56" width="6" height="14" fill="' + INK + '"/>';
      });
      return '<rect x="6" y="28" width="108" height="56" rx="8" fill="' + SKY + '" stroke="' + INK + '" stroke-width="3"/>' +
        '<rect x="14" y="36" width="40" height="14" rx="3" fill="' + NIGHT1 + '" stroke="' + INK + '" stroke-width="2"/>' +
        '<path d="M17 43 h6 v-4 h6 v8 h6 v-4 h6 v4 h6" fill="none" stroke="' + TIDE + '" stroke-width="2"/>' +
        [64, 80, 96].map(function(x, i) {
          return '<circle cx="' + x + '" cy="43" r="6" fill="' + [SUN, PRO, PAPER][i] + '" stroke="' + INK + '" stroke-width="2"/>' +
            '<path d="M' + x + ' 43 l' + [3, -3, 0][i] + ' -4" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>';
        }).join('') + keys +
        '<path d="M94 18 l6 -8 M104 22 l9 -5 M100 26 h10" stroke="' + EMBER + '" stroke-width="2.6" stroke-linecap="round"/>';
    },
    marimba: function() {
      var bars = '';
      var cols = [OCHRE, '#E9A15B', OCHRE, '#E9A15B', OCHRE, '#E9A15B'];
      for (var i = 0; i < 6; i++) {
        var hgt = 50 - i * 5;
        bars += '<rect x="' + (14 + i * 16) + '" y="' + (40 + i * 2.5) + '" width="13" height="' + hgt + '" rx="3" fill="' + cols[i] +
          '" stroke="' + INK + '" stroke-width="2.2"/><circle cx="' + (20.5 + i * 16) + '" cy="' + (46 + i * 2.5) + '" r="1.6" fill="' + INK + '"/>';
      }
      return '<path d="M8 50 L112 60 M8 82 L112 82" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/>' + bars +
        '<path d="M70 12 L54 36" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/><circle cx="53" cy="38" r="6" fill="' + PRO + '" stroke="' + INK + '" stroke-width="2.4"/>' +
        '<path d="M100 10 L86 34" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/><circle cx="85" cy="36" r="6" fill="' + SUN + '" stroke="' + INK + '" stroke-width="2.4"/>';
    },
    arcade: function() {
      return '<path d="M30 88 V22 C30 14 36 8 44 8 H76 C84 8 90 14 90 22 V88 Z" fill="' + EMBER + '" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"/>' +
        '<rect x="38" y="20" width="44" height="32" rx="4" fill="' + NIGHT1 + '" stroke="' + INK + '" stroke-width="2.4"/>' +
        '<path d="M46 40 l8 -12 l4 8 l8 -12" fill="none" stroke="' + SUN + '" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>' +
        '<rect x="34" y="58" width="52" height="14" rx="3" fill="' + EMBER_T + '" stroke="' + INK + '" stroke-width="2.2"/>' +
        '<path d="M48 65 V58" stroke="' + INK + '" stroke-width="2.6" stroke-linecap="round"/><circle cx="48" cy="57" r="3.6" fill="' + PRO + '" stroke="' + INK + '" stroke-width="1.8"/>' +
        '<circle cx="66" cy="65" r="3.4" fill="' + SUN + '" stroke="' + INK + '" stroke-width="1.8"/><circle cx="76" cy="65" r="3.4" fill="' + TIDE + '" stroke="' + INK + '" stroke-width="1.8"/>' +
        '<path d="M98 18 L110 30 L102 32 L114 48" fill="none" stroke="' + SUN + '" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"/>' +
        '<path d="M98 18 L110 30 L102 32 L114 48" fill="none" stroke="' + INK + '" stroke-width="1.2" stroke-linejoin="round" opacity=".6"/>';
    },
    chimes: function() {
      var tubes = '';
      [[26, 46, JAC_T], [42, 56, '#D8CCFF'], [58, 40, JAC_T], [74, 52, '#D8CCFF'], [90, 44, JAC_T]].forEach(function(t, i) {
        tubes += '<path d="M' + t[0] + ' 16 V24" stroke="' + INK + '" stroke-width="1.6"/>' +
          '<rect x="' + (t[0] - 5) + '" y="24" width="10" height="' + t[1] + '" rx="4" fill="' + t[2] + '" stroke="' + INK + '" stroke-width="2.2"/>' +
          '<rect x="' + (t[0] - 2.5) + '" y="28" width="2.5" height="' + (t[1] - 10) + '" rx="1" fill="' + PAPER + '" opacity=".8"/>';
        void i;
      });
      return '<rect x="14" y="10" width="92" height="8" rx="4" fill="' + OCHRE + '" stroke="' + INK + '" stroke-width="2.4"/>' + tubes +
        '<path d="M60 18 V74" stroke="' + INK + '" stroke-width="1.4"/><path d="M52 74 h16 l-8 14 z" fill="' + SUN + '" stroke="' + INK + '" stroke-width="2.2" stroke-linejoin="round"/>' +
        '<path d="M100 66 q8 -6 4 -14 M108 72 q10 -10 4 -22" fill="none" stroke="' + JAC + '" stroke-width="2.4" stroke-linecap="round"/>';
    }
  };

  function packArt(id, tint) {
    var draw = PACK_ART[id] || PACK_ART.synth;
    return '<svg class="rs-pack-art" viewBox="0 0 120 96" aria-hidden="true">' +
      '<ellipse cx="60" cy="90" rx="46" ry="5" fill="' + INK + '" opacity=".12"/>' +
      (tint ? '<circle cx="60" cy="50" r="44" fill="' + tint + '"/>' : '') + draw() + '</svg>';
  }

  var SOUND_ICON = {
    jump: '<path d="M7 19 h10" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/><path d="M12 15 V5 M8 9 l4 -4 l4 4" fill="none" stroke="' + EMBER +
      '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    coin: '<circle cx="12" cy="12" r="8" fill="' + SUN + '" stroke="' + INK + '" stroke-width="2.2"/><path d="M12 8 V16" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/>',
    hit: '<path d="M12 3 L14.5 9 L21 8 L16 12.5 L20 18 L13.5 16 L11 21 L9.5 15 L3 15.5 L8 11 L4 6 L10 8 Z" fill="' + PRO + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>',
    win: '<path d="M7 4 H17 V9 C17 12 15 14 12 14 C9 14 7 12 7 9 Z" fill="' + SUN + '" stroke="' + INK + '" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<path d="M12 14 V18 M8 20 H16" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/><path d="M7 6 H4 C4 9 5 10 7 10 M17 6 H20 C20 9 19 10 17 10" fill="none" stroke="' + INK + '" stroke-width="1.8"/>'
  };

  function soundIcon(name) {
    return '<svg class="rs-snd-ico" viewBox="0 0 24 24" aria-hidden="true">' + (SOUND_ICON[name] || SOUND_ICON.coin) + '</svg>';
  }

  /** A mini waveform drawn from a sound recipe: steps, sweeps and ring. */
  function waveform(sound, colour) {
    var w = 120;
    var h = 30;
    var total = sound.notes.reduce(function(t, x) { return t + x[1]; }, 0) + (sound.decay || 0);
    var minF = 60;
    var maxF = 2400;
    function yOf(f) {
      var t = Math.log(Math.max(minF, Math.min(maxF, f)) / minF) / Math.log(maxF / minF);
      return n(h - 4 - t * (h - 8));
    }
    var d = '';
    var x = 2;
    if (sound.sweep) {
      d = 'M2 ' + yOf(sound.sweep[0]) + ' L' + n(2 + (w - 4) * (total - (sound.decay || 0)) / total) + ' ' + yOf(sound.sweep[1]);
    } else {
      sound.notes.forEach(function(note, i) {
        var nx = x + (w - 4) * note[1] / total;
        d += (i ? ' L' : 'M') + n(x) + ' ' + yOf(note[0]) + ' L' + n(nx) + ' ' + yOf(note[0]);
        x = nx;
      });
    }
    var shape = sound.wave === 'square' ? '0 6' : (sound.wave === 'sawtooth' ? '4 3' : '');
    return '<svg class="rs-wave-art" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true">' +
      '<path d="M2 ' + (h - 3) + ' H' + (w - 2) + '" stroke="' + INK + '" stroke-width="1" opacity=".15"/>' +
      '<path d="' + d + '" fill="none" stroke="' + (colour || EMBER) + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"' +
        (shape ? ' stroke-dasharray="' + shape + '"' : '') + '/>' +
      (sound.partials ? '<path d="' + d + '" transform="translate(0 -5)" fill="none" stroke="' + (colour || EMBER) + '" stroke-width="1.4" opacity=".4"/>' : '') +
      (sound.noise ? '<path d="M70 8 l4 6 l4 -8 l4 10 l4 -6" fill="none" stroke="' + INK + '" stroke-width="1.6" opacity=".5"/>' : '') +
      '</svg>';
  }

  // ---------------------------------------------------------------------
  // Gauges, ghosts, the Market Dash cart.

  /** Accuracy bar with the grade's floor marked as a dashed line. */
  function floorGauge(pct, floor) {
    var p = Math.max(0, Math.min(100, Number(pct) || 0));
    var w = 220;
    var lo = 60;
    var x = function(v) { return n(8 + (w - 16) * Math.max(0, v - lo) / (100 - lo)); };
    var fill = p >= floor ? FYN : JAC;
    return '<svg class="rs-gauge-art" viewBox="0 0 ' + w + ' 40" aria-hidden="true">' +
      '<rect x="6" y="10" width="' + (w - 12) + '" height="16" rx="8" fill="#F2EADB" stroke="' + INK + '" stroke-width="2.2"/>' +
      '<rect x="8" y="12" width="' + Math.max(0, x(p) - 8) + '" height="12" rx="6" fill="' + fill + '"/>' +
      '<path d="M' + x(floor) + ' 4 V32" stroke="' + INK + '" stroke-width="2.4" stroke-dasharray="3 2"/>' +
      '<text x="' + x(floor) + '" y="39" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="9" fill="' + INK + '">floor ' + floor + '%</text>' +
      '</svg>';
  }

  /** The ghost of your baseline: a pale lantern that rides the line. */
  function ghost() {
    return '<svg class="rs-ghost-art" viewBox="-20 -10 40 50" aria-hidden="true">' +
      lantern(0, 0, 1, JAC_T, {outline: true, lit: false}) + '</svg>';
  }

  function dashCart() {
    return '<svg class="rs-dash-art" viewBox="0 0 48 32" aria-hidden="true">' +
      '<path d="M4 8 H38 L34 22 H10 Z" fill="' + SUN + '" stroke="' + INK + '" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<path d="M38 8 L42 3" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/>' +
      '<circle cx="12" cy="13" r="3" fill="' + EMBER + '" stroke="' + INK + '" stroke-width="1.6"/><circle cx="20" cy="14" r="3" fill="' + FYN + '" stroke="' + INK + '" stroke-width="1.6"/>' +
      '<circle cx="28" cy="13" r="3" fill="' + PRO + '" stroke="' + INK + '" stroke-width="1.6"/>' +
      '<circle cx="13" cy="27" r="3.6" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2"/><circle cx="31" cy="27" r="3.6" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2"/>' +
      '<path d="M44 12 h3 M43 17 h4" stroke="' + EMBER + '" stroke-width="2" stroke-linecap="round"/></svg>';
  }

  /** A spreadsheet sticker for the CAT chip and the ledger window icon. */
  function sheetIcon() {
    return '<svg class="rs-sheet-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3" fill="' + FYN +
      '" stroke="' + INK + '" stroke-width="2"/><path d="M3 9 H21 M3 15 H21 M9 3 V21" stroke="' + PAPER + '" stroke-width="1.8"/></svg>';
  }

  // ---------------------------------------------------------------------
  // The opening screen and the Signal Console run of cart v0.0.

  function heroLayer(sprites, colours) {
    var P = root.ThinkaPrecisionArt;
    return (sprites || []).map(function(s) {
      return '<span class="rs-op-sprite rs-op-sprite--' + s.slot + '">' + (P ? P.sprite(s.grid, s.w, s.h, colours, 'rs-op-px') : '') + '</span>';
    }).join('');
  }

  /**
   * The cart's opening screen in its own palette: theme backdrop, title in
   * the chosen colour, the typed story card and the "press a key" line.
   */
  function opening(themeId, colours, opts, sprites) {
    var P = root.ThinkaPrecisionArt;
    var c = colours || ['#2A2147', '#F6E4D0', '#C9772B', '#FFC233'];
    var o = opts || {};
    var bg = P ? P.themeScene(themeId, c, 'rs-op-bg') : '';
    var titleCol = c[o.titleColour == null ? 3 : o.titleColour] || c[3];
    var story = esc(o.story || '');
    return '<div class="rs-op' + (o.layout === 'banner' ? ' is-banner' : '') + (o.bg === 1 ? ' is-dim' : '') + '" style="--op-ground:' + c[0] + ';--op-light:' + c[1] +
        ';--op-title:' + titleCol + '">' +
      '<div class="rs-op-art">' + bg + '</div>' +
      '<div class="rs-op-veil"></div>' +
      '<div class="rs-op-text"><b class="rs-op-title">' + esc(o.title || 'Your game') + '</b>' +
        (o.tagline ? '<span class="rs-op-tag">' + esc(o.tagline) + '</span>' : '') +
        '<p class="rs-op-story" id="' + (o.storyId || 'rsOpStory') + '">' + (story || '<i>Your story card goes here.</i>') + '</p>' +
        (o.help ? '<span class="rs-op-help">' + esc(o.help) + '</span>' : '') +
      '</div>' +
      '<div class="rs-op-cast">' + heroLayer(sprites, c) + '</div>' +
      '<span class="rs-op-press">' + esc(o.prompt || 'Press Space') + '</span></div>';
  }

  /** 240×136 console frame: cls(0), print the title, spr the hero. */
  function consoleRun(frame, colours, hero, progress) {
    var c = colours || ['#2A2147', '#F6E4D0', '#C9772B', '#FFC233'];
    var f = frame || {};
    var p = progress == null ? 1 : progress;
    var out = '<svg class="rs-con-art" viewBox="0 0 240 136" shape-rendering="crispEdges" aria-hidden="true">' +
      '<rect width="240" height="136" fill="' + (p > 0 ? c[0] : '#0E0B18') + '"/>';
    if (p > 0) {
      // Scan lines.
      for (var y = 0; y < 136; y += 4) {
        out += '<rect y="' + y + '" width="240" height="1" fill="' + PAPER + '" opacity=".04"/>';
      }
    }
    if (p >= 0.5) {
      out += '<text x="8" y="17" font-family="JetBrains Mono, monospace" font-weight="700" font-size="11" fill="' + (c[f.titleColour || 3] || c[3]) + '">' +
        esc(f.title || '') + '</text>';
    }
    if (p >= 0.75 && hero && hero.grid) {
      out += '<g transform="translate(' + (f.hero ? f.hero.x : 60) + ' ' + (f.hero ? f.hero.y : 64) + ')">';
      for (var i = 0; i < hero.w * hero.h; i++) {
        if (hero.grid[i]) {
          out += '<rect x="' + (i % hero.w) + '" y="' + Math.floor(i / hero.w) + '" width="1.02" height="1.02" fill="' + (c[hero.grid[i] - 1] || INK) + '"/>';
        }
      }
      out += '</g>';
    }
    if (p >= 1 && f.state === 'title') {
      out += '<text x="120" y="122" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="8" fill="' + c[1] + '">press ' +
        'Z to play</text>';
    }
    return out + '</svg>';
  }

  root.ThinkaRushArt = {
    lane: lane,
    lantern: lantern,
    lanternString: lanternString,
    awningLanterns: awningLanterns,
    typist: typist,
    packArt: packArt,
    soundIcon: soundIcon,
    waveform: waveform,
    floorGauge: floorGauge,
    ghost: ghost,
    dashCart: dashCart,
    sheetIcon: sheetIcon,
    opening: opening,
    consoleRun: consoleRun
  };
})(typeof window !== 'undefined' ? window : globalThis);
