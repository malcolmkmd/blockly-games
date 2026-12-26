/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Signal & Paper illustrations for Week 8, Fix-it Depot → Signal Tower ·
 * module launch: the backdrop (the Fix-it Depot shed with its workbench,
 * a cable running up the hill to the Signal Tower; an afternoon for the
 * Arcade Crew, a starry evening with glowing lamps for the Studio Crew),
 * the eight-lamp tower (one lamp per week, in that week's world colour),
 * the purple Gremlin who hides the bugs, a mini arcade cabinet for the
 * launch, the Safe Launch inbox and lock, and the icons.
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
  var EMBER_D = '#D9400B';
  var EMBER_T = '#FFE3D6';
  var SKY = '#3FA9F5';
  var SKY_T = '#DDF0FE';
  var OCHRE = '#C9772B';
  var OCHRE_T = '#F6E4D0';
  var FYN = '#1FA463';
  var FYN_T = '#DAF5E6';
  var JAC = '#8B6CF6';
  var JAC_T = '#ECE6FF';
  var JAC_D = '#6E4FE0';
  var TIDE = '#14B8A6';
  var LAMPS = ['#FF5A1F', '#8B6CF6', '#14B8A6', '#FF6FA3', '#C9772B', '#1FA463', '#3FA9F5', '#FFC233'];

  function n(v) {
    return Math.round(v * 10) / 10;
  }

  function hash(x, y, salt) {
    var h = Math.sin(x * 127.1 + y * 311.7 + (salt || 0) * 74.7) * 43758.5453;
    return h - Math.floor(h);
  }

  function scatter(count, seed, w, h) {
    var out = [];
    for (var i = 0; i < count; i++) {
      out.push([n(hash(i, seed, 1) * w), n(hash(i, seed, 2) * h), hash(i, seed, 3)]);
    }
    return out;
  }

  /** A lattice tower with eight lamps. lit = how many are on (0–8). */
  function towerShape(x, y, s, lit, opts) {
    var o = opts || {};
    var out = '<g transform="translate(' + n(x) + ' ' + n(y) + ') scale(' + s + ')">';
    out += '<path d="M-44 0 L-14 -300 H14 L44 0Z" fill="' + (o.night ? NIGHT2 : '#B9AED0') + '"/>';
    for (var k = 0; k < 6; k++) {
      var y1 = -k * 50;
      var y2 = -(k + 1) * 50;
      var w1 = 44 - k * 5;
      var w2 = 44 - (k + 1) * 5;
      out += '<path d="M' + (-w1) + ' ' + y1 + ' L' + w2 + ' ' + y2 + ' M' + w1 + ' ' + y1 + ' L' + (-w2) + ' ' + y2 + '" stroke="' + (o.night ? '#4A3F70' : INK2) +
        '" stroke-width="3" opacity=".7"/>';
    }
    out += '<path d="M-44 0 L-14 -300 M44 0 L14 -300" stroke="' + INK + '" stroke-width="4" stroke-linecap="round"/>' +
      '<rect x="-26" y="-334" width="52" height="34" rx="7" fill="' + (lit >= 8 ? SUN : PAPER) + '" stroke="' + INK + '" stroke-width="3"/>' +
      '<path d="M-30 -334 L0 -360 L30 -334Z" fill="' + EMBER + '" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M0 -360 V-384" stroke="' + INK + '" stroke-width="3"/><circle cx="0" cy="-388" r="5" fill="' + (lit >= 8 ? SUN : EMBER) + '" stroke="' + INK + '" stroke-width="2"/>';
    for (var i = 0; i < 8; i++) {
      var ly = -24 - i * 36;
      var on = i < lit;
      if (on && o.glow !== false) {
        out += '<circle cx="0" cy="' + ly + '" r="17" fill="' + LAMPS[i] + '" opacity=".3"/>';
      }
      out += '<circle cx="0" cy="' + ly + '" r="9" fill="' + (on ? LAMPS[i] : (o.night ? NIGHT1 : PAPER2)) + '" stroke="' + INK + '" stroke-width="2.4"/>';
    }
    if (lit >= 8) {
      out += '<path d="M0 -388 L-160 -430 L-160 -350Z M0 -388 L160 -430 L160 -350Z" fill="' + SUN + '" opacity=".22"/>';
    }
    return out + '</g>';
  }

  function shed(x, y, s, night) {
    var wall = night ? '#4A3F70' : OCHRE_T;
    var out = '<g transform="translate(' + n(x) + ' ' + n(y) + ') scale(' + s + ')">';
    out += '<rect x="0" y="-150" width="300" height="150" fill="' + wall + '"/>' +
      '<path d="M-18 -146 L150 -214 L318 -146Z" fill="' + (night ? NIGHT2 : EMBER) + '"/>';
    for (var r = 0; r < 9; r++) {
      out += '<path d="M' + (12 + r * 34) + ' ' + (-150 + Math.abs(150 - (12 + r * 34)) * 0.4 - 60) + ' V-150" stroke="' + (night ? NIGHT1 : EMBER_D) + '" stroke-width="2" opacity=".35"/>';
    }
    out += '<rect x="30" y="-110" width="110" height="110" rx="4" fill="' + (night ? NIGHT1 : INK2) + '"/>' +
      '<rect x="36" y="-104" width="98" height="100" rx="3" fill="' + (night ? SUN : SUN_T) + '" opacity="' + (night ? 0.85 : 1) + '"/>' +
      '<path d="M40 -20 H130 V-30 H40Z" fill="' + OCHRE + '"/>' +
      '<rect x="170" y="-120" width="100" height="56" rx="4" fill="' + (night ? SUN : SKY_T) + '" stroke="' + (night ? NIGHT1 : INK2) + '" stroke-width="4" opacity="' + (night ? 0.8 : 1) + '"/>' +
      '<path d="M220 -120 V-64 M170 -92 H270" stroke="' + (night ? NIGHT1 : INK2) + '" stroke-width="3"/>' +
      '<rect x="60" y="-196" width="180" height="34" rx="6" fill="' + PAPER + '"/>' +
      '<text x="150" y="-172" text-anchor="middle" font-family="Bricolage Grotesque, Andika, sans-serif" font-weight="800" font-size="20" fill="' + INK + '">FIX-IT DEPOT</text>';
    // A gear on the door.
    out += gear(85, -62, 18, night ? NIGHT2 : INK2, night ? SUN : SUN_T);
    return out + '</g>';
  }

  function gear(cx, cy, r, fill, hole) {
    var d = '';
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4;
      d += '<rect x="' + n(cx - r * 0.18) + '" y="' + n(cy - r * 1.28) + '" width="' + n(r * 0.36) + '" height="' + n(r * 0.5) + '" fill="' + fill +
        '" transform="rotate(' + n(a * 180 / Math.PI) + ' ' + cx + ' ' + cy + ')"/>';
    }
    return d + '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + fill + '"/><circle cx="' + cx + '" cy="' + cy + '" r="' + n(r * 0.42) + '" fill="' + hole + '"/>';
  }

  function crate(x, y, w, h, tone) {
    return '<rect x="' + x + '" y="' + (y - h) + '" width="' + w + '" height="' + h + '" rx="3" fill="' + tone + '"/>' +
      '<path d="M' + x + ' ' + (y - h) + ' L' + (x + w) + ' ' + y + ' M' + (x + w) + ' ' + (y - h) + ' L' + x + ' ' + y + '" stroke="' + INK + '" stroke-width="2" opacity=".18"/>';
  }

  /** Full-bleed backdrop: the depot on the left, the cable up to the Signal Tower on the hill. */
  function depot(mode, lit) {
    var night = mode === 'night';
    var W = 1366;
    var H = 768;
    var svg = '<svg class="ln-backdrop" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMax slice" aria-hidden="true">';
    if (night) {
      svg += '<rect width="' + W + '" height="' + H + '" fill="' + NIGHT0 + '"/>';
      scatter(110, 13, W, 380).forEach(function(p) {
        svg += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (p[2] > 0.9 ? 2 : 1.1) + '" fill="' + PAPER + '" opacity="' + n(0.2 + p[2] * 0.6) + '"/>';
      });
      svg += '<circle cx="230" cy="118" r="34" fill="' + SUN_T + '"/><circle cx="246" cy="108" r="30" fill="' + NIGHT0 + '"/>';
    } else {
      svg += '<rect width="' + W + '" height="' + H + '" fill="' + SUN_T + '"/>' +
        '<circle cx="230" cy="120" r="80" fill="' + SUN + '" opacity=".2"/><circle cx="230" cy="120" r="50" fill="' + SUN + '"/>';
      scatter(6, 9, W, 160).forEach(function(p, i) {
        svg += '<ellipse cx="' + p[0] + '" cy="' + n(50 + p[1] * 0.6) + '" rx="' + (60 + i * 10) + '" ry="12" fill="' + PAPER + '" opacity=".9"/>';
      });
    }
    // Far hills, the tower hill, the yard.
    svg += '<path d="M0 470 Q200 400 420 430 T860 410 T1366 420 V768 H0Z" fill="' + (night ? NIGHT1 : '#E9D7F5') + '"/>' +
      '<path d="M760 520 Q980 330 1220 360 Q1320 372 1366 400 V768 H760Z" fill="' + (night ? NIGHT2 : JAC_T) + '"/>' +
      '<path d="M0 560 Q300 520 700 548 T1366 540 V768 H0Z" fill="' + (night ? '#2F2650' : OCHRE_T) + '"/>' +
      '<path d="M0 640 Q340 610 760 630 T1366 620 V768 H0Z" fill="' + (night ? NIGHT1 : '#EBD5AE') + '"/>';
    svg += towerShape(1150, 372, 0.92, lit === undefined ? (night ? 3 : 2) : lit, {night: night});
    // The signal cable from the depot to the tower, with packets on it.
    svg += '<path class="ln-cable" d="M380 470 C560 420 760 520 920 450 S1100 380 1150 360" fill="none" stroke="' + (night ? '#5B4F86' : INK2) +
      '" stroke-width="4" stroke-dasharray="2 9" stroke-linecap="round"/>';
    [[520, 446, EMBER], [760, 488, TIDE], [980, 428, SUN]].forEach(function(p) {
      svg += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="6" fill="' + p[2] + '" stroke="' + INK + '" stroke-width="2"/>';
    });
    svg += shed(40, 620, 1.12, night);
    svg += crate(420, 640, 60, 46, night ? NIGHT2 : OCHRE) + crate(470, 640, 44, 32, night ? '#4A3F70' : SUN) + crate(436, 594, 40, 30, night ? NIGHT2 : '#E9A65F');
    // Tools and a toolbox in the yard.
    svg += '<g transform="translate(620 690)"><rect x="-46" y="-34" width="92" height="34" rx="6" fill="' + (night ? '#5B4F86' : EMBER) + '"/>' +
      '<rect x="-20" y="-46" width="40" height="14" rx="5" fill="none" stroke="' + (night ? '#5B4F86' : EMBER_D) + '" stroke-width="5"/>' +
      '<rect x="-46" y="-22" width="92" height="5" fill="' + (night ? NIGHT1 : EMBER_D) + '"/></g>';
    svg += gear(820, 700, 22, night ? NIGHT2 : '#B9AED0', night ? NIGHT1 : '#EBD5AE') + gear(866, 718, 14, night ? '#4A3F70' : '#CFC4E2', night ? NIGHT1 : '#EBD5AE');
    scatter(16, 31, W, 80).forEach(function(p) {
      svg += '<circle cx="' + p[0] + '" cy="' + n(690 + p[1]) + '" r="2" fill="' + (night ? '#5B4F86' : OCHRE) + '" opacity="' + n(0.3 + p[2] * 0.4) + '"/>';
    });
    return svg + '</svg>';
  }

  /** The eight-lamp tower for the HUD rail. lit lamps glow; now is ringed. */
  function tower(lit, now, opts) {
    var o = opts || {};
    var svg = '<svg class="ln-tower' + (o.cls ? ' ' + o.cls : '') + '" viewBox="-80 -400 160 420" role="img" aria-label="Signal Tower: ' + lit + ' of 8 lamps lit">';
    svg += towerShape(0, 0, 1, lit, {night: !!o.night});
    if (now >= 0 && now < 8 && now >= lit) {
      svg += '<circle class="ln-lamp-now" cx="0" cy="' + (-24 - now * 36) + '" r="14" fill="none" stroke="' + SUN + '" stroke-width="3.5"/>';
    }
    for (var i = 0; i < 8; i++) {
      svg += '<text x="' + (50 - i * 1.5) + '" y="' + (-20 - i * 36) + '" font-family="JetBrains Mono, monospace" font-size="11" font-weight="700" fill="' + INK2 + '">W' + (i + 1) + '</text>';
    }
    return svg + '</svg>';
  }

  /** The Gremlin: a small purple bug-hider (mistakes are purple, never red). */
  function gremlin(size, mood) {
    var s = size || 56;
    var happy = mood === 'caught';
    return '<svg class="ln-gremlin" viewBox="0 0 64 64" width="' + s + '" height="' + s + '" aria-hidden="true">' +
      '<ellipse cx="32" cy="58" rx="16" ry="3.5" fill="' + INK + '" opacity=".18"/>' +
      '<path d="M14 20 L8 6 L22 16Z M50 20 L56 6 L42 16Z" fill="' + JAC_D + '" stroke="' + INK + '" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<path d="M12 40 Q12 16 32 16 Q52 16 52 40 Q52 56 32 56 Q12 56 12 40Z" fill="' + JAC + '" stroke="' + INK + '" stroke-width="2.6"/>' +
      '<circle cx="24" cy="34" r="6" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2"/><circle cx="40" cy="34" r="6" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2"/>' +
      '<circle cx="' + (happy ? 24 : 25.5) + '" cy="' + (happy ? 35 : 34) + '" r="2.6" fill="' + INK + '"/><circle cx="' + (happy ? 40 : 41.5) + '" cy="' + (happy ? 35 : 34) + '" r="2.6" fill="' + INK + '"/>' +
      (happy ? '<path d="M24 46 Q32 42 40 46" fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/>' :
        '<path d="M24 44 Q32 50 40 44" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2" stroke-linejoin="round"/><path d="M28 45.5 v2.5 M36 45.5 v2.5" stroke="' + INK + '" stroke-width="1.6"/>') +
      '<path d="M50 44 q8 -2 9 6" fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/>' +
      '</svg>';
  }

  /** A mini arcade cabinet that frames the launch / Play-Swap screen. */
  function cabinet(colours) {
    var c = colours || [NIGHT1, PAPER, EMBER, SUN];
    return '<svg class="ln-cabinet" viewBox="0 0 120 150" aria-hidden="true">' +
      '<path d="M18 10 H102 L110 140 H10Z" fill="' + c[2] + '" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"/>' +
      '<rect x="26" y="22" width="68" height="50" rx="5" fill="' + c[0] + '" stroke="' + INK + '" stroke-width="2.6"/>' +
      '<rect x="34" y="34" width="10" height="10" fill="' + c[3] + '"/><rect x="62" y="48" width="10" height="10" fill="' + c[1] + '"/>' +
      '<path d="M18 80 H102 L106 98 H14Z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.6" stroke-linejoin="round"/>' +
      '<circle cx="40" cy="89" r="5" fill="' + c[3] + '" stroke="' + INK + '" stroke-width="2"/><circle cx="76" cy="89" r="4" fill="' + EMBER + '" stroke="' + INK + '" stroke-width="2"/>' +
      '<circle cx="88" cy="89" r="4" fill="' + SKY + '" stroke="' + INK + '" stroke-width="2"/></svg>';
  }

  /** Signal OS mail icon (envelope) with an optional flag colour. */
  function envelope(flag) {
    return '<svg class="ln-env" viewBox="0 0 28 22" aria-hidden="true"><rect x="1.5" y="1.5" width="25" height="19" rx="3" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2"/>' +
      '<path d="M2.5 3 L14 12 L25.5 3" fill="none" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>' +
      (flag ? '<circle cx="23" cy="4" r="4" fill="' + flag + '" stroke="' + INK + '" stroke-width="1.5"/>' : '') + '</svg>';
  }

  var ICONS = {
    bug: '<ellipse cx="12" cy="14" rx="5.5" ry="7" fill="' + JAC + '" stroke="' + INK + '" stroke-width="1.8"/><circle cx="12" cy="6.5" r="3" fill="' + JAC_D + '" stroke="' + INK + '" stroke-width="1.6"/>' +
      '<path d="M4 10l3 2M20 10l-3 2M4 17h3M20 17h-3M12 9v12" stroke="' + INK + '" stroke-width="1.7" stroke-linecap="round"/>',
    step: '<path d="M5 5h10M5 12h14M5 19h8" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/><path d="M1 10l3 2-3 2z" fill="' + EMBER + '" stroke="' + INK + '" stroke-width="1.2"/>',
    run: '<path d="M7 4l13 8-13 8z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.2" stroke-linejoin="round"/>',
    snap: '<rect x="2.5" y="6.5" width="19" height="14" rx="3" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2"/><path d="M8 6.5l1.6-3h4.8l1.6 3" fill="' + SUN + '" stroke="' + INK + '" stroke-width="1.8" stroke-linejoin="round"/>' +
      '<circle cx="12" cy="13.5" r="4" fill="' + SKY_T + '" stroke="' + INK + '" stroke-width="1.8"/>',
    launch: '<path d="M12 2c4 3 6 7 5 12l-5 3-5-3c-1-5 1-9 5-12z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="1.9" stroke-linejoin="round"/><circle cx="12" cy="9" r="2.2" fill="' + SKY + '" stroke="' + INK + '" stroke-width="1.4"/>' +
      '<path d="M9 17l-2 5M15 17l2 5M12 18v4" stroke="' + EMBER + '" stroke-width="2.2" stroke-linecap="round"/>',
    lamp: '<circle cx="12" cy="10" r="6.5" fill="' + SUN + '" stroke="' + INK + '" stroke-width="2"/><rect x="9" y="16" width="6" height="5" rx="1.5" fill="' + PAPER2 + '" stroke="' + INK + '" stroke-width="1.6"/>',
    mail: '<rect x="2.5" y="5" width="19" height="14" rx="2.5" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2"/><path d="M3.5 6.5L12 13l8.5-6.5" fill="none" stroke="' + INK + '" stroke-width="2"/>',
    shield: '<path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z" fill="' + FYN_T + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/><path d="M8 12l3 3 5-6" fill="none" stroke="' + FYN + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    key: '<circle cx="8" cy="12" r="5" fill="' + SUN + '" stroke="' + INK + '" stroke-width="2"/><path d="M13 12h9M18 12v4M21 12v3" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/>',
    log: '<rect x="4" y="2.5" width="16" height="19" rx="2.5" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2"/><path d="M8 8h8M8 12h8M8 16h5" stroke="' + INK2 + '" stroke-width="2" stroke-linecap="round"/>',
    swap: '<path d="M4 8h13l-3-3M20 16H7l3 3" fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
    play: '<circle cx="12" cy="12" r="9.5" fill="' + EMBER + '" stroke="' + INK + '" stroke-width="2"/><path d="M10 8l6 4-6 4z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="1.4" stroke-linejoin="round"/>',
    clock: '<circle cx="12" cy="13" r="8.5" fill="' + SKY_T + '" stroke="' + INK + '" stroke-width="2"/><path d="M12 13V8.5M12 13l3 2M9 2h6" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/>',
    polish: '<path d="M12 2l2.2 5.6 5.8.4-4.5 3.7 1.5 5.8L12 14.3l-5 3.2 1.5-5.8L4 8l5.8-.4z" fill="' + SUN + '" stroke="' + INK + '" stroke-width="1.8" stroke-linejoin="round"/>',
    heart: '<path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.6A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z" fill="#FF6FA3" stroke="' + INK + '" stroke-width="1.9" stroke-linejoin="round"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2"/><circle cx="12" cy="12" r="3.4" fill="' + JAC + '" stroke="' + INK + '" stroke-width="1.6"/>',
    tick: '<circle cx="12" cy="12" r="10" fill="' + FYN + '" stroke="' + INK + '" stroke-width="2"/><path d="M7 12.5l3.2 3L17 9" fill="none" stroke="' + PAPER + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    hook: '<path d="M7 4v9a5 5 0 0 0 10 0" fill="none" stroke="' + EMBER + '" stroke-width="2.6" stroke-linecap="round"/><path d="M14 10l3 3 3-3" fill="none" stroke="' + EMBER + '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'
  };

  function icon(name, cls) {
    return '<svg class="' + (cls || 'ln-ico') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || ICONS.lamp) + '</svg>';
  }

  /** A pixel sprite as crisp SVG (palette slots 1–4). */
  function spriteSvg(grid, w, h, palette, size, cls) {
    var px = '';
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var v = grid[y * w + x];
        if (v) {
          px += '<rect x="' + x + '" y="' + y + '" width="1.02" height="1.02" fill="' + (palette[v - 1] || INK) + '"/>';
        }
      }
    }
    return '<svg class="' + (cls || 'ln-sprite') + '" viewBox="0 0 ' + w + ' ' + h + '" width="' + (size || 32) + '" height="' + (size || 32) +
      '" shape-rendering="crispEdges" aria-hidden="true">' + px + '</svg>';
  }

  root.ThinkaLaunchArt = {
    LAMPS: LAMPS,
    depot: depot,
    tower: tower,
    gremlin: gremlin,
    cabinet: cabinet,
    envelope: envelope,
    icon: icon,
    spriteSvg: spriteSvg,
    gear: gear
  };
})(typeof window !== 'undefined' ? window : globalThis);
