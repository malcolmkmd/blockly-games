/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Signal & Paper illustrations for Week 2, Firefly Veld: the dusk
 * backdrop, fireflies and jar, tool and gesture stickers, the five world
 * themes (drawn in the cart's own four colours) and the Signal OS
 * wallpaper. Scenery has no outline; anything touchable does.
 */
(function(root) {
  var INK = '#241C35';

  function n(v) {
    return Math.round(v * 10) / 10;
  }

  // Deterministic scatter, so the art is identical on every laptop.
  function scatter(count, seed, w, h) {
    var out = [];
    var s = seed;
    var i;
    for (i = 0; i < count; i++) {
      s = (s * 9301 + 49297) % 233280;
      var x = s / 233280 * w;
      s = (s * 9301 + 49297) % 233280;
      var y = s / 233280 * h;
      s = (s * 9301 + 49297) % 233280;
      out.push([n(x), n(y), s / 233280]);
    }
    return out;
  }

  function grass(y, h, colour, seed, w) {
    var d = 'M0 ' + (y + h);
    var x = 0;
    var s = seed;
    while (x < w) {
      s = (s * 9301 + 49297) % 233280;
      var tall = 10 + s / 233280 * h;
      d += ' L' + n(x + 4) + ' ' + n(y + h - tall) + ' L' + n(x + 9) + ' ' + (y + h - 4);
      x += 9;
    }
    return '<path d="' + d + ' L' + w + ' ' + (y + h) + ' Z" fill="' + colour + '"/>';
  }

  function glowFly(x, y, r, o) {
    return '<circle cx="' + x + '" cy="' + y + '" r="' + n(r * 3.2) + '" fill="#FFE066" opacity="' + n(o * 0.18) + '"/>' +
      '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#FFE066" opacity="' + n(o) + '"/>';
  }

  function jacaranda(x, y, s) {
    var t = 'translate(' + x + ' ' + y + ') scale(' + s + ')';
    var blooms = [[-70, -150, 52], [-10, -178, 60], [60, -150, 54], [-110, -110, 40], [100, -112, 42],
      [-40, -120, 46], [30, -122, 48]];
    var g = '<g transform="' + t + '">' +
      '<path d="M-6 0 C-4 -40 -10 -70 -30 -100 M-6 0 C0 -50 10 -80 40 -110 M-4 -40 C10 -70 -20 -120 -10 -160" ' +
        'stroke="#120E22" stroke-width="12" fill="none" stroke-linecap="round"/>' +
      '<path d="M-14 0 h24 l-4 -50 h-14 z" fill="#120E22"/>';
    blooms.forEach(function(b) {
      g += '<circle cx="' + b[0] + '" cy="' + b[1] + '" r="' + b[2] + '" fill="#6E4FE0" opacity=".55"/>';
    });
    blooms.forEach(function(b) {
      g += '<circle cx="' + (b[0] + 8) + '" cy="' + (b[1] - 10) + '" r="' + n(b[2] * 0.7) + '" fill="#8B6CF6" opacity=".6"/>';
    });
    scatter(26, 17, 240, 130).forEach(function(p) {
      g += '<circle cx="' + n(p[0] - 120) + '" cy="' + n(p[1] - 200) + '" r="3" fill="#ECE6FF" opacity="' + n(0.3 + p[2] * 0.5) + '"/>';
    });
    return g + '</g>';
  }

  function windpump(x, y, s, colour) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')" stroke="' + colour + '" fill="none" stroke-width="3" stroke-linecap="round">' +
      '<path d="M-16 0 L-3 -84 M16 0 L3 -84 M-12 -26 H12 M-8 -54 H8"/>' +
      '<circle cx="0" cy="-90" r="4" fill="' + colour + '"/>' +
      '<path d="M0 -90 L0 -116 M0 -90 L22 -102 M0 -90 L24 -80 M0 -90 L-22 -102 M0 -90 L-24 -80 M0 -90 L-2 -64"/>' +
      '<path d="M2 -90 L34 -90 L40 -98" stroke-width="4"/></g>';
  }

  /** The Firefly Veld at dusk: full-bleed stage backdrop. */
  function veld() {
    var w = 1366;
    var h = 720;
    var svg = '<svg class="pr-veld" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="xMidYMax slice" aria-hidden="true">' +
      '<rect width="' + w + '" height="' + h + '" fill="#1B1530"/>' +
      '<rect y="300" width="' + w + '" height="420" fill="#2A2147"/>' +
      '<rect y="400" width="' + w + '" height="320" fill="#3A2F5E"/>' +
      '<rect y="452" width="' + w + '" height="40" fill="#8B6CF6" opacity=".22"/>' +
      '<rect y="478" width="' + w + '" height="24" fill="#FF6FA3" opacity=".2"/>';
    scatter(70, 7, w, 380).forEach(function(p) {
      svg += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (p[2] > 0.85 ? 2.2 : 1.3) + '" fill="#FBF6EC" opacity="' + n(0.25 + p[2] * 0.6) + '"/>';
    });
    svg += '<circle cx="1150" cy="118" r="88" fill="#FFF3CC" opacity=".08"/>' +
      '<circle cx="1150" cy="118" r="62" fill="#FFF3CC" opacity=".12"/>' +
      '<circle cx="1150" cy="118" r="42" fill="#FFF3CC"/>' +
      '<circle cx="1136" cy="106" r="8" fill="#FFE066" opacity=".7"/>' +
      '<circle cx="1162" cy="132" r="6" fill="#FFE066" opacity=".6"/>' +
      '<circle cx="1158" cy="100" r="4" fill="#FFE066" opacity=".6"/>' +
      '<path d="M0 520 L90 500 L150 470 L230 468 L290 500 L420 512 L520 486 L600 452 L700 450 L760 488 L900 506 ' +
        'L1010 480 L1080 446 L1180 444 L1240 480 L1366 496 L1366 720 L0 720 Z" fill="#2A2147"/>' +
      windpump(650, 452, 0.9, '#241C35') +
      '<path d="M0 580 C160 548 320 566 470 552 C640 536 760 572 930 560 C1090 548 1220 560 1366 548 L1366 720 L0 720 Z" fill="#241C35"/>' +
      jacaranda(150, 600, 1.05) +
      grass(600, 60, '#1B1530', 11, w) +
      '<rect y="656" width="' + w + '" height="64" fill="#1B1530"/>' +
      grass(640, 48, '#120E22', 29, w);
    scatter(22, 41, w, 260).forEach(function(p) {
      svg += glowFly(p[0], n(380 + p[1]), n(2 + p[2] * 2.5), n(0.5 + p[2] * 0.5));
    });
    return svg + '</svg>';
  }

  /** A touchable firefly sticker. size in px. */
  function firefly(size, lit) {
    return '<svg class="pr-fly-art" viewBox="0 0 64 64" width="' + size + '" height="' + size + '" aria-hidden="true">' +
      '<circle cx="32" cy="40" r="30" fill="#FFF3CC" opacity="' + (lit ? '.16' : '.08') + '"/>' +
      '<circle cx="32" cy="42" r="20" fill="#FFF3CC" opacity="' + (lit ? '.22' : '.1') + '"/>' +
      '<ellipse cx="20" cy="22" rx="12" ry="8" transform="rotate(-28 20 22)" fill="#ECE6FF" stroke="' + INK + '" stroke-width="2.5"/>' +
      '<ellipse cx="44" cy="22" rx="12" ry="8" transform="rotate(28 44 22)" fill="#ECE6FF" stroke="' + INK + '" stroke-width="2.5"/>' +
      '<ellipse cx="32" cy="42" rx="11" ry="14" fill="#FFE066" stroke="' + INK + '" stroke-width="3"/>' +
      '<path d="M22 38 h20 M23 45 h18" stroke="#FFC233" stroke-width="3"/>' +
      '<circle cx="32" cy="22" r="9" fill="' + INK + '"/>' +
      '<circle cx="29" cy="20" r="2.4" fill="#FBF6EC"/><circle cx="36" cy="20" r="2.4" fill="#FBF6EC"/>' +
      '<path d="M28 13 C25 7 21 6 18 6 M36 13 C39 7 43 6 46 6" stroke="' + INK + '" stroke-width="2.5" fill="none" stroke-linecap="round"/>' +
      '</svg>';
  }

  /** A paper-cut jar on the grass that fills with caught fireflies. */
  function jar(caught, total) {
    var flies = '';
    var spots = [[46, 92], [70, 80], [58, 110], [82, 104], [64, 128], [44, 120], [86, 130]];
    var i;
    for (i = 0; i < Math.min(caught, spots.length); i++) {
      flies += glowFly(spots[i][0], spots[i][1], 5, 1);
    }
    return '<svg class="pr-jar-art" viewBox="0 0 128 160" aria-hidden="true">' +
      '<ellipse cx="64" cy="152" rx="50" ry="7" fill="#120E22" opacity=".5"/>' +
      '<rect x="40" y="10" width="48" height="16" rx="5" fill="#C9772B" stroke="' + INK + '" stroke-width="3"/>' +
      '<path d="M44 26 h40 v10 c16 6 24 18 24 34 v64 c0 8 -6 14 -14 14 h-60 c-8 0 -14 -6 -14 -14 v-64 c0 -16 8 -28 24 -34 z" ' +
        'fill="#DDF0FE" fill-opacity=".28" stroke="#FBF6EC" stroke-width="3"/>' +
      '<path d="M30 70 v54" stroke="#FBF6EC" stroke-width="4" stroke-linecap="round" opacity=".55"/>' +
      flies +
      '<rect x="40" y="58" width="48" height="22" rx="6" fill="#FBF6EC" stroke="' + INK + '" stroke-width="2.5"/>' +
      '<text x="64" y="74" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="14" fill="' + INK + '">' +
        caught + '/' + total + '</text></svg>';
  }

  var TOOL_PATHS = {
    pencil: '<path d="M5 19l1.5-5L16 4.5l3.5 3.5L10 17.5z" fill="#FFC233" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M5 19l1.5-5 3.5 3.5z" fill="#F6E4D0" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/><path d="M14 6.5l3.5 3.5" stroke="' + INK + '" stroke-width="2"/>',
    fill: '<path d="M4 11l7-7 8 8-7 7z" fill="#3FA9F5" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M4 11h15" stroke="' + INK + '" stroke-width="2"/><path d="M20 15c1.3 2 1.3 3.5 0 4.5c-1.3-1-1.3-2.5 0-4.5z" fill="#3FA9F5" stroke="' + INK + '" stroke-width="1.6"/>',
    line: '<path d="M5 19L19 5" stroke="' + INK + '" stroke-width="2.5" stroke-linecap="round"/>' +
      '<circle cx="5" cy="19" r="3" fill="#FF5A1F" stroke="' + INK + '" stroke-width="2"/><circle cx="19" cy="5" r="3" fill="#FF5A1F" stroke="' + INK + '" stroke-width="2"/>',
    mirror: '<path d="M12 3v18" stroke="#FF5A1F" stroke-width="2" stroke-dasharray="3 2"/>' +
      '<path d="M10 7L4 12l6 5z" fill="#8B6CF6" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M14 7l6 5-6 5z" fill="#ECE6FF" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>',
    select: '<rect x="3.5" y="3.5" width="13" height="13" fill="#ECE6FF" stroke="' + INK + '" stroke-width="2" stroke-dasharray="3 2"/>' +
      '<path d="M12 12l8 3-3 1.5L15.5 20z" fill="#FBF6EC" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>',
    eraser: '<path d="M4 15l9-9 7 7-6 6H9z" fill="#FF6FA3" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/><path d="M8 11l7 7" stroke="' + INK + '" stroke-width="2"/>',
    undo: '<path d="M9 6L4 11l5 5" fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M4 11h10a6 6 0 0 1 0 12h-3" fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round" transform="translate(0 -3)"/>',
    redo: '<path d="M15 6l5 5-5 5" fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M20 11H10a6 6 0 0 0 0 12h3" fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round" transform="translate(0 -3)"/>',
    ghost: '<path d="M5 20V10a7 7 0 0 1 14 0v10l-2.3-2-2.3 2-2.4-2-2.3 2-2.4-2z" fill="#DDF0FE" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>' +
      '<circle cx="9.5" cy="10.5" r="1.4" fill="' + INK + '"/><circle cx="14.5" cy="10.5" r="1.4" fill="' + INK + '"/>',
    copy: '<rect x="8" y="8" width="11" height="12" rx="2" fill="#FFF3CC" stroke="' + INK + '" stroke-width="2"/><rect x="4" y="4" width="11" height="12" rx="2" fill="#FBF6EC" stroke="' + INK + '" stroke-width="2"/>',
    paste: '<rect x="5" y="5" width="14" height="16" rx="2" fill="#F6E4D0" stroke="' + INK + '" stroke-width="2"/><rect x="9" y="3" width="6" height="4" rx="1" fill="#C9772B" stroke="' + INK + '" stroke-width="1.8"/><path d="M9 12h6M9 16h4" stroke="' + INK + '" stroke-width="1.8" stroke-linecap="round"/>'
  };

  function tool(name) {
    return '<svg class="pr-tool-ico" viewBox="0 0 24 24" aria-hidden="true">' + (TOOL_PATHS[name] || '') + '</svg>';
  }

  /** Gesture stickers for the Gym rail: a mouse with the active part lit. */
  function gesture(kind) {
    var lit = '#FF5A1F';
    var base = '#FBF6EC';
    var left = kind === 'tap' || kind === 'drag' || kind === 'line' ? lit : base;
    var right = kind === 'erase' ? '#8B6CF6' : base;
    var wheel = kind === 'zoom' ? lit : '#E6DBC6';
    var extra = '';
    if (kind === 'drag') {
      extra = '<path d="M30 30 C36 22 40 30 44 20" stroke="' + lit + '" stroke-width="3" fill="none" stroke-linecap="round" stroke-dasharray="3 3"/>';
    } else if (kind === 'line') {
      extra = '<rect x="27" y="4" width="17" height="11" rx="3" fill="#FFF3CC" stroke="' + INK + '" stroke-width="2"/>' +
        '<text x="35.5" y="12.5" text-anchor="middle" font-family="Andika, sans-serif" font-weight="700" font-size="7" fill="' + INK + '">Shift</text>';
    } else if (kind === 'zoom') {
      extra = '<path d="M38 10l4-4 4 4M38 26l4 4 4-4" stroke="' + lit + '" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>';
    } else if (kind === 'undo') {
      return '<svg class="pr-gest-ico" viewBox="0 0 48 40" aria-hidden="true">' +
        '<rect x="3" y="9" width="20" height="20" rx="4" fill="#FFF3CC" stroke="' + INK + '" stroke-width="2.2"/>' +
        '<text x="13" y="23" text-anchor="middle" font-family="Andika, sans-serif" font-weight="700" font-size="8" fill="' + INK + '">Ctrl</text>' +
        '<rect x="26" y="9" width="19" height="20" rx="4" fill="' + lit + '" stroke="' + INK + '" stroke-width="2.2"/>' +
        '<text x="35.5" y="24" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="12" fill="' + INK + '">Z</text></svg>';
    } else if (kind === 'tap') {
      extra = '<circle cx="38" cy="14" r="7" fill="none" stroke="#FFE066" stroke-width="2.4"/><circle cx="38" cy="14" r="2.5" fill="#FFE066"/>';
    }
    return '<svg class="pr-gest-ico" viewBox="0 0 48 40" aria-hidden="true">' +
      '<path d="M6 16 a10 10 0 0 1 20 0 v10 a10 10 0 0 1 -20 0 z" fill="#E6DBC6" stroke="' + INK + '" stroke-width="2.2"/>' +
      '<path d="M6 16 a10 10 0 0 1 10 -10 v10 z" fill="' + left + '" stroke="' + INK + '" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<path d="M26 16 a10 10 0 0 0 -10 -10 v10 z" fill="' + right + '" stroke="' + INK + '" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<rect x="14" y="9" width="4" height="7" rx="2" fill="' + wheel + '" stroke="' + INK + '" stroke-width="1.6"/>' +
      extra + '</svg>';
  }

  // ---------------------------------------------------------------------
  // World themes, drawn on the 240×136 console screen in the cart colours.

  function themeScene(id, colours, cls) {
    var c = colours || ['#2A2147', '#F6E4D0', '#C9772B', '#FFC233'];
    var g = c[0];
    var l = c[1];
    var a = c[2];
    var p = c[3];
    var body = '<rect width="240" height="136" fill="' + g + '"/>';
    var dots = scatter(18, 3, 240, 70);
    if (id === 'fynbos-neon') {
      dots.forEach(function(d) {
        body += '<circle cx="' + d[0] + '" cy="' + d[1] + '" r="1.2" fill="' + l + '" opacity=".6"/>';
      });
      body += '<path d="M0 108 C40 96 80 104 120 98 C160 92 200 102 240 96 V136 H0Z" fill="' + a + '" opacity=".55"/>' +
        '<path d="M0 120 C50 112 100 118 150 112 C190 108 220 114 240 110 V136 H0Z" fill="' + a + '"/>';
      [[44, 92, 1], [118, 80, 1.3], [196, 94, 1.1]].forEach(function(f) {
        var t = 'translate(' + f[0] + ' ' + f[1] + ') scale(' + f[2] + ')';
        body += '<g transform="' + t + '"><path d="M0 0 V34" stroke="' + a + '" stroke-width="3"/>' +
          '<path d="M0 24 C-10 18 -14 24 -16 30 C-8 30 -4 28 0 24Z M0 18 C10 12 14 18 16 24 C8 24 4 22 0 18Z" fill="' + a + '"/>' +
          '<path d="M-14 -2 L-8 -20 L-2 -6 L0 -24 L2 -6 L8 -20 L14 -2 C8 6 -8 6 -14 -2Z" fill="' + p + '"/>' +
          '<ellipse cx="0" cy="-4" rx="7" ry="5" fill="' + l + '"/></g>';
      });
    } else if (id === 'tidepool-coral') {
      body = '<rect width="240" height="136" fill="' + l + '"/>' +
        '<circle cx="190" cy="30" r="16" fill="' + p + '" opacity=".8"/>' +
        '<path d="M0 62 C20 56 40 68 60 62 C80 56 100 68 120 62 C140 56 160 68 180 62 C200 56 220 68 240 62 V136 H0Z" fill="' + a + '" opacity=".55"/>' +
        '<path d="M0 78 C20 72 40 84 60 78 C80 72 100 84 120 78 C140 72 160 84 180 78 C200 72 220 84 240 78 V136 H0Z" fill="' + a + '"/>' +
        '<path d="M0 136 V104 C18 92 40 96 56 104 C70 96 92 98 104 110 V136Z" fill="' + g + '"/>' +
        '<path d="M150 136 V112 C170 98 196 100 210 108 C222 100 236 102 240 106 V136Z" fill="' + g + '"/>' +
        '<path d="M178 104 l4 -10 l4 10 l10 1 l-8 6 l3 10 l-9 -6 l-9 6 l3 -10 l-8 -6z" fill="' + p + '"/>' +
        '<circle cx="74" cy="118" r="5" fill="' + p + '"/><circle cx="84" cy="122" r="3" fill="' + l + '"/>';
    } else if (id === 'rooftop-rain') {
      body += '<circle cx="40" cy="26" r="12" fill="' + l + '" opacity=".5"/>';
      [[0, 70, 46], [40, 54, 36], [70, 80, 50], [112, 46, 40], [148, 66, 44], [186, 58, 54]].forEach(function(b, i) {
        body += '<rect x="' + b[0] + '" y="' + b[1] + '" width="' + b[2] + '" height="' + (136 - b[1]) + '" fill="' + a + '" opacity="' + (i % 2 ? '.7' : '1') + '"/>';
        var y;
        var x;
        for (y = b[1] + 8; y < 128; y += 14) {
          for (x = b[0] + 6; x < b[0] + b[2] - 6; x += 12) {
            if ((x + y + i) % 3) {
              body += '<rect x="' + x + '" y="' + y + '" width="5" height="6" fill="' + p + '" opacity=".9"/>';
            }
          }
        }
      });
      body += '<rect x="118" y="30" width="20" height="16" fill="' + g + '"/><path d="M116 30 h24 l-12 -8z" fill="' + g + '"/>';
      scatter(40, 9, 240, 136).forEach(function(d) {
        body += '<path d="M' + d[0] + ' ' + d[1] + ' l-3 8" stroke="' + l + '" stroke-width="1.2" opacity=".55"/>';
      });
    } else if (id === 'space-veld') {
      dots.concat(scatter(20, 13, 240, 100)).forEach(function(d) {
        body += '<circle cx="' + d[0] + '" cy="' + d[1] + '" r="' + (d[2] > 0.8 ? 1.8 : 1) + '" fill="' + l + '"/>';
      });
      body += '<circle cx="170" cy="44" r="24" fill="' + a + '"/>' +
        '<ellipse cx="170" cy="46" rx="40" ry="8" fill="none" stroke="' + p + '" stroke-width="3"/>' +
        '<circle cx="162" cy="38" r="5" fill="' + l + '" opacity=".35"/>' +
        '<path d="M0 112 C40 102 90 108 130 104 C170 100 210 106 240 102 V136 H0Z" fill="' + a + '" opacity=".6"/>' +
        grass(110, 26, a, 5, 240) +
        '<path d="M40 30 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="' + p + '"/>';
    } else {
      body += '<rect y="70" width="240" height="66" fill="' + a + '" opacity=".35"/>' +
        '<circle cx="176" cy="74" r="22" fill="' + p + '"/>' +
        '<rect y="80" width="240" height="56" fill="' + g + '" opacity=".45"/>' +
        '<path d="M0 96 L40 90 L60 76 L92 76 L108 92 L150 96 L176 84 L210 84 L224 96 L240 98 V136 H0Z" fill="' + a + '"/>' +
        '<path d="M0 116 C60 108 120 116 180 110 C210 108 230 112 240 110 V136 H0Z" fill="' + g + '"/>';
      body += windpump(78, 78, 0.34, g);
      dots.forEach(function(d) {
        body += '<circle cx="' + d[0] + '" cy="' + n(d[1] * 0.8) + '" r="1" fill="' + l + '" opacity=".7"/>';
      });
    }
    return '<svg class="' + (cls || 'pr-theme-art') + '" viewBox="0 0 240 136" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      body + '</svg>';
  }

  /** A sprite as crisp SVG squares. grid holds palette slots 1..n. */
  function sprite(grid, w, h, palette, cls) {
    var rects = '';
    var i;
    for (i = 0; i < w * h; i++) {
      if (grid[i]) {
        rects += '<rect x="' + (i % w) + '" y="' + Math.floor(i / w) + '" width="1.02" height="1.02" fill="' +
          (palette[grid[i] - 1] || INK) + '"/>';
      }
    }
    return '<svg class="' + (cls || 'pr-sprite') + '" viewBox="0 0 ' + w + ' ' + h + '" shape-rendering="crispEdges" aria-hidden="true">' +
      rects + '</svg>';
  }

  /** Signal OS wallpaper: a calm paper-cut veld under a big moon. */
  function osWallpaper() {
    var w = 960;
    var h = 560;
    var svg = '<svg class="os-wall-art" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="xMidYMax slice" aria-hidden="true">' +
      '<rect width="' + w + '" height="' + h + '" fill="#2A2147"/>' +
      '<rect y="250" width="' + w + '" height="310" fill="#3A2F5E"/>' +
      '<rect y="330" width="' + w + '" height="30" fill="#8B6CF6" opacity=".25"/>';
    scatter(36, 23, w, 240).forEach(function(p) {
      svg += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="1.4" fill="#FBF6EC" opacity="' + n(0.2 + p[2] * 0.5) + '"/>';
    });
    svg += '<circle cx="740" cy="120" r="70" fill="#FFF3CC" opacity=".1"/><circle cx="740" cy="120" r="44" fill="#FFF3CC" opacity=".9"/>' +
      '<path d="M0 400 L120 380 L180 350 L260 350 L320 384 L480 396 L560 360 L640 358 L700 392 L960 404 V560 H0Z" fill="#241C35" opacity=".7"/>' +
      '<path d="M0 460 C200 430 380 452 560 440 C720 430 840 446 960 438 V560 H0Z" fill="#1B1530"/>' +
      '<path d="M40 500 H300 Q330 500 340 470 T400 440 H920" fill="none" stroke="#FF5A1F" stroke-width="4" stroke-linecap="round" opacity=".8"/>' +
      '<circle cx="920" cy="440" r="7" fill="#FF5A1F"/>';
    scatter(10, 51, w, 120).forEach(function(p) {
      svg += glowFly(p[0], n(380 + p[1]), 2.5, 0.8);
    });
    return svg + '</svg>';
  }

  root.ThinkaPrecisionArt = {
    veld: veld,
    firefly: firefly,
    jar: jar,
    tool: tool,
    gesture: gesture,
    themeScene: themeScene,
    sprite: sprite,
    osWallpaper: osWallpaper,
    windpump: windpump
  };
})(typeof window !== 'undefined' ? window : globalThis);
