/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Signal & Paper illustrations for Week 7, Tidepool Coast · module tides:
 * the coast backdrop (an afternoon of layered waves, a striped lighthouse
 * on its headland, rocks, kelp and sea stars for the Arcade Crew; a dusk
 * coast whose lighthouse beam sweeps the sea for the Studio Crew), tide
 * boards (wet sand channels between rocks, kelp and anemones, crab
 * burrows, sea stars, the rock pool goal and the two-frame tide bot), the
 * lighthouse explore scene (beam, foghorn rings, crabs on a timer), and
 * the icons for Studio Blocks, the console and the Survey Loop.
 * Scenery has no outline; anything touchable or important does. No
 * gradients: depth is flat paper layers.
 */
(function(root) {
  var INK = '#241C35';
  var INK2 = '#5B5170';
  var INK3 = '#8E86A0';
  var PAPER = '#FBF6EC';
  var PAPER2 = '#F2EADB';
  var PAPER3 = '#E6DBC6';
  var NIGHT0 = '#1B1530';
  var NIGHT1 = '#2A2147';
  var NIGHT2 = '#3A2F5E';
  var SUN = '#FFC233';
  var SUN_T = '#FFF3CC';
  var EMBER = '#FF5A1F';
  var EMBER_D = '#D9400B';
  var SKY = '#3FA9F5';
  var SKY_T = '#DDF0FE';
  var SKY_D = '#1E7FCB';
  var OCHRE = '#C9772B';
  var OCHRE_T = '#F6E4D0';
  var FYN = '#1FA463';
  var FYN_D = '#178A52';
  var JAC = '#8B6CF6';
  var JAC_T = '#ECE6FF';
  var JAC_D = '#6E4FE0';
  var PRO = '#FF6FA3';
  var PRO_T = '#FFE3EE';
  var TIDE = '#14B8A6';
  var TIDE_T = '#D5F6F1';
  var TIDE_D = '#0E8A7D';
  var SAND = '#F3E3C4';
  var SAND2 = '#EBD5AE';
  var ROCK = '#8C7FA6';
  var ROCK_D = '#6B5F86';
  var ROCK_L = '#B3A8C9';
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
  // Shore life.

  /** A five-armed sea star. opts: {colour, outline, got}. */
  function seaStar(x, y, s, o) {
    var opt = o || {};
    var c = opt.colour || EMBER;
    var pts = [];
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5;
      var r = i % 2 ? 4.4 : 11;
      pts.push(n(Math.cos(a) * r) + ' ' + n(Math.sin(a) * r));
    }
    var line = opt.outline === false ? '' : ' stroke="' + INK + '" stroke-width="' + n(1.7 / s) + '" stroke-linejoin="round"';
    return '<g transform="translate(' + n(x) + ' ' + n(y) + ') scale(' + s + ')">' +
      '<path d="M' + pts.join(' L') + 'Z" fill="' + c + '"' + line + '/>' +
      '<circle r="2.2" fill="' + (opt.dot || SUN) + '"/>' +
      '<circle cx="0" cy="-6" r="1" fill="' + PAPER + '" opacity=".8"/><circle cx="5.6" cy="-1.8" r="1" fill="' + PAPER + '" opacity=".8"/>' +
      '<circle cx="-5.6" cy="-1.8" r="1" fill="' + PAPER + '" opacity=".8"/></g>';
  }

  /** A kelp frond: a wavy ribbon with bladders. */
  function kelp(x, y, s, tone) {
    var c = tone || FYN_D;
    return '<g transform="translate(' + n(x) + ' ' + n(y) + ') scale(' + s + ')">' +
      '<path d="M0 0 C-6 -10 6 -18 0 -28 C-5 -36 4 -42 1 -50" stroke="' + c + '" stroke-width="4.5" fill="none" stroke-linecap="round"/>' +
      '<path d="M2 -6 C10 -12 4 -22 10 -30" stroke="' + FYN + '" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      '<circle cx="-2" cy="-20" r="2.6" fill="' + OCHRE + '"/><circle cx="7" cy="-24" r="2.2" fill="' + OCHRE + '"/></g>';
  }

  /** A sea anemone: a ring of tentacles on a stubby foot. */
  function anemone(x, y, s, tone) {
    var c = tone || PRO;
    var out = '<g transform="translate(' + n(x) + ' ' + n(y) + ') scale(' + s + ')">' +
      '<path d="M-7 0 Q-8 -8 0 -9 Q8 -8 7 0Z" fill="' + TIDE_D + '"/>';
    for (var i = 0; i < 7; i++) {
      var a = Math.PI + (i + 0.5) * Math.PI / 7;
      out += '<path d="M0 -8 Q' + n(Math.cos(a) * 7) + ' ' + n(-8 + Math.sin(a) * 4) + ' ' + n(Math.cos(a) * 11) + ' ' + n(-8 + Math.sin(a) * 9) + '" stroke="' + c +
        '" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
    }
    return out + '</g>';
  }

  /** A rounded boulder with a highlight and barnacles. */
  function boulder(x, y, w, h, tone, salt) {
    var r = hash(Math.round(x), Math.round(y), salt || 1);
    var c = tone || ROCK;
    return '<g><path d="M' + n(x - w / 2) + ' ' + n(y) + ' Q' + n(x - w / 2) + ' ' + n(y - h) + ' ' + n(x) + ' ' + n(y - h) + ' Q' + n(x + w / 2) + ' ' + n(y - h) +
      ' ' + n(x + w / 2) + ' ' + n(y) + 'Z" fill="' + c + '"/>' +
      '<path d="M' + n(x - w / 4) + ' ' + n(y - h * 0.72) + ' q' + n(w / 6) + ' ' + n(-h * 0.16) + ' ' + n(w / 3) + ' ' + n(-h * 0.04) + '" stroke="' + ROCK_L +
      '" stroke-width="2.2" fill="none" stroke-linecap="round"/>' +
      '<circle cx="' + n(x + w * (r - 0.5) * 0.5) + '" cy="' + n(y - h * 0.3) + '" r="1.7" fill="' + PAPER + '" opacity=".75"/>' +
      '<circle cx="' + n(x + w * (r - 0.3) * 0.4) + '" cy="' + n(y - h * 0.22) + '" r="1.2" fill="' + PAPER + '" opacity=".6"/></g>';
  }

  /** A sideways crab, front view: Protea shell, raised claws (never red). */
  function crab(x, y, s, o) {
    var opt = o || {};
    var c = opt.colour || PRO;
    var up = opt.frame ? -2 : 0;
    return '<g class="td-crab" transform="translate(' + n(x) + ' ' + n(y) + ') scale(' + s + ')">' +
      '<path d="M-11 4 l-5 4 M-10 7 l-4 5 M11 4 l5 4 M10 7 l4 5" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>' +
      '<ellipse cx="0" cy="3" rx="12" ry="8" fill="' + c + '" stroke="' + INK + '" stroke-width="2"/>' +
      '<path d="M-10 -1 Q-15 ' + (-8 + up) + ' -12 ' + (-12 + up) + ' M10 -1 Q15 ' + (-8 + up) + ' 12 ' + (-12 + up) + '" stroke="' + INK + '" stroke-width="2.2" fill="none" stroke-linecap="round"/>' +
      '<path d="M-15 ' + (-12 + up) + ' a4 4 0 1 1 6 1 l-3 -1z M15 ' + (-12 + up) + ' a4 4 0 1 0 -6 1 l3 -1z" fill="' + c + '" stroke="' + INK + '" stroke-width="1.6"/>' +
      '<path d="M-4 -4 v-4 M4 -4 v-4" stroke="' + INK + '" stroke-width="1.8"/><circle cx="-4" cy="-9" r="2.2" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="1.4"/>' +
      '<circle cx="4" cy="-9" r="2.2" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="1.4"/>' +
      '<path d="M-4 5 q4 3 8 0" stroke="' + INK + '" stroke-width="1.5" fill="none" stroke-linecap="round"/></g>';
  }

  /** A striped lighthouse. opts: {lit, beam: angle or null, night}. */
  function lighthouse(x, y, s, o) {
    var opt = o || {};
    var out = '<g transform="translate(' + n(x) + ' ' + n(y) + ') scale(' + s + ')">';
    if (opt.beam !== undefined && opt.beam !== null) {
      out += '<g class="td-beam"' + (opt.beamStyle ? ' style="' + opt.beamStyle + '"' : '') + '><path d="M0 -92 L420 -150 L420 -40Z" fill="' + SUN + '" opacity="' + (opt.night ? 0.34 : 0.28) + '"/>' +
        '<path d="M0 -92 L-420 -150 L-420 -40Z" fill="' + SUN + '" opacity="' + (opt.night ? 0.18 : 0.12) + '"/></g>';
    }
    out += '<path d="M-22 0 L-15 -78 H15 L22 0Z" fill="' + PAPER + '"/>' +
      '<path d="M-20.2 -20 L-18.4 -40 H18.4 L20.2 -20Z M-17 -58 L-15.6 -74 H15.6 L17 -58Z" fill="' + EMBER + '"/>' +
      '<path d="M-22 0 L-15 -78 H15 L22 0Z" fill="none" stroke="' + INK + '" stroke-width="2.6" stroke-linejoin="round"/>' +
      '<rect x="-6" y="-16" width="12" height="16" rx="5" fill="' + INK2 + '"/>' +
      '<rect x="-20" y="-84" width="40" height="7" rx="2" fill="' + INK + '"/>' +
      '<rect x="-12" y="-100" width="24" height="17" rx="3" fill="' + (opt.lit === false ? PAPER2 : SUN) + '" stroke="' + INK + '" stroke-width="2.4"/>' +
      '<path d="M-14 -100 Q0 -116 14 -100Z" fill="' + EMBER_D + '" stroke="' + INK + '" stroke-width="2.4" stroke-linejoin="round"/>' +
      '<circle cx="0" cy="-118" r="2.6" fill="' + INK + '"/>';
    return out + '</g>';
  }

  /** Layered waves: one band of scalloped paper. */
  function waveBand(y, amp, len, fill, offset, opacity) {
    var W = 1366 + len * 2;
    var d = 'M' + (-len + (offset || 0)) + ' ' + y;
    for (var x = -len; x < W; x += len) {
      d += ' q' + n(len / 4) + ' ' + (-amp) + ' ' + n(len / 2) + ' 0 t' + n(len / 2) + ' 0';
    }
    d += ' V800 H' + (-len) + 'Z';
    return '<path d="' + d + '" fill="' + fill + '"' + (opacity ? ' opacity="' + opacity + '"' : '') + '/>';
  }

  // ---------------------------------------------------------------------
  // Backdrops (full bleed behind the lesson chrome).

  function coast(mode) {
    var W = 1366;
    var H = 768;
    var svg = '<svg class="td-backdrop" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMax slice" aria-hidden="true">';
    if (mode === 'night') {
      svg += '<rect width="' + W + '" height="' + H + '" fill="' + NIGHT0 + '"/>';
      scatter(90, 31, W, 320).forEach(function(p) {
        svg += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (p[2] > 0.88 ? 2 : 1.2) + '" fill="' + PAPER + '" opacity="' + n(0.22 + p[2] * 0.6) + '"/>';
      });
      svg += '<circle cx="1160" cy="110" r="38" fill="' + SUN_T + '" opacity=".9"/><circle cx="1176" cy="100" r="34" fill="' + NIGHT0 + '"/>';
      svg += '<rect y="330" width="' + W + '" height="440" fill="' + NIGHT1 + '"/>';
      // Moon path on the water.
      [[1150, 360, 90], [1140, 392, 70], [1160, 426, 110], [1150, 470, 60]].forEach(function(p) {
        svg += '<rect x="' + (p[0] - p[2] / 2) + '" y="' + p[1] + '" width="' + p[2] + '" height="4" rx="2" fill="' + SUN_T + '" opacity=".35"/>';
      });
      svg += waveBand(420, 10, 160, NIGHT2, 0, 0.7) + waveBand(520, 12, 190, NIGHT2, 60);
      // The headland and the lighthouse, beam sweeping.
      svg += '<path d="M0 470 Q90 400 180 404 Q260 408 330 470 V768 H0Z" fill="' + NIGHT0 + '"/>' +
        lighthouse(170, 410, 1.1, {beam: 0, night: true});
      svg += '<g class="td-ring-wrap" transform="translate(170 300)"><circle r="16" fill="none" stroke="' + EMBER + '" stroke-width="2.5" opacity=".5" class="td-ring"/>' +
        '<circle r="34" fill="none" stroke="' + EMBER + '" stroke-width="2" opacity=".3" class="td-ring td-ring--2"/></g>';
      svg += waveBand(612, 14, 220, NIGHT0, 30);
      [[60, 700, 60, 44], [250, 740, 90, 58], [1080, 690, 80, 50], [1260, 730, 120, 70], [560, 760, 70, 40]].forEach(function(b, i) {
        svg += boulder(b[0], b[1], b[2], b[3], i % 2 ? NIGHT2 : '#4A3F70', i);
      });
      [[120, 724, 1.2], [1180, 716, 1.4], [400, 760, 1]].forEach(function(k) {
        svg += kelp(k[0], k[1], k[2], '#2E7D4F');
      });
      scatter(14, 77, W, 90).forEach(function(p) {
        svg += '<circle cx="' + p[0] + '" cy="' + n(640 + p[1]) + '" r="2" fill="' + TIDE + '" opacity="' + n(0.35 + p[2] * 0.5) + '"/>';
      });
      return svg + '</svg>';
    }
    // Afternoon: sky, a headland with the lighthouse, layered waves, a rocky shore.
    svg += '<rect width="' + W + '" height="' + H + '" fill="' + SKY_T + '"/>' +
      '<circle cx="1190" cy="104" r="84" fill="' + SUN + '" opacity=".22"/><circle cx="1190" cy="104" r="54" fill="' + SUN + '"/>';
    scatter(5, 41, W, 120).forEach(function(p, i) {
      svg += '<ellipse cx="' + p[0] + '" cy="' + n(48 + p[1] * 0.7) + '" rx="' + (64 + i * 12) + '" ry="12" fill="' + PAPER + '" opacity=".85"/>';
    });
    svg += '<rect y="318" width="' + W + '" height="460" fill="#7CC7E8"/>' +
      waveBand(352, 8, 140, '#62B5DC', 0) + waveBand(410, 10, 170, SKY, 50, 0.6) + waveBand(470, 12, 210, '#4FAED6', 20);
    svg += '<path d="M0 420 Q80 330 190 328 Q290 330 360 410 L380 470 H0Z" fill="#9C8FB8"/>' +
      '<path d="M0 446 Q100 380 200 384 Q300 390 360 450 V480 H0Z" fill="' + FYN + '" opacity=".55"/>' +
      lighthouse(190, 340, 1.05, {beam: 0}) +
      '<path d="M2 452 Q34 438 70 446" stroke="' + PAPER + '" stroke-width="5" stroke-linecap="round" fill="none" opacity=".7"/>';
    // A boat on the horizon.
    svg += '<g transform="translate(860 330)"><path d="M-30 0 H30 L22 10 H-22Z" fill="' + INK2 + '"/><path d="M0 0 V-34 L22 -4Z" fill="' + PAPER + '"/>' +
      '<path d="M-2 -2 V-28 L-18 -4Z" fill="' + SUN + '"/></g>';
    svg += waveBand(560, 12, 200, TIDE, 80, 0.55) +
      '<path d="M0 600 C220 580 520 610 820 596 C1060 584 1220 600 1366 590 V768 H0Z" fill="' + SAND + '"/>' +
      '<path d="M0 640 C260 620 560 646 860 632 C1080 622 1240 636 1366 628 V768 H0Z" fill="' + SAND2 + '"/>';
    [[70, 676, 90, 60], [190, 720, 70, 44], [1110, 664, 110, 64], [1270, 712, 130, 72], [620, 744, 80, 42], [880, 730, 60, 36]].forEach(function(b, i) {
      svg += boulder(b[0], b[1], b[2], b[3], i % 2 ? ROCK_D : ROCK, i + 3);
    });
    [[40, 690, 1.4], [150, 730, 1.1], [1180, 700, 1.5], [1340, 720, 1.2]].forEach(function(k) {
      svg += kelp(k[0], k[1], k[2]);
    });
    [[300, 708, 1.3, EMBER], [460, 740, 1, PRO], [980, 712, 1.2, SUN], [760, 752, 0.9, JAC]].forEach(function(p) {
      svg += seaStar(p[0], p[1], p[2], {colour: p[3], outline: false});
    });
    [[1010, 742, 1.2], [340, 750, 1]].forEach(function(p) {
      svg += anemone(p[0], p[1], p[2]);
    });
    svg += '<g transform="translate(1040 560)" class="td-gull"><path d="M-16 0 q8 -8 16 0 q8 -8 16 0" stroke="' + INK + '" stroke-width="2.6" fill="none" stroke-linecap="round"/></g>' +
      '<g transform="translate(560 220) scale(.8)" class="td-gull td-gull--2"><path d="M-16 0 q8 -8 16 0 q8 -8 16 0" stroke="' + INK2 + '" stroke-width="2.6" fill="none" stroke-linecap="round"/></g>';
    return svg + '</svg>';
  }

  // ---------------------------------------------------------------------
  // Tide board tiles. Cells are 40 units.

  function sandTile(x, y) {
    var X = x * CELL;
    var Y = y * CELL;
    var r = hash(x, y, 3);
    return '<rect x="' + X + '" y="' + Y + '" width="' + CELL + '" height="' + CELL + '" fill="' + ((x + y) % 2 ? SAND : '#F7EAD0') + '"/>' +
      '<path d="M' + (X + 6) + ' ' + (Y + 28) + ' q6 -3 12 0 t12 0" stroke="' + SAND2 + '" stroke-width="1.8" fill="none"/>' +
      '<circle cx="' + (X + 8 + Math.round(r * 24)) + '" cy="' + (Y + 12) + '" r="1.3" fill="' + OCHRE + '" opacity=".35"/>';
  }

  function rockTile(x, y) {
    var X = x * CELL;
    var Y = y * CELL;
    var r = hash(x, y, 4);
    var out = '<rect x="' + X + '" y="' + Y + '" width="' + CELL + '" height="' + CELL + '" fill="#9ED4E4"/>' +
      '<path d="M' + (X + 4) + ' ' + (Y + 10) + ' q4 -3 8 0" stroke="' + PAPER + '" stroke-width="1.4" fill="none" opacity=".7"/>';
    var k = Math.floor(r * 10);
    if (k <= 1) {
      out += boulder(X + 20, Y + 36, 34, 28, k === 1 ? ROCK_D : ROCK, x * 7 + y);
    } else if (k === 2) {
      out += boulder(X + 20, Y + 36, 32, 26, ROCK, x * 5 + y) + anemone(X + 30, Y + 22, 0.55, r > 0.25 ? PRO : JAC);
    } else if (k === 3) {
      out += boulder(X + 13, Y + 36, 22, 18, ROCK_D, x + y) + kelp(X + 28, Y + 38, 0.62);
    } else if (k === 4) {
      out += boulder(X + 22, Y + 37, 30, 22, ROCK, x * 3 + y) + seaStar(X + 22, Y + 24, 0.42, {colour: JAC_T, outline: false, dot: JAC});
    } else if (k === 5) {
      out += kelp(X + 14, Y + 39, 0.66) + kelp(X + 27, Y + 39, 0.56, FYN);
    } else if (k === 6) {
      out += '<ellipse cx="' + (X + 20) + '" cy="' + (Y + 30) + '" rx="11" ry="4" fill="' + ROCK_L + '" opacity=".7"/>' + anemone(X + 20, Y + 30, 0.6, TIDE);
    } else {
      out += '<path d="M' + (X + 14) + ' ' + (Y + 26) + ' q5 -3 10 0 t10 0" stroke="' + PAPER + '" stroke-width="1.4" fill="none" opacity=".55"/>';
    }
    return out;
  }

  /** A crab burrow (never walkable): a sand mound, the crab peeking out. */
  function burrowTile(x, y, frame) {
    var X = x * CELL;
    var Y = y * CELL;
    return '<rect x="' + X + '" y="' + Y + '" width="' + CELL + '" height="' + CELL + '" fill="#9ED4E4"/>' +
      '<ellipse cx="' + (X + 20) + '" cy="' + (Y + 30) + '" rx="17" ry="8" fill="' + SAND2 + '" stroke="' + INK + '" stroke-width="1.6"/>' +
      '<ellipse cx="' + (X + 20) + '" cy="' + (Y + 29) + '" rx="8" ry="3.5" fill="' + INK2 + '"/>' +
      crab(X + 20, Y + 22, 0.7, {frame: frame});
  }

  /** The goal: a round rock pool with ripples and a little flag. */
  function poolArt(x, y, lit) {
    var cx = x * CELL + 20;
    var cy = y * CELL + 22;
    return '<g class="td-pool' + (lit ? ' is-lit' : '') + '">' +
      '<ellipse cx="' + cx + '" cy="' + (cy + 2) + '" rx="18" ry="14" fill="' + ROCK + '"/>' +
      '<ellipse cx="' + cx + '" cy="' + cy + '" rx="14" ry="10.5" fill="' + (lit ? FYN : TIDE) + '" stroke="' + INK + '" stroke-width="2"/>' +
      '<path d="M' + (cx - 8) + ' ' + cy + ' q4 -3 8 0 t8 0" stroke="' + TIDE_T + '" stroke-width="1.8" fill="none"/>' +
      '<path d="M' + (cx + 9) + ' ' + (cy - 6) + ' V' + (cy - 22) + '" stroke="' + INK + '" stroke-width="2"/>' +
      '<path d="M' + (cx + 9) + ' ' + (cy - 22) + ' h9 l-3 3.5 3 3.5 h-9z" fill="' + SUN + '" stroke="' + INK + '" stroke-width="1.5" stroke-linejoin="round"/></g>';
  }

  /** The tide bot, top-down, facing east before rotation. frame 0/1 swaps the legs. */
  function bot(o) {
    var opt = o || {};
    var f = opt.frame ? 1 : 0;
    var legA = f ? -3 : 3;
    return '<g class="td-bot-body">' +
      '<ellipse cx="1" cy="4" rx="14" ry="6" fill="' + INK + '" opacity=".18"/>' +
      '<path d="M-6 -11 l' + legA + ' -5 M6 -11 l' + (-legA) + ' -5 M-6 11 l' + (-legA) + ' 5 M6 11 l' + legA + ' 5" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/>' +
      '<circle r="12" fill="' + (opt.body || PAPER) + '" stroke="' + INK + '" stroke-width="2.2"/>' +
      '<path d="M-7 -6 a9 9 0 0 1 0 12" fill="none" stroke="' + TIDE + '" stroke-width="3" stroke-linecap="round"/>' +
      '<rect x="-4" y="-5" width="8" height="10" rx="3" fill="' + EMBER + '" stroke="' + INK + '" stroke-width="1.6"/>' +
      '<circle cx="8" cy="-4" r="2" fill="' + INK + '"/><circle cx="8" cy="4" r="2" fill="' + INK + '"/>' +
      '<path d="M12 0 h5" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/><circle cx="19" cy="0" r="2.4" fill="' + SUN + '" stroke="' + INK + '" stroke-width="1.4"/>' +
      (f ? '<circle cx="-10" cy="0" r="2.2" fill="' + JAC + '" stroke="' + INK + '" stroke-width="1.2"/>' : '') + '</g>';
  }

  /**
   * A tide board. puzzle: TidesBank puzzle; opts: {got: {'x,y': 1},
   * chunk: [{x, y}] highlighted, lit, idPrefix, frame, fail: 'x,y'}.
   */
  function board(puzzle, opts) {
    var o = opts || {};
    var level = puzzle.level;
    var W = level.w * CELL;
    var H = level.h * CELL;
    var tiles = '';
    var marks = '';
    var pre = o.idPrefix || 'td';
    var got = o.got || {};
    for (var y = 0; y < level.h; y++) {
      for (var x = 0; x < level.w; x++) {
        var c = level.cells[y * level.w + x];
        tiles += c === 0 ? rockTile(x, y) : (c === 5 ? burrowTile(x, y, o.frame) : sandTile(x, y));
      }
    }
    (o.chunk || []).forEach(function(p) {
      marks += '<rect x="' + (p.x * CELL + 3) + '" y="' + (p.y * CELL + 3) + '" width="' + (CELL - 6) + '" height="' + (CELL - 6) + '" rx="8" fill="' + JAC_T +
        '" stroke="' + JAC + '" stroke-width="2.4" stroke-dasharray="5 3" class="td-chunkcell"/>';
    });
    level.items.forEach(function(it) {
      var k = it.x + ',' + it.y;
      marks += got[k] ? '<circle cx="' + (it.x * CELL + 20) + '" cy="' + (it.y * CELL + 21) + '" r="5" fill="' + FYN + '" stroke="' + INK + '" stroke-width="1.4" class="td-picked"/>' :
        seaStar(it.x * CELL + 20, it.y * CELL + 21, 0.95, {colour: EMBER});
    });
    var s = level.start;
    marks += '<circle cx="' + (s.x * CELL + 20) + '" cy="' + (s.y * CELL + 20) + '" r="14" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="1.8" stroke-dasharray="4 3"/>';
    marks += poolArt(level.goal.x, level.goal.y, o.lit);
    if (o.fail) {
      var fp = o.fail.split(',');
      marks += '<circle cx="' + (Number(fp[0]) * CELL + 20) + '" cy="' + (Number(fp[1]) * CELL + 20) + '" r="18" fill="none" stroke="' + JAC_D + '" stroke-width="3" stroke-dasharray="5 3"/>';
    }
    var grid = '';
    for (var gx = 1; gx < level.w; gx++) {
      grid += 'M' + gx * CELL + ' 0V' + H;
    }
    for (var gy = 1; gy < level.h; gy++) {
      grid += 'M0 ' + gy * CELL + 'H' + W;
    }
    return '<svg class="td-board" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Tidepool coast">' +
      '<defs><clipPath id="' + pre + 'Clip"><rect width="' + W + '" height="' + H + '" rx="10"/></clipPath></defs><g clip-path="url(#' + pre + 'Clip)">' +
      tiles + '<path d="' + grid + '" stroke="' + INK + '" stroke-width=".6" opacity=".07"/>' + marks +
      '<polyline id="' + pre + 'Trace" class="td-trace" points="" fill="none" stroke="' + EMBER + '" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<polyline id="' + pre + 'TraceHi" points="" fill="none" stroke="' + PAPER + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>' +
      '<g id="' + pre + 'Fx"></g></g>' +
      '<rect x="1.2" y="1.2" width="' + (W - 2.4) + '" height="' + (H - 2.4) + '" rx="10" fill="none" stroke="' + INK + '" stroke-width="2.4"/>' +
      '<g id="' + pre + 'Bot" class="td-bot" transform="translate(' + (s.x * CELL + 20) + ' ' + (s.y * CELL + 20) + ') rotate(' + ((s.dir - 1) * 90) + ')">' +
      bot({frame: o.frame}) + '</g></svg>';
  }

  /** A sparkle over a picked sea star. */
  function sparkle(x, y) {
    var cx = x * CELL + 20;
    var cy = y * CELL + 18;
    return '<g class="td-spark"><path d="M' + cx + ' ' + (cy - 16) + ' v8 M' + cx + ' ' + (cy + 8) + ' v8 M' + (cx - 16) + ' ' + cy + ' h8 M' + (cx + 8) + ' ' + cy + ' h8" stroke="' + SUN +
      '" stroke-width="3" stroke-linecap="round"/><circle cx="' + cx + '" cy="' + cy + '" r="4" fill="' + SUN + '" stroke="' + INK + '" stroke-width="1.4"/></g>';
  }

  // ---------------------------------------------------------------------
  // The lighthouse explore (Arcade): beam, foghorn, crabs on a timer.

  /** state: {sweep: bool, horn: count blasted (0–3), crabs: n spawned, done: {card: 1}} */
  function beamScene(state) {
    var st = state || {};
    var W = 680;
    var H = 560;
    var out = '<svg class="td-beamscene" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Lighthouse on the headland">' +
      '<rect width="' + W + '" height="' + H + '" fill="' + (st.sweep ? NIGHT1 : SKY_T) + '"/>';
    if (st.sweep) {
      scatter(46, 13, W, 330).forEach(function(p) {
        out += '<circle cx="' + p[0] + '" cy="' + n(40 + p[1]) + '" r="' + (p[2] > 0.85 ? 1.8 : 1.2) + '" fill="' + PAPER + '" opacity="' + n(0.3 + p[2] * 0.6) + '"/>';
      });
      out += '<circle cx="560" cy="110" r="26" fill="' + SUN_T + '"/><circle cx="572" cy="102" r="23" fill="' + NIGHT1 + '"/>';
    } else {
      out += '<circle cx="570" cy="104" r="58" fill="' + SUN + '" opacity=".22"/><circle cx="570" cy="104" r="36" fill="' + SUN + '"/>';
      scatter(4, 29, W, 120).forEach(function(p, i) {
        out += '<ellipse cx="' + p[0] + '" cy="' + n(70 + p[1]) + '" rx="' + (44 + i * 10) + '" ry="10" fill="' + PAPER + '" opacity=".9"/>';
      });
      out += '<g transform="translate(420 200)" class="td-gull"><path d="M-14 0 q7 -7 14 0 q7 -7 14 0" stroke="' + INK + '" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>';
    }
    out += '<g transform="translate(0 180)">';
    out += '<rect y="200" width="' + W + '" height="180" fill="' + (st.sweep ? NIGHT2 : '#7CC7E8') + '"/>' +
      '<path d="M0 230 q40 -10 80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 V380 H0Z" fill="' + (st.sweep ? NIGHT1 : SKY) + '" opacity=".6"/>' +
      '<path d="M0 262 Q90 200 200 204 Q300 208 360 262 V380 H0Z" fill="' + (st.sweep ? NIGHT0 : ROCK) + '"/>' +
      '<path d="M0 300 C140 286 260 300 380 296 C500 292 600 304 680 300 V380 H0Z" fill="' + (st.sweep ? '#4A3F70' : SAND) + '"/>' +
      seaStar(80, 350, 1, {colour: st.sweep ? JAC : EMBER, outline: !st.sweep}) + kelp(330, 372, 1.1) + anemone(560, 368, 1.1, st.sweep ? JAC : PRO);
    out += lighthouse(190, 214, 1.15, {beam: st.sweep ? 0 : null, night: !!st.sweep, lit: !!st.sweep});
    // Foghorn rings: one per blast, then quiet.
    for (var h = 0; h < 3; h++) {
      var on = h < (st.horn || 0);
      out += '<circle cx="250" cy="150" r="' + (18 + h * 16) + '" fill="none" stroke="' + (on ? EMBER : INK3) + '" stroke-width="' + (on ? 3 : 1.5) + '"' +
        (on ? '' : ' stroke-dasharray="3 5"') + ' opacity="' + (on ? 0.9 : 0.4) + '" class="td-horn' + (on ? ' is-on' : '') + '"/>';
    }
    out += '<g transform="translate(214 150)"><rect x="-6" y="-4" width="10" height="8" rx="2" fill="' + INK2 + '" stroke="' + INK + '" stroke-width="1.6"/>' +
      '<path d="M4 -3 L22 -10 V10 L4 3Z" fill="' + SUN + '" stroke="' + INK + '" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<ellipse cx="22" cy="0" rx="3" ry="10" fill="' + OCHRE + '" stroke="' + INK + '" stroke-width="1.6"/></g>';
    // Burrows on the beach; a crab out of each one spawned.
    [430, 520, 610].forEach(function(bx, i) {
      out += '<ellipse cx="' + bx + '" cy="330" rx="22" ry="8" fill="' + SAND2 + '" stroke="' + INK + '" stroke-width="1.6"/><ellipse cx="' + bx + '" cy="329" rx="9" ry="3.5" fill="' + INK2 + '"/>';
      if (i < (st.crabs || 0)) {
        out += crab(bx - 26 + (i % 2) * 6, 304, 1, {frame: i % 2});
      }
    });
    // Status tags.
    var tag = function(x, y, text, on) {
      return '<g transform="translate(' + x + ' ' + y + ')"><rect x="0" y="0" width="150" height="26" rx="13" fill="' + (on ? FYN : PAPER) + '" stroke="' + INK + '" stroke-width="2"/>' +
        '<text x="75" y="17.5" text-anchor="middle" font-size="12.5" font-weight="800" fill="' + INK + '" font-family="var(--f-display, sans-serif)">' + esc(text) + '</text></g>';
    };
    out += '</g>';
    out += tag(18, 16, st.sweep ? '✓ forever: beam' : 'Beam: off', !!st.sweep) +
      tag(176, 16, (st.horn >= 3 ? '✓ repeat 3: ' : 'Foghorn: ') + (st.horn || 0) + ' / 3', st.horn >= 3) +
      tag(334, 16, (st.crabs ? '✓ every 2 s: ' : 'Crabs: ') + (st.crabs || 0) + ' out', !!st.crabs);
    return out + '</svg>';
  }

  // ---------------------------------------------------------------------
  // Survey Loop: the cycle ring and the bar charts.

  function cycle(active) {
    var stages = (root.TidesBank && TidesBank.SURVEY_STAGES) || ['Question', 'Collect', 'Process', 'Present', 'Decide'];
    var R = 70;
    var cx = 150;
    var cy = 104;
    var out = '<svg class="td-cycle" viewBox="0 0 300 214" role="img" aria-label="Survey loop">' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="none" stroke="' + PAPER3 + '" stroke-width="6"/>';
    var at = stages.indexOf(active);
    if (at >= 0) {
      var a1 = -Math.PI / 2;
      var a2 = -Math.PI / 2 + (at + 0.5) * 2 * Math.PI / stages.length;
      out += '<path d="M' + n(cx + R * Math.cos(a1)) + ' ' + n(cy + R * Math.sin(a1)) + ' A' + R + ' ' + R + ' 0 ' + (a2 - a1 > Math.PI ? 1 : 0) + ' 1 ' +
        n(cx + R * Math.cos(a2)) + ' ' + n(cy + R * Math.sin(a2)) + '" fill="none" stroke="' + EMBER + '" stroke-width="6" stroke-linecap="round"/>';
    }
    stages.forEach(function(s, i) {
      var a = -Math.PI / 2 + (i + 0.5) * 2 * Math.PI / stages.length;
      var x = cx + R * Math.cos(a);
      var y = cy + R * Math.sin(a);
      var done = at > i;
      var now = at === i;
      out += '<g><circle cx="' + n(x) + '" cy="' + n(y) + '" r="' + (now ? 19 : 15) + '" fill="' + (now ? SUN : (done ? FYN : PAPER)) + '" stroke="' + INK + '" stroke-width="2.2"/>' +
        '<text x="' + n(x) + '" y="' + n(y + 5) + '" text-anchor="middle" font-size="' + (now ? 15 : 13) + '" font-weight="800" fill="' + INK + '" font-family="var(--f-display, sans-serif)">' +
        (done ? '✓' : (i + 1)) + '</text>' +
        '<text x="' + n(x + (Math.cos(a) > 0.2 ? 23 : (Math.cos(a) < -0.2 ? -23 : 0))) + '" y="' + n(y + (Math.sin(a) > 0.9 ? 36 : (Math.sin(a) < -0.5 ? -24 : 5))) +
        '" text-anchor="' + (Math.cos(a) > 0.2 ? 'start' : (Math.cos(a) < -0.2 ? 'end' : 'middle')) + '" font-size="12" font-weight="' + (now ? 800 : 700) + '" fill="' + (now ? INK : INK2) +
        '" font-family="var(--f-display, sans-serif)">' + esc(s) + '</text></g>';
    });
    out += '<path d="M' + (cx - 10) + ' ' + (cy - 4) + ' a10 10 0 1 1 3 9" fill="none" stroke="' + JAC + '" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M' + (cx - 13) + ' ' + (cy + 1) + ' l-2 7 7 -1" fill="none" stroke="' + JAC + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>';
    return out + '</svg>';
  }

  /**
   * A chart thumbnail or the full chart. kind: bar | line | pie | axis0 | axis-cut.
   * bars: [{label, value, frac}] from TidesBank.chartBars.
   */
  function chart(kind, bars, opts) {
    var o = opts || {};
    var W = o.w || 200;
    var H = o.h || 130;
    var pad = {l: 26, r: 8, t: 12, b: 22};
    var iw = W - pad.l - pad.r;
    var ih = H - pad.t - pad.b;
    var max = Math.max.apply(null, bars.map(function(b) { return b.value; }).concat([1]));
    var out = '<svg class="td-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(kind) + ' chart">' +
      '<rect width="' + W + '" height="' + H + '" rx="8" fill="' + PAPER + '"/>';
    var colours = [SKY, TIDE, SUN, EMBER, JAC];
    if (kind === 'pie') {
      var total = bars.reduce(function(s, b) { return s + b.value; }, 0) || 1;
      var a0 = -Math.PI / 2;
      var cx = W / 2;
      var cy = H / 2 + 2;
      var R = Math.min(W, H) / 2 - 12;
      bars.forEach(function(b, i) {
        var a1 = a0 + b.value / total * Math.PI * 2;
        if (b.value > 0) {
          out += '<path d="M' + cx + ' ' + cy + ' L' + n(cx + R * Math.cos(a0)) + ' ' + n(cy + R * Math.sin(a0)) + ' A' + R + ' ' + R + ' 0 ' + (a1 - a0 > Math.PI ? 1 : 0) +
            ' 1 ' + n(cx + R * Math.cos(a1)) + ' ' + n(cy + R * Math.sin(a1)) + 'Z" fill="' + colours[i % 5] + '" stroke="' + INK + '" stroke-width="1.6"/>';
        }
        a0 = a1;
      });
      return out + '</svg>';
    }
    // The misleading chart starts its axis half way up, so small gaps look huge.
    var from = kind === 'axis-cut' ? Math.max(1, Math.floor(max / 2)) : 0;
    var span = Math.max(1, max - from);
    out += '<path d="M' + pad.l + ' ' + pad.t + ' V' + (pad.t + ih) + ' H' + (pad.l + iw) + '" stroke="' + INK + '" stroke-width="1.8" fill="none"/>';
    [0, 0.5, 1].forEach(function(f) {
      var y = pad.t + ih - f * ih;
      out += '<text x="' + (pad.l - 5) + '" y="' + n(y + 4) + '" text-anchor="end" font-size="10" font-weight="700" fill="' + INK2 + '" font-family="var(--f-mono, monospace)">' +
        Math.round(from + f * span) + '</text>';
    });
    var bw = iw / bars.length;
    if (kind === 'line') {
      var pts = bars.map(function(b, i) {
        return n(pad.l + bw * i + bw / 2) + ',' + n(pad.t + ih - (b.value - from) / span * ih);
      });
      out += '<polyline points="' + pts.join(' ') + '" fill="none" stroke="' + SKY_D + '" stroke-width="3" stroke-linejoin="round"/>';
      pts.forEach(function(p) {
        var xy = p.split(',');
        out += '<circle cx="' + xy[0] + '" cy="' + xy[1] + '" r="3.5" fill="' + SKY + '" stroke="' + INK + '" stroke-width="1.4"/>';
      });
    } else {
      bars.forEach(function(b, i) {
        var h = Math.max(0, (b.value - from) / span * ih);
        out += '<rect x="' + n(pad.l + bw * i + bw * 0.16) + '" y="' + n(pad.t + ih - h) + '" width="' + n(bw * 0.68) + '" height="' + n(h) + '" rx="3" fill="' +
          (o.highlight === i ? EMBER : (kind === 'axis-cut' ? JAC : TIDE)) + '" stroke="' + INK + '" stroke-width="1.6"/>';
        if (o.values) {
          out += '<text x="' + n(pad.l + bw * i + bw / 2) + '" y="' + n(pad.t + ih - h - 4) + '" text-anchor="middle" font-size="11" font-weight="800" fill="' + INK +
            '" font-family="var(--f-mono, monospace)">' + b.value + '</text>';
        }
      });
    }
    bars.forEach(function(b, i) {
      out += '<text x="' + n(pad.l + bw * i + bw / 2) + '" y="' + (H - 7) + '" text-anchor="middle" font-size="11" font-weight="800" fill="' + INK +
        '" font-family="var(--f-display, sans-serif)">' + esc(b.label) + '</text>';
    });
    if (kind === 'axis-cut') {
      out += '<path d="M' + (pad.l - 6) + ' ' + (pad.t + ih - 6) + ' l6 -4 l6 4" stroke="' + JAC_D + '" stroke-width="2" fill="none"/>';
    }
    return out + '</svg>';
  }

  // ---------------------------------------------------------------------
  // Sprites from the cart (pixel grids in the cart's 4-colour palette).

  function spriteSvg(grid, w, h, palette, size, cls) {
    var px = '';
    var cell = 1;
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var v = grid[y * w + x];
        if (v) {
          px += '<rect x="' + x * cell + '" y="' + y * cell + '" width="1.02" height="1.02" fill="' + (palette[v - 1] || INK) + '"/>';
        }
      }
    }
    return '<svg class="' + (cls || 'td-sprite') + '" viewBox="0 0 ' + w + ' ' + h + '" width="' + (size || 32) + '" height="' + (size || 32) +
      '" shape-rendering="crispEdges" aria-hidden="true">' + px + '</svg>';
  }

  // ---------------------------------------------------------------------
  // Icons.

  var ICONS = {
    move: '<path d="M4 12h12M12 6l6 6-6 6" fill="none" stroke="' + INK + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    left: '<path d="M17 18V11a4 4 0 0 0-4-4H6M10 3L6 7l4 4" fill="none" stroke="' + PAPER + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    right: '<path d="M7 18V11a4 4 0 0 1 4-4h7M14 3l4 4-4 4" fill="none" stroke="' + PAPER + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    repeat: '<path d="M5 10a6 6 0 0 1 10-4.5L17 7M19 14a6 6 0 0 1-10 4.5L7 17" fill="none" stroke="' + PAPER + '" stroke-width="2.4" stroke-linecap="round"/><path d="M17 3v4h-4M7 21v-4h4" fill="none" stroke="' + PAPER + '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
    forever: '<path d="M7 9a3.5 3.5 0 1 0 0 6c2.5 0 7.5-6 10-6a3.5 3.5 0 1 1 0 6c-2.5 0-7.5-6-10-6z" fill="none" stroke="' + PAPER + '" stroke-width="2.4" stroke-linejoin="round"/>',
    frame: '<rect x="3" y="5" width="9" height="14" rx="2" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="1.8"/><rect x="12" y="5" width="9" height="14" rx="2" fill="' + PRO_T + '" stroke="' + INK + '" stroke-width="1.8"/><path d="M14 15l2-3 2 3" stroke="' + INK + '" stroke-width="1.6" fill="none"/>',
    every: '<circle cx="12" cy="13" r="8" fill="' + SKY_T + '" stroke="' + INK + '" stroke-width="2"/><path d="M12 13V8M12 13l3 2M9 2h6" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/>',
    run: '<path d="M7 4l13 8-13 8z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2" stroke-linejoin="round"/>',
    star: '<path d="M12 2l2.6 6.6 6.9.4-5.4 4.4 1.8 6.8L12 16.4 6.1 20.2l1.8-6.8L2.5 9l6.9-.4z" fill="' + EMBER + '" stroke="' + INK + '" stroke-width="1.8" stroke-linejoin="round"/>',
    crab: '<ellipse cx="12" cy="14" rx="7" ry="5" fill="' + PRO + '" stroke="' + INK + '" stroke-width="1.8"/><path d="M6 11L3 6M18 11l3-5" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/><circle cx="3" cy="5" r="2.2" fill="' + PRO + '" stroke="' + INK + '" stroke-width="1.4"/><circle cx="21" cy="5" r="2.2" fill="' + PRO + '" stroke="' + INK + '" stroke-width="1.4"/>',
    pool: '<ellipse cx="12" cy="14" rx="9" ry="6" fill="' + TIDE + '" stroke="' + INK + '" stroke-width="2"/><path d="M8 14q2-2 4 0t4 0" stroke="' + TIDE_T + '" stroke-width="1.6" fill="none"/>',
    speed: '<path d="M4 16a8 8 0 0 1 16 0" fill="none" stroke="' + INK + '" stroke-width="2.2"/><path d="M12 16l5-6" stroke="' + EMBER + '" stroke-width="2.6" stroke-linecap="round"/><circle cx="12" cy="16" r="2" fill="' + INK + '"/>',
    wave: '<path d="M2 15q2.5-5 5 0t5 0 5 0 5 0" fill="none" stroke="' + SKY_D + '" stroke-width="2.6" stroke-linecap="round"/><circle cx="7" cy="7" r="2" fill="' + PRO + '" stroke="' + INK + '" stroke-width="1.2"/><circle cx="12" cy="6" r="2" fill="' + PRO + '" stroke="' + INK + '" stroke-width="1.2"/><circle cx="17" cy="7" r="2" fill="' + PRO + '" stroke="' + INK + '" stroke-width="1.2"/>',
    combo: '<path d="M5 18l4-12 4 12M7 14h4" stroke="' + INK + '" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M15 9l5 6M20 9l-5 6" stroke="' + EMBER + '" stroke-width="2.6" stroke-linecap="round"/>',
    burst: '<circle cx="7" cy="12" r="3" fill="' + PRO + '" stroke="' + INK + '" stroke-width="1.5"/><circle cx="13" cy="8" r="3" fill="' + PRO + '" stroke="' + INK + '" stroke-width="1.5"/><circle cx="16" cy="15" r="3" fill="' + PRO + '" stroke="' + INK + '" stroke-width="1.5"/>',
    steady: '<circle cx="5" cy="12" r="2.6" fill="' + PRO + '" stroke="' + INK + '" stroke-width="1.4"/><circle cx="12" cy="12" r="2.6" fill="' + PRO + '" stroke="' + INK + '" stroke-width="1.4"/><circle cx="19" cy="12" r="2.6" fill="' + PRO + '" stroke="' + INK + '" stroke-width="1.4"/>',
    code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16" fill="none" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    survey: '<rect x="5" y="3" width="14" height="18" rx="2" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2"/><path d="M8 8h8M8 12h8M8 16h5" stroke="' + INK + '" stroke-width="1.8" stroke-linecap="round"/><circle cx="17" cy="17" r="3.5" fill="' + SUN + '" stroke="' + INK + '" stroke-width="1.6"/>',
    chart: '<path d="M4 20V4M4 20h16" stroke="' + INK + '" stroke-width="2" fill="none"/><rect x="7" y="12" width="3" height="8" fill="' + TIDE + '" stroke="' + INK + '" stroke-width="1.2"/><rect x="12" y="7" width="3" height="13" fill="' + EMBER + '" stroke="' + INK + '" stroke-width="1.2"/><rect x="17" y="10" width="3" height="10" fill="' + SUN + '" stroke="' + INK + '" stroke-width="1.2"/>',
    hitbox: '<rect x="3" y="3" width="11" height="11" fill="none" stroke="' + EMBER + '" stroke-width="2" stroke-dasharray="3 2"/><rect x="10" y="10" width="11" height="11" fill="none" stroke="' + JAC + '" stroke-width="2" stroke-dasharray="3 2"/>',
    lighthouse: '<path d="M9 21l1.5-13h3L15 21z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="1.6" stroke-linejoin="round"/><path d="M9.6 16h4.8" stroke="' + EMBER + '" stroke-width="2.4"/><rect x="9" y="4" width="6" height="4" rx="1" fill="' + SUN + '" stroke="' + INK + '" stroke-width="1.6"/>'
  };

  function icon(name, cls) {
    return '<svg class="' + (cls || 'td-ico') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
  }

  root.ThinkaTidesArt = {
    CELL: CELL,
    coast: coast,
    board: board,
    bot: bot,
    seaStar: seaStar,
    crab: crab,
    kelp: kelp,
    anemone: anemone,
    lighthouse: lighthouse,
    poolArt: poolArt,
    sparkle: sparkle,
    beamScene: beamScene,
    cycle: cycle,
    chart: chart,
    spriteSvg: spriteSvg,
    icon: icon,
    ICONS: ICONS,
    esc: esc
  };
})(typeof window !== 'undefined' ? window : globalThis);
