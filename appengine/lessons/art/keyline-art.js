/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Signal & Paper illustrations for Week 3, Market Lane: the lane backdrop
 * (sun-tint sky, striped awnings, bunting, a minibus taxi), the stall
 * front with its hand-painted sign, cut-paper customers, tactile keycaps,
 * golf stickers, the Doc Lab target thumbnail and the Signal OS wallpaper.
 * World colours: Sun tint, Tidepool, Protea, Ember. Scenery has no
 * outline; anything touchable or important does.
 */
(function(root) {
  var INK = '#241C35';
  var PAPER = '#FBF6EC';
  var SUN = '#FFC233';
  var SUN_T = '#FFF3CC';
  var TIDE = '#14B8A6';
  var TIDE_T = '#D5F6F1';
  var PRO = '#FF6FA3';
  var PRO_T = '#FFE3EE';
  var EMBER = '#FF5A1F';
  var SKY = '#3FA9F5';
  var OCHRE = '#C9772B';
  var OCHRE_T = '#F6E4D0';
  var FYN = '#1FA463';
  var JAC = '#8B6CF6';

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

  /** A striped awning with a scalloped edge. Stripes alternate a and b. */
  function awning(x, y, w, h, a, b, outline) {
    var stripes = '';
    var count = Math.max(4, Math.round(w / 34));
    var sw = w / count;
    var stroke = outline ? ' stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"' : '';
    for (var i = 0; i < count; i++) {
      stripes += '<path d="M' + n(x + i * sw) + ' ' + y + ' h' + n(sw) + ' v' + h + ' a' + n(sw / 2) + ' ' + n(sw / 2.4) +
        ' 0 0 1 ' + n(-sw) + ' 0 z" fill="' + (i % 2 ? b : a) + '"' + stroke + '/>';
    }
    return stripes;
  }

  function bunting(x0, y0, x1, y1, sag, seed) {
    var colours = [PRO, SUN, TIDE, EMBER, SKY];
    var d = 'M' + x0 + ' ' + y0 + ' Q' + n((x0 + x1) / 2) + ' ' + (y0 + sag) + ' ' + x1 + ' ' + y1;
    var out = '<path d="' + d + '" fill="none" stroke="' + INK + '" stroke-width="1.5" opacity=".5"/>';
    var count = Math.round((x1 - x0) / 34);
    for (var i = 1; i < count; i++) {
      var t = i / count;
      var px = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * ((x0 + x1) / 2) + t * t * x1;
      var py = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * (y0 + sag) + t * t * y1;
      out += '<path d="M' + n(px - 9) + ' ' + n(py) + ' h18 l-9 16 z" fill="' + colours[(i + seed) % colours.length] + '"/>';
    }
    return out;
  }

  function taxi(x, y, s) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">' +
      '<path d="M0 40 V14 C0 6 6 0 14 0 H120 C134 0 144 10 150 24 L156 40 Z" fill="' + PAPER + '"/>' +
      '<rect x="0" y="30" width="158" height="22" rx="6" fill="' + PAPER + '"/>' +
      '<rect x="0" y="34" width="158" height="6" fill="' + TIDE + '"/>' +
      '<path d="M12 6 h28 v20 h-28z M48 6 h28 v20 h-28z M84 6 h28 v20 h-28z" fill="' + SKY + '" opacity=".55"/>' +
      '<path d="M120 6 h10 c8 0 14 8 16 20 h-26z" fill="' + SKY + '" opacity=".55"/>' +
      '<circle cx="34" cy="52" r="11" fill="' + INK + '" opacity=".8"/><circle cx="124" cy="52" r="11" fill="' + INK + '" opacity=".8"/>' +
      '<circle cx="34" cy="52" r="4" fill="' + SUN_T + '"/><circle cx="124" cy="52" r="4" fill="' + SUN_T + '"/></g>';
  }

  function crate(x, y, w, h, fill, letter) {
    return '<g transform="translate(' + x + ' ' + y + ')">' +
      '<rect width="' + w + '" height="' + h + '" fill="' + fill + '"/>' +
      '<path d="M0 ' + n(h / 3) + ' H' + w + ' M0 ' + n(h * 2 / 3) + ' H' + w + '" stroke="' + INK + '" stroke-width="2" opacity=".18"/>' +
      (letter ? '<text x="' + n(w / 2) + '" y="' + n(h * 0.68) + '" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" ' +
        'font-weight="800" font-size="' + n(h * 0.5) + '" fill="' + INK + '" opacity=".35">' + esc(letter) + '</text>' : '') + '</g>';
  }

  /** Market Lane, full-bleed behind the lesson (scenery only, no outlines). */
  function lane(mode) {
    var w = 1366;
    var h = 720;
    var dusk = mode === 'dusk';
    var sky = dusk ? '#FFE3D6' : SUN_T;
    var svg = '<svg class="kl-lane" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="xMidYMax slice" aria-hidden="true">' +
      '<rect width="' + w + '" height="' + h + '" fill="' + sky + '"/>' +
      '<rect y="150" width="' + w + '" height="60" fill="' + (dusk ? PRO_T : '#FFEFC2') + '"/>' +
      '<circle cx="1180" cy="120" r="86" fill="' + (dusk ? PRO : SUN) + '" opacity=".22"/>' +
      '<circle cx="1180" cy="120" r="54" fill="' + (dusk ? PRO : SUN) + '" opacity=".75"/>';
    // Koppies and the city line behind the lane.
    svg += '<path d="M0 300 L80 270 L150 236 L230 232 L300 268 L420 280 L520 246 L600 214 L700 210 L770 252 L900 270 ' +
      'L1010 240 L1080 206 L1180 202 L1250 240 L1366 256 V360 H0 Z" fill="' + OCHRE_T + '"/>';
    [[60, 236, 46, 70], [120, 210, 38, 96], [176, 250, 50, 56], [960, 226, 40, 80], [1010, 200, 34, 106], [1060, 244, 56, 62]].forEach(function(b) {
      svg += '<rect x="' + b[0] + '" y="' + b[1] + '" width="' + b[2] + '" height="' + b[3] + '" fill="' + (dusk ? '#E9C9C0' : '#EAD7B8') + '"/>';
    });
    // Stall row along the lane: back wall, awnings, posts.
    var stalls = [[0, 232, PRO], [232, 214, TIDE], [446, 236, EMBER], [682, 214, SUN], [896, 236, TIDE], [1132, 234, PRO]];
    stalls.forEach(function(st, i) {
      var x = st[0];
      var sw = st[1];
      var top = 300 + (i % 2) * 10;
      svg += '<rect x="' + (x + 8) + '" y="' + (top + 40) + '" width="' + (sw - 16) + '" height="' + (430 - top) + '" fill="' + (i % 2 ? '#F7E7C8' : '#F3DDBA') + '"/>' +
        '<rect x="' + (x + 24) + '" y="' + (top + 64) + '" width="' + (sw - 48) + '" height="80" fill="' + (dusk ? '#F6D2BD' : '#FCEFD4') + '"/>';
      scatter(7, 11 + i * 5, sw - 60, 30).forEach(function(p, k) {
        svg += '<circle cx="' + n(x + 34 + p[0]) + '" cy="' + n(top + 126 - p[1] * 0.4) + '" r="' + n(8 + p[2] * 5) + '" fill="' +
          [EMBER, SUN, FYN, PRO][k % 4] + '" opacity=".55"/>';
      });
      svg += awning(x + 4, top, sw - 8, 34, st[2], PAPER, false) +
        '<rect x="' + (x + 8) + '" y="' + (top + 34) + '" width="6" height="' + (430 - top) + '" fill="' + OCHRE + '" opacity=".45"/>' +
        '<rect x="' + (x + sw - 14) + '" y="' + (top + 34) + '" width="6" height="' + (430 - top) + '" fill="' + OCHRE + '" opacity=".45"/>';
    });
    svg += bunting(0, 292, 690, 300, 46, 0) + bunting(676, 296, 1366, 288, 44, 2);
    // Street lamps.
    [330, 1010].forEach(function(x) {
      svg += '<rect x="' + x + '" y="250" width="6" height="200" fill="' + INK + '" opacity=".35"/>' +
        '<path d="M' + (x - 12) + ' 250 h30 l-6 -16 h-18z" fill="' + INK + '" opacity=".4"/>' +
        '<circle cx="' + (x + 3) + '" cy="256" r="' + (dusk ? 24 : 10) + '" fill="' + SUN + '" opacity="' + (dusk ? '.35' : '.25') + '"/>';
    });
    // Pavement, kerb, road and the minibus taxi.
    svg += '<rect y="430" width="' + w + '" height="290" fill="' + OCHRE_T + '"/>' +
      '<rect y="430" width="' + w + '" height="10" fill="#EBCDAA"/>';
    for (var x = 0; x < w; x += 48) {
      svg += '<path d="M' + x + ' 470 h40 M' + (x + 22) + ' 510 h40 M' + x + ' 552 h40" stroke="#EBCDAA" stroke-width="3"/>';
    }
    svg += crate(70, 392, 70, 46, OCHRE, 'A') + crate(146, 404, 56, 34, SUN, 'k') + crate(1192, 394, 66, 44, OCHRE, 'J') +
      crate(1262, 406, 52, 32, TIDE, 'f');
    svg += '<rect y="600" width="' + w + '" height="120" fill="#E7D3B6"/>' +
      '<path d="M0 660 H' + w + '" stroke="' + PAPER + '" stroke-width="6" stroke-dasharray="40 30"/>' +
      taxi(1040, 590, 0.9);
    return svg + '</svg>';
  }

  /** The stall front: awning, a hand-painted sign with text, produce. */
  function stall(sign, opts) {
    var o = opts || {};
    var w = 640;
    var h = 250;
    var colour = o.colour || EMBER;
    var signText = esc(sign || 'MARKET LANE');
    var size = sign && sign.length > 14 ? (sign.length > 20 ? 22 : 28) : 34;
    var produce = '';
    var items = [[94, EMBER], [128, SUN], [162, FYN], [470, PRO], [506, SUN], [540, EMBER]];
    items.forEach(function(it, i) {
      produce += '<circle cx="' + it[0] + '" cy="' + (186 - (i % 2) * 6) + '" r="15" fill="' + it[1] + '" stroke="' + INK + '" stroke-width="2.5"/>' +
        '<path d="M' + (it[0] - 4) + ' ' + (172 - (i % 2) * 6) + ' q4 -6 9 -4" stroke="' + FYN + '" stroke-width="3" fill="none" stroke-linecap="round"/>';
    });
    // Bread loaves and a jar of rooibos in the middle.
    produce += '<rect x="226" y="172" width="58" height="26" rx="13" fill="#E9A15B" stroke="' + INK + '" stroke-width="2.5"/>' +
      '<path d="M240 178 l6 12 M254 178 l6 12 M268 178 l6 12" stroke="' + INK + '" stroke-width="2" opacity=".5"/>' +
      '<rect x="354" y="160" width="36" height="40" rx="6" fill="' + TIDE_T + '" stroke="' + INK + '" stroke-width="2.5"/>' +
      '<rect x="350" y="152" width="44" height="12" rx="4" fill="' + OCHRE + '" stroke="' + INK + '" stroke-width="2.5"/>' +
      '<rect x="360" y="172" width="24" height="14" rx="3" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="1.5"/>';
    return '<svg class="kl-stall-art" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true">' +
      // Posts and back.
      '<rect x="26" y="40" width="14" height="200" fill="' + OCHRE + '" stroke="' + INK + '" stroke-width="3"/>' +
      '<rect x="600" y="40" width="14" height="200" fill="' + OCHRE + '" stroke="' + INK + '" stroke-width="3"/>' +
      // Sign board.
      '<g class="kl-sign">' +
        '<rect x="160" y="2" width="320" height="56" rx="10" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="3.5"/>' +
        '<rect x="168" y="10" width="304" height="40" rx="6" fill="none" stroke="' + colour + '" stroke-width="2" stroke-dasharray="6 5"/>' +
        '<text x="320" y="' + (30 + size * 0.36) + '" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" ' +
          'font-size="' + size + '" fill="' + INK + '">' + signText + '</text>' +
      '</g>' +
      awning(14, 62, 612, 42, colour, PAPER, true) +
      // Counter.
      '<rect x="20" y="200" width="600" height="46" rx="6" fill="' + OCHRE_T + '" stroke="' + INK + '" stroke-width="3.5"/>' +
      '<path d="M20 214 H620" stroke="' + INK + '" stroke-width="2" opacity=".25"/>' +
      produce +
      (o.till ? '<g transform="translate(560 156)"><rect width="52" height="44" rx="6" fill="' + TIDE + '" stroke="' + INK + '" stroke-width="3"/>' +
        '<rect x="8" y="8" width="36" height="12" rx="2" fill="' + TIDE_T + '" stroke="' + INK + '" stroke-width="1.6"/>' +
        '<path d="M10 28 h6 M22 28 h6 M34 28 h6 M10 36 h6 M22 36 h6 M34 36 h6" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/></g>' : '') +
      '</svg>';
  }

  /** The vendor's side of the counter: wood top, produce crates, the till. */
  function counter() {
    var w = 700;
    var h = 84;
    var fruit = '';
    [[60, EMBER], [92, SUN], [124, EMBER], [76, FYN], [108, PRO]].forEach(function(f, i) {
      fruit += '<circle cx="' + f[0] + '" cy="' + (i < 3 ? 30 : 18) + '" r="14" fill="' + f[1] + '" stroke="' + INK + '" stroke-width="2.5"/>';
    });
    [[560, SUN], [592, FYN], [624, SUN], [576, PRO], [608, EMBER]].forEach(function(f, i) {
      fruit += '<circle cx="' + f[0] + '" cy="' + (i < 3 ? 30 : 18) + '" r="14" fill="' + f[1] + '" stroke="' + INK + '" stroke-width="2.5"/>';
    });
    return '<svg class="kl-counter-art" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="xMidYMax slice" aria-hidden="true">' +
      fruit +
      '<rect x="36" y="34" width="116" height="40" rx="4" fill="' + OCHRE + '" stroke="' + INK + '" stroke-width="3"/>' +
      '<rect x="536" y="34" width="116" height="40" rx="4" fill="' + OCHRE + '" stroke="' + INK + '" stroke-width="3"/>' +
      '<path d="M36 48 h116 M536 48 h116" stroke="' + INK + '" stroke-width="2" opacity=".3"/>' +
      '<rect x="226" y="12" width="64" height="30" rx="15" fill="#E9A15B" stroke="' + INK + '" stroke-width="2.5"/>' +
      '<path d="M240 18 l6 16 M254 18 l6 16 M268 18 l6 16" stroke="' + INK + '" stroke-width="2" opacity=".45"/>' +
      '<g transform="translate(404 2)"><rect width="66" height="44" rx="7" fill="' + TIDE + '" stroke="' + INK + '" stroke-width="3"/>' +
        '<rect x="9" y="7" width="48" height="13" rx="2" fill="' + TIDE_T + '" stroke="' + INK + '" stroke-width="1.8"/>' +
        '<path d="M12 28 h8 M28 28 h8 M44 28 h8 M12 36 h8 M28 36 h8 M44 36 h8" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/></g>' +
      '<rect x="0" y="44" width="' + w + '" height="40" fill="' + OCHRE_T + '" stroke="' + INK + '" stroke-width="3.5"/>' +
      '<path d="M0 58 H' + w + '" stroke="' + INK + '" stroke-width="2" opacity=".2"/>' +
      '<path d="M0 72 H' + w + '" stroke="' + OCHRE + '" stroke-width="2" opacity=".35"/></svg>';
  }

  var SKIN = ['#8D5524', '#C68642', '#E0AC69', '#F1C27D', '#5C3A21', '#A8714A'];
  var HAIR = [INK, '#3A2F5E', '#5C3A21', '#C9772B', '#241C35'];
  var TOPS = [TIDE, PRO, SKY, SUN, FYN, JAC, EMBER];

  /** A cut-paper customer. look seeds skin, hair, top and hat. */
  function customer(look, mood) {
    var l = Number(look) || 0;
    var skin = SKIN[l % SKIN.length];
    var hair = HAIR[Math.floor(l / 7) % HAIR.length];
    var top = TOPS[Math.floor(l / 3) % TOPS.length];
    var style = Math.floor(l / 11) % 4;
    var hat = Math.floor(l / 5) % 3 === 0;
    var m = mood || 'wait';
    var mouth = m === 'happy' ? '<path d="M50 62 q10 9 20 0" stroke="' + INK + '" stroke-width="3" fill="none" stroke-linecap="round"/>' :
        (m === 'leave' ? '<path d="M52 66 q8 -5 16 0" stroke="' + INK + '" stroke-width="3" fill="none" stroke-linecap="round"/>' :
            '<path d="M53 64 h14" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/>');
    var hairShape = [
      '<path d="M34 46 C32 22 50 14 62 16 C78 16 90 28 86 48 C80 36 70 30 60 30 C48 30 40 36 34 46Z" fill="' + hair + '"/>',
      '<circle cx="60" cy="30" r="22" fill="' + hair + '"/><circle cx="42" cy="38" r="12" fill="' + hair + '"/><circle cx="78" cy="38" r="12" fill="' + hair + '"/>',
      '<path d="M36 50 C30 18 90 18 84 50 L84 74 C80 66 80 52 76 44 C66 38 52 38 44 44 C40 52 40 66 36 74Z" fill="' + hair + '"/>',
      '<path d="M38 40 C40 22 80 20 82 40Z" fill="' + hair + '"/><circle cx="60" cy="16" r="9" fill="' + hair + '"/>'
    ][style];
    var hatShape = hat ? '<path d="M30 34 h60 l-6 -8 c-4 -14 -40 -14 -44 0z" fill="' + SUN + '" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M40 27 h40" stroke="' + EMBER + '" stroke-width="4"/>' : '';
    var arm = m === 'happy' ? '<path d="M86 104 C100 94 104 82 102 70" stroke="' + INK + '" stroke-width="15" fill="none" stroke-linecap="round"/>' +
        '<path d="M86 104 C100 94 104 82 102 70" stroke="' + skin + '" stroke-width="9" fill="none" stroke-linecap="round"/>' : '';
    return '<svg class="kl-cust-art" viewBox="0 0 120 170" aria-hidden="true">' +
      '<ellipse cx="60" cy="164" rx="34" ry="5" fill="' + INK + '" opacity=".15"/>' +
      '<path d="M26 166 C24 118 36 94 60 94 C84 94 96 118 94 166Z" fill="' + top + '" stroke="' + INK + '" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M48 96 l12 14 l12 -14" fill="none" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"/>' +
      arm +
      '<rect x="52" y="76" width="16" height="22" rx="6" fill="' + skin + '" stroke="' + INK + '" stroke-width="3"/>' +
      '<circle cx="60" cy="52" r="26" fill="' + skin + '" stroke="' + INK + '" stroke-width="3"/>' +
      hairShape +
      '<circle cx="50" cy="52" r="3.2" fill="' + INK + '"/><circle cx="70" cy="52" r="3.2" fill="' + INK + '"/>' +
      (m === 'happy' ? '<circle cx="44" cy="62" r="4" fill="' + PRO + '" opacity=".6"/><circle cx="76" cy="62" r="4" fill="' + PRO + '" opacity=".6"/>' : '') +
      mouth + hatShape + '</svg>';
  }

  /** The order bubble tail and patience clock are CSS; this is the clock icon. */
  function clock() {
    return '<svg class="kl-clock-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8.5" fill="' + PAPER +
      '" stroke="' + INK + '" stroke-width="2.2"/><path d="M12 8.5V13l3 2" stroke="' + INK + '" stroke-width="2.2" fill="none" stroke-linecap="round"/>' +
      '<path d="M9 2.5h6" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/></svg>';
  }

  // ---------------------------------------------------------------------
  // Keycaps.

  var LABELS = {Backspace: '⌫ Back', Tab: 'Tab', Caps: 'Caps', Enter: 'Enter ⏎', ShiftL: '⇧ Shift', ShiftR: '⇧ Shift',
    Ctrl: 'Ctrl', Space: '', ArrowLeft: '←', ArrowUp: '↑', ArrowDown: '↓', ArrowRight: '→', Home: 'Home', End: 'End'};

  /**
   * The on-screen keyboard as tactile paper keycaps. opts.fingers tints
   * keys by finger zone; opts.nav shows the bottom row (Ctrl, arrows).
   */
  function keyboard(opts) {
    var o = opts || {};
    var B = root.KeylineBank;
    var rows = B.ROWS.slice(0, o.nav === false ? 4 : 5);
    return '<div class="kl-kb' + (o.fingers ? ' has-fingers' : '') + '" data-critical aria-hidden="true">' + rows.map(function(row, r) {
      return '<div class="kl-kb-row kl-kb-row--' + r + '">' + row.map(function(k) {
        var base = k[0];
        var wide = k[2] || 1;
        var label = LABELS[base] != null ? LABELS[base] : base.toUpperCase();
        var shiftLabel = k[1] && !/[a-z]/.test(base) ? '<small>' + esc(k[1]) + '</small>' : '';
        var finger = B.fingerOf(base);
        var bump = base === 'f' || base === 'j' ? '<i class="kl-bump"></i>' : '';
        return '<span class="kl-key' + (LABELS[base] != null ? ' kl-key--mod' : '') + (B.HOME_ROW.indexOf(base) !== -1 ? ' is-home' : '') +
          '" data-key="' + esc(base) + '" data-finger="' + finger + '" style="--w:' + wide + '">' +
          shiftLabel + '<b>' + esc(label) + '</b>' + bump + '</span>';
      }).join('') + '</div>';
    }).join('') + (o.cover ? '<div class="kl-cover" id="klCover"><span>No peeking</span>' + coverArt() + '</div>' : '') + '</div>';
  }

  function coverArt() {
    return '<svg viewBox="0 0 120 60" aria-hidden="true"><rect x="6" y="10" width="108" height="40" rx="8" fill="' + SUN + '" stroke="' + INK + '" stroke-width="3"/>' +
      '<circle cx="38" cy="30" r="9" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.5"/><circle cx="82" cy="30" r="9" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2.5"/>' +
      '<path d="M28 22 l20 16 M92 22 l-20 16" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/></svg>';
  }

  /** Small inline keycap sequence for task cards: ['Ctrl', '→']. */
  function caps(list) {
    return '<span class="kl-caps">' + list.map(function(k) {
      return '<kbd>' + esc(k) + '</kbd>';
    }).join('<i>+</i>') + '</span>';
  }

  // ---------------------------------------------------------------------
  // Golf.

  function flag(colour) {
    return '<svg class="kl-flag-art" viewBox="0 0 64 64" aria-hidden="true">' +
      '<ellipse cx="32" cy="54" rx="26" ry="7" fill="' + FYN + '" stroke="' + INK + '" stroke-width="2.5"/>' +
      '<ellipse cx="32" cy="54" rx="6" ry="2.4" fill="' + INK + '"/>' +
      '<path d="M32 54 V8" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M32 9 L54 16 L32 24 Z" fill="' + (colour || EMBER) + '" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<circle cx="18" cy="50" r="4" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="2"/></svg>';
  }

  var BADGE = {eagle: [SUN, 'Eagle'], birdie: [FYN, 'Birdie'], par: [SKY, 'Par'], bogey: [JAC, 'Bogey'],
    'double bogey': [JAC, 'Bogey+']};

  function badge(name) {
    var b = BADGE[name] || BADGE.par;
    return '<svg class="kl-badge-art" viewBox="0 0 72 40" aria-hidden="true">' +
      '<rect x="3" y="3" width="66" height="32" rx="16" fill="' + b[0] + '" stroke="' + INK + '" stroke-width="3"/>' +
      '<text x="36" y="25" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="15" fill="' +
        INK + '">' + b[1] + '</text></svg>';
  }

  // ---------------------------------------------------------------------
  // Doc Lab.

  /** The target thumbnail: what the formatted brief should look like. */
  function docThumb(spec) {
    var y = 14;
    var out = '';
    function bar(x, w, h, fill, extra) {
      out += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="1.5" fill="' + fill + '"' + (extra || '') + '/>';
    }
    bar(40, 80, 9, INK);
    y += 15;
    bar(56, 48, 4, '#8E86A0', ' transform="skewX(-14)" transform-origin="80 0"');
    y += 12;
    var sec = spec && spec.sections ? spec.sections : ['How to play', 'Controls', 'Cast'];
    sec.forEach(function(name, i) {
      if (name === 'Credits') {
        out += '<path d="M14 ' + y + ' H146" stroke="' + EMBER + '" stroke-width="1.6" stroke-dasharray="4 3"/>';
        y += 8;
      }
      bar(14, 54, 6, TIDE);
      y += 10;
      if (i === 0) {
        [0, 1, 2].forEach(function(k) {
          out += '<text x="16" y="' + (y + 4) + '" font-family="JetBrains Mono, monospace" font-size="5" fill="' + INK + '">' + (k + 1) + '.</text>';
          bar(26, 96 - k * 12, 3.5, '#5B5170');
          y += 7;
        });
      } else if (i === 1) {
        [0, 1].forEach(function(k) {
          out += '<circle cx="18" cy="' + (y + 2) + '" r="1.8" fill="' + INK + '"/>';
          bar(26, 88 - k * 16, 3.5, '#5B5170');
          y += 7;
        });
      } else {
        bar(14, 30, 3.5, INK);
        bar(48, 40, 3.5, '#5B5170');
        y += 7;
        bar(14, 22, 3.5, '#5B5170');
        out += '<rect x="40" y="' + y + '" width="32" height="3.5" fill="#5B5170"/><path d="M40 ' + (y + 5.5) + ' h32" stroke="' + INK + '" stroke-width="1"/>';
        bar(76, 56, 3.5, '#5B5170');
        y += 9;
      }
      y += 4;
    });
    var hgt = Math.max(150, y + 8);
    return '<svg class="kl-thumb-art" viewBox="0 0 160 ' + hgt + '" aria-hidden="true">' +
      '<rect x="2" y="2" width="156" height="' + (hgt - 4) + '" rx="4" fill="#FFFFFF" stroke="' + INK + '" stroke-width="2.5"/>' + out + '</svg>';
  }

  var DOC_ICONS = {
    left: '<path d="M4 6h16M4 10h10M4 14h16M4 18h10" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>',
    center: '<path d="M4 6h16M7 10h10M4 14h16M7 18h10" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>',
    right: '<path d="M4 6h16M10 10h10M4 14h16M10 18h10" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>',
    bullets: '<circle cx="5" cy="7" r="1.8" fill="' + INK + '"/><circle cx="5" cy="12" r="1.8" fill="' + INK + '"/><circle cx="5" cy="17" r="1.8" fill="' + INK + '"/>' +
      '<path d="M10 7h10M10 12h10M10 17h10" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>',
    numbers: '<text x="2" y="9" font-size="6.5" font-family="JetBrains Mono, monospace" font-weight="700" fill="' + INK + '">1</text>' +
      '<text x="2" y="14.5" font-size="6.5" font-family="JetBrains Mono, monospace" font-weight="700" fill="' + INK + '">2</text>' +
      '<text x="2" y="20" font-size="6.5" font-family="JetBrains Mono, monospace" font-weight="700" fill="' + INK + '">3</text>' +
      '<path d="M10 7h10M10 12h10M10 17h10" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>',
    find: '<circle cx="10" cy="10" r="5.5" fill="' + SUN_T + '" stroke="' + INK + '" stroke-width="2"/><path d="M14 14l5 5" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/>',
    pagebreak: '<path d="M5 3v6h14V3M5 21v-6h14v6" fill="none" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/><path d="M3 12h18" stroke="' + EMBER + '" stroke-width="2" stroke-dasharray="3 2"/>',
    save: '<path d="M4 4h13l3 3v13H4z" fill="' + SKY + '" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/><rect x="8" y="4" width="8" height="5" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="1.6"/><rect x="7" y="13" width="10" height="7" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="1.6"/>'
  };

  function docIcon(name) {
    return '<svg class="kl-doc-ico" viewBox="0 0 24 24" aria-hidden="true">' + (DOC_ICONS[name] || '') + '</svg>';
  }

  /** Signal OS wallpaper for Studio Crew: Market Lane at dusk, stalls shut. */
  function osWallpaper() {
    var w = 960;
    var h = 560;
    var svg = '<svg class="os-wall-art" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="xMidYMax slice" aria-hidden="true">' +
      '<rect width="' + w + '" height="' + h + '" fill="#2A2147"/>' +
      '<rect y="200" width="' + w + '" height="80" fill="#3A2F5E"/>' +
      '<circle cx="760" cy="110" r="60" fill="' + PRO + '" opacity=".16"/><circle cx="760" cy="110" r="38" fill="' + PRO + '" opacity=".55"/>';
    scatter(30, 31, w, 180).forEach(function(p) {
      svg += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="1.3" fill="' + PAPER + '" opacity="' + n(0.2 + p[2] * 0.5) + '"/>';
    });
    [[0, 180, PRO], [180, 170, TIDE], [350, 190, EMBER], [540, 170, SUN], [710, 250, TIDE]].forEach(function(s, i) {
      svg += '<rect x="' + (s[0] + 6) + '" y="292" width="' + (s[1] - 12) + '" height="180" fill="#241C35" opacity=".75"/>' +
        '<g opacity=".55">' + awning(s[0] + 2, 262, s[1] - 4, 30, s[2], '#3A2F5E', false) + '</g>' +
        '<rect x="' + (s[0] + 30) + '" y="330" width="' + (s[1] - 60) + '" height="50" fill="' + SUN + '" opacity="' + (i % 2 ? '.18' : '.1') + '"/>';
    });
    svg += bunting(0, 252, 960, 248, 40, 1).replace(/opacity="\.5"/, 'opacity=".25"') +
      '<rect y="472" width="' + w + '" height="88" fill="#1B1530"/>' +
      '<path d="M40 512 H300 Q330 512 340 490 T400 470 H920" fill="none" stroke="' + EMBER + '" stroke-width="4" stroke-linecap="round" opacity=".8"/>' +
      '<circle cx="920" cy="470" r="7" fill="' + EMBER + '"/>';
    return svg + '</svg>';
  }

  /** The cart's title screen in its own palette (W2 theme scene + sprites). */
  function titleScreen(themeId, colours, title, tagline, sprites) {
    var P = root.ThinkaPrecisionArt;
    var c = colours || ['#2A2147', '#F6E4D0', '#C9772B', '#FFC233'];
    var bg = P ? P.themeScene(themeId, c, 'kl-ts-bg') : '';
    var cast = (sprites || []).map(function(s) {
      return '<span class="kl-ts-sprite kl-ts-sprite--' + s.slot + '">' + (P ? P.sprite(s.grid, s.w, s.h, c, 'kl-ts-px') : '') + '</span>';
    }).join('');
    return '<div class="kl-ts" style="--ts-ground:' + c[0] + ';--ts-light:' + c[1] + ';--ts-accent:' + c[2] + ';--ts-pop:' + c[3] + '">' +
      '<div class="kl-ts-art">' + bg + '</div>' +
      '<div class="kl-ts-text"><b class="kl-ts-title">' + esc(title || 'Your game') + '</b>' +
        '<span class="kl-ts-tag">' + esc(tagline || '') + '</span></div>' +
      '<div class="kl-ts-cast">' + cast + '</div>' +
      '<span class="kl-ts-press">Press ' + esc((sprites && sprites.actionLabel) || 'Space') + '</span></div>';
  }

  root.ThinkaKeylineArt = {
    lane: lane,
    stall: stall,
    counter: counter,
    customer: customer,
    clock: clock,
    keyboard: keyboard,
    caps: caps,
    flag: flag,
    badge: badge,
    docThumb: docThumb,
    docIcon: docIcon,
    osWallpaper: osWallpaper,
    titleScreen: titleScreen,
    awning: awning
  };
})(typeof window !== 'undefined' ? window : globalThis);
