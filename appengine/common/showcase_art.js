/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * ThinkaShowcaseArt: draws a Grades 1–3 showcase piece (thinkaShowcase_t1)
 * as SVG from its data, so the lesson, the hub and the printed parent
 * report all show the same picture, sharp at any size.
 * term1-2027-plan.md §(f2.3).
 *
 * A piece is {v: 1, kind: 'scene' | 'story' | 'turtle', title, world,
 * colours: [4], data, thumb, at, week: 8}:
 *  · scene:  data.stamps = [[stampId, x, y, scale, colourIndex], …] on a
 *            320×200 world backdrop (Karoo Trails, Fynbos Garden or
 *            Tidepool Coast).
 *  · story:  data.panels = 3 × {world, stamps, caption}: beginning,
 *            middle and end.
 *  · turtle: data.sky ('night' | 'paper'), data.strokes = [{d, c}] (the
 *            pen path of each repeat drawing) and data.shapes (the repeat
 *            blocks that drew them).
 * Signal & Paper: flat paper layers, ink outlines on the things you
 * placed, no gradients.
 */
(function(root) {
  var INK = '#241C35';
  var PAPER = '#FBF6EC';
  var W = 320;
  var H = 200;
  var MAX_BYTES = 16 * 1024;
  var MAX_THUMB = 6 * 1024;
  var MAX_PATH = 8 * 1024;

  var WORLDS = {
    karoo: {label: 'Karoo Trails', colours: ['#FF5A1F', '#FFC233', '#C9772B', '#8B6CF6'],
      stamps: ['sun', 'cloud', 'koppie', 'aloe', 'windpump', 'rock', 'bird', 'bush', 'tree', 'butterfly', 'star', 'bot']},
    fynbos: {label: 'Fynbos Garden', colours: ['#FF6FA3', '#1FA463', '#FFC233', '#8B6CF6'],
      stamps: ['sun', 'cloud', 'protea', 'daisy', 'bush', 'tree', 'bee', 'butterfly', 'bird', 'rock', 'star', 'bot']},
    coast: {label: 'Tidepool Coast', colours: ['#14B8A6', '#3FA9F5', '#FF5A1F', '#FFC233'],
      stamps: ['sun', 'cloud', 'lighthouse', 'boat', 'fish', 'crab', 'shell', 'seastar', 'rock', 'bird', 'kite', 'bot']}
  };
  var WORLD_IDS = ['karoo', 'fynbos', 'coast'];
  var ARROWS = ['arrow-up', 'arrow-right', 'arrow-down', 'arrow-left'];

  var LABELS = {
    sun: 'Sun', cloud: 'Cloud', koppie: 'Koppie', aloe: 'Aloe', windpump: 'Windpump', rock: 'Rock', bird: 'Bird', bush: 'Bush', tree: 'Tree',
    butterfly: 'Butterfly', star: 'Star', bot: 'Thinka Bot', protea: 'Protea', daisy: 'Daisy', bee: 'Bee', lighthouse: 'Lighthouse', boat: 'Boat',
    fish: 'Fish', crab: 'Crab', shell: 'Shell', seastar: 'Sea star', kite: 'Kite',
    'arrow-up': 'Arrow up', 'arrow-right': 'Arrow right', 'arrow-down': 'Arrow down', 'arrow-left': 'Arrow left'
  };

  function n(v) {
    return Math.round(v * 10) / 10;
  }

  function esc(text) {
    return String(text == null ? '' : text).replace(/[&<>"]/g, function(ch) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[ch];
    });
  }

  function world(id) {
    return WORLDS[id] || WORLDS.karoo;
  }

  // ---------------------------------------------------------------------
  // Backdrops, 320×200.

  function backdrop(id, sky) {
    if (sky === 'night') {
      var stars = '';
      for (var i = 0; i < 40; i++) {
        var x = (i * 73) % 317;
        var y = (i * 41) % 140;
        stars += '<circle cx="' + x + '" cy="' + y + '" r="' + (i % 5 === 0 ? 1.4 : 0.8) + '" fill="' + PAPER + '" opacity=".7"/>';
      }
      return '<rect width="320" height="200" fill="#1B1530"/>' + stars +
        '<path d="M0 170 Q80 150 160 162 T320 156 V200 H0Z" fill="#2A2147"/>';
    }
    if (id === 'fynbos') {
      return '<rect width="320" height="200" fill="#DAF5E6"/>' +
        '<path d="M0 120 Q70 90 150 108 T320 100 V200 H0Z" fill="#9FD9B6"/>' +
        '<path d="M0 150 Q90 130 180 146 T320 140 V200 H0Z" fill="#1FA463" opacity=".55"/>' +
        '<path d="M0 176 Q100 166 200 174 T320 170 V200 H0Z" fill="#178A52" opacity=".55"/>';
    }
    if (id === 'coast') {
      return '<rect width="320" height="200" fill="#DDF0FE"/>' +
        '<rect y="104" width="320" height="60" fill="#7CC7E8"/>' +
        '<path d="M0 118 q20 -6 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0" fill="none" stroke="#FBF6EC" stroke-width="2" opacity=".7"/>' +
        '<path d="M0 156 Q90 146 180 154 T320 150 V200 H0Z" fill="#F3E3C4"/>' +
        '<path d="M0 178 Q110 170 220 176 T320 174 V200 H0Z" fill="#EBD5AE"/>';
    }
    return '<rect width="320" height="200" fill="#FFF3CC"/>' +
      '<path d="M0 122 Q40 92 84 112 Q120 80 168 108 Q220 86 260 110 Q290 96 320 106 V200 H0Z" fill="#E9C9A6"/>' +
      '<path d="M0 150 Q100 134 200 146 T320 142 V200 H0Z" fill="#F6E4D0"/>' +
      '<path d="M0 176 Q120 168 240 176 T320 172 V200 H0Z" fill="#EBD5AE"/>';
  }

  // ---------------------------------------------------------------------
  // Stamps, drawn in a box centred on (0, 0), about 40 units across.

  function stampSvg(id, c) {
    var o = ' stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"';
    switch (id) {
      case 'sun':
        var rays = '';
        for (var i = 0; i < 8; i++) {
          rays += '<rect x="-2" y="-21" width="4" height="8" rx="2" fill="' + c + '" transform="rotate(' + i * 45 + ')"/>';
        }
        return rays + '<circle r="11" fill="' + c + '"' + o + '/>';
      case 'cloud':
        return '<path d="M-16 6 a8 8 0 0 1 4 -14 a10 10 0 0 1 18 -2 a8 8 0 0 1 10 12 z" fill="' + PAPER + '"' + o + '/><circle cx="12" cy="8" r="2" fill="' + c + '"/>';
      case 'koppie':
        return '<path d="M-22 12 Q-14 -14 0 -12 Q12 -16 22 12 Z" fill="' + c + '"' + o + '/><circle cx="-4" cy="-4" r="3" fill="' + INK + '" opacity=".25"/>';
      case 'aloe':
        return '<path d="M0 14 L-12 -6 M0 14 L-5 -14 M0 14 L5 -14 M0 14 L12 -6" stroke="#1FA463" stroke-width="5" stroke-linecap="round"/>' +
          '<path d="M0 -2 V-20" stroke="' + INK + '" stroke-width="2"/><rect x="-3" y="-26" width="6" height="10" rx="3" fill="' + c + '"' + o + '/>';
      case 'windpump':
        return '<path d="M-8 18 L-2 -8 H2 L8 18" fill="none" stroke="' + INK + '" stroke-width="2.4"/>' +
          '<g transform="translate(0 -10)">' + [0, 60, 120, 180, 240, 300].map(function(a) {
            return '<rect x="-2" y="-14" width="4" height="12" fill="' + c + '" stroke="' + INK + '" stroke-width="1.2" transform="rotate(' + a + ')"/>';
          }).join('') + '<circle r="3" fill="' + PAPER + '"' + o + '/></g>';
      case 'rock':
        return '<path d="M-16 10 Q-16 -6 -4 -8 Q10 -12 16 4 Q18 10 12 12 H-12 Q-16 12 -16 10Z" fill="' + c + '"' + o + '/>';
      case 'bird':
        return '<path d="M-16 -2 Q-8 -12 0 -2 Q8 -12 16 -2" fill="none" stroke="' + c + '" stroke-width="4" stroke-linecap="round"/>' +
          '<path d="M-16 -2 Q-8 -12 0 -2 Q8 -12 16 -2" fill="none" stroke="' + INK + '" stroke-width="1.2"/>';
      case 'bush':
        return '<circle cx="-8" cy="4" r="9" fill="' + c + '"' + o + '/><circle cx="8" cy="4" r="9" fill="' + c + '"' + o + '/><circle cx="0" cy="-4" r="10" fill="' + c + '"' + o + '/>';
      case 'tree':
        return '<rect x="-3" y="2" width="6" height="16" fill="#C9772B"' + o + '/><circle cy="-6" r="14" fill="' + c + '"' + o + '/>';
      case 'butterfly':
        return '<path d="M0 0 Q-16 -18 -16 -2 Q-16 10 0 2 Q16 10 16 -2 Q16 -18 0 0Z" fill="' + c + '"' + o + '/><path d="M0 -8 V8" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/>';
      case 'star':
      case 'seastar':
        var pts = [];
        for (var k = 0; k < 10; k++) {
          var r = k % 2 ? 7 : 16;
          var a = Math.PI / 5 * k - Math.PI / 2;
          pts.push(n(Math.cos(a) * r) + ',' + n(Math.sin(a) * r));
        }
        return '<polygon points="' + pts.join(' ') + '" fill="' + c + '"' + o + '/>' + (id === 'seastar' ? '<circle r="2.5" fill="' + PAPER + '"/>' : '');
      case 'protea':
        return '<path d="M0 18 V4" stroke="#1FA463" stroke-width="4"/><path d="M-12 4 Q-14 -14 0 -18 Q14 -14 12 4 Q0 10 -12 4Z" fill="' + c + '"' + o + '/>' +
          '<path d="M-6 0 L-4 -12 M0 2 V-14 M6 0 L4 -12" stroke="' + INK + '" stroke-width="1.4" opacity=".5"/>';
      case 'daisy':
        var pet = '';
        for (var p = 0; p < 8; p++) {
          pet += '<ellipse cy="-9" rx="4" ry="8" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="1.4" transform="rotate(' + p * 45 + ')"/>';
        }
        return '<path d="M0 12 V20" stroke="#1FA463" stroke-width="3"/>' + pet + '<circle r="5" fill="' + c + '"' + o + '/>';
      case 'bee':
        return '<ellipse cx="-4" cy="-10" rx="6" ry="5" fill="' + PAPER + '"' + o + '/><ellipse cx="4" cy="-10" rx="6" ry="5" fill="' + PAPER + '"' + o + '/>' +
          '<ellipse rx="12" ry="8" fill="' + c + '"' + o + '/><path d="M-3 -7 V7 M4 -7 V7" stroke="' + INK + '" stroke-width="3"/>';
      case 'lighthouse':
        return '<path d="M-8 20 L-5 -14 H5 L8 20Z" fill="' + PAPER + '"' + o + '/><path d="M-7 8 H7 M-6 -2 H6" stroke="' + c + '" stroke-width="5"/>' +
          '<rect x="-6" y="-22" width="12" height="8" rx="2" fill="#FFC233"' + o + '/>';
      case 'boat':
        return '<path d="M-18 6 H18 L12 14 H-12Z" fill="' + c + '"' + o + '/><path d="M0 6 V-18 L14 2Z" fill="' + PAPER + '"' + o + '/>';
      case 'fish':
        return '<path d="M-14 0 Q0 -12 12 0 Q0 12 -14 0Z M12 0 L20 -8 V8Z" fill="' + c + '"' + o + '/><circle cx="-6" cy="-2" r="2" fill="' + INK + '"/>';
      case 'crab':
        return '<ellipse cy="4" rx="13" ry="8" fill="' + c + '"' + o + '/><path d="M-10 0 L-16 -10 M10 0 L16 -10" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/>' +
          '<circle cx="-16" cy="-12" r="4" fill="' + c + '"' + o + '/><circle cx="16" cy="-12" r="4" fill="' + c + '"' + o + '/>';
      case 'shell':
        return '<path d="M-14 8 Q-14 -14 0 -14 Q14 -14 14 8 Z" fill="' + c + '"' + o + '/><path d="M0 8 V-12 M-7 8 L-4 -11 M7 8 L4 -11" stroke="' + INK + '" stroke-width="1.4" opacity=".55"/>';
      case 'kite':
        return '<path d="M0 -18 L12 0 L0 14 L-12 0Z" fill="' + c + '"' + o + '/><path d="M0 14 q4 6 0 10 q-4 4 2 8" fill="none" stroke="' + INK + '" stroke-width="1.6"/>';
      case 'bot':
        return '<rect x="-12" y="-14" width="24" height="20" rx="7" fill="' + PAPER + '"' + o + '/><circle cx="-5" cy="-5" r="2.6" fill="' + INK + '"/><circle cx="5" cy="-5" r="2.6" fill="' + INK + '"/>' +
          '<rect x="-9" y="6" width="18" height="12" rx="4" fill="' + c + '"' + o + '/><path d="M0 -14 V-20" stroke="' + INK + '" stroke-width="2"/><circle cy="-21" r="2.6" fill="#FF5A1F"/>';
      case 'arrow-up':
      case 'arrow-right':
      case 'arrow-down':
      case 'arrow-left':
        var rot = {'arrow-up': -90, 'arrow-right': 0, 'arrow-down': 90, 'arrow-left': 180}[id];
        return '<g transform="rotate(' + rot + ')"><path d="M-12 -5 H2 V-11 L14 0 L2 11 V5 H-12Z" fill="' + c + '"' + o + '/></g>';
    }
    return '<circle r="10" fill="' + c + '"' + o + '/>';
  }

  function placed(s, colours) {
    var id = String(s[0]);
    var x = Number(s[1]) || 0;
    var y = Number(s[2]) || 0;
    var sc = Math.max(0.5, Math.min(2.2, Number(s[3]) || 1));
    var c = colours[(Number(s[4]) || 0) % 4] || '#FF5A1F';
    return '<g transform="translate(' + n(x) + ' ' + n(y) + ') scale(' + sc + ')">' + stampSvg(id, c) + '</g>';
  }

  function sceneBody(worldId, stamps, colours, sky) {
    return backdrop(worldId, sky) + (stamps || []).map(function(s) { return placed(s, colours); }).join('');
  }

  // ---------------------------------------------------------------------
  // Turtle drawings: repeat N [forward L, turn A] from a start point.

  var SHAPES = {
    star: {label: 'Star', turn: function(times) { return 180 - 180 / times; }, odd: true},
    flower: {label: 'Flower', petal: true},
    polygon: {label: 'Shape', turn: function(times) { return 360 / times; }},
    spiral: {label: 'Spiral', spiral: true},
    waves: {label: 'Waves', waves: true}
  };

  /** The repeat block a shape is drawn by, in words a Grade 3 reads. */
  function shapeBlock(shape, times, size) {
    var s = SHAPES[shape] || SHAPES.star;
    if (s.petal) {
      return 'repeat ' + times + ' [ petal ' + size + ', turn ' + Math.round(360 / times) + ' ]';
    }
    if (s.spiral) {
      return 'repeat ' + times * 3 + ' [ forward a bit more, turn 90 ]';
    }
    if (s.waves) {
      return 'repeat ' + times + ' [ hump ' + size + ' ]';
    }
    return 'repeat ' + times + ' [ forward ' + size + ', turn ' + Math.round(s.turn(times)) + ' ]';
  }

  /** The pen path (integer coordinates, so the data stays small). */
  function turtlePath(shape, times, size, x, y) {
    var t = Math.max(3, Math.min(12, Number(times) || 5));
    var L = Math.max(10, Math.min(70, Number(size) || 30));
    var px = Number(x) || 160;
    var py = Number(y) || 100;
    var heading = -90;
    var pts = [];
    var s = SHAPES[shape] || SHAPES.star;
    function fwd(d) {
      px += Math.cos(heading * Math.PI / 180) * d;
      py += Math.sin(heading * Math.PI / 180) * d;
      pts.push(Math.round(px) + ' ' + Math.round(py));
    }
    if (s.petal) {
      var cx = px;
      var cy = py;
      var out = '';
      for (var i = 0; i < t; i++) {
        var a = (360 / t) * i - 90;
        var tx = Math.round(cx + Math.cos(a * Math.PI / 180) * L);
        var ty = Math.round(cy + Math.sin(a * Math.PI / 180) * L);
        out += 'M' + Math.round(cx) + ' ' + Math.round(cy) + 'Q' + Math.round(cx + Math.cos((a - 24) * Math.PI / 180) * L * 0.7) + ' ' +
          Math.round(cy + Math.sin((a - 24) * Math.PI / 180) * L * 0.7) + ' ' + tx + ' ' + ty + 'Q' +
          Math.round(cx + Math.cos((a + 24) * Math.PI / 180) * L * 0.7) + ' ' + Math.round(cy + Math.sin((a + 24) * Math.PI / 180) * L * 0.7) + ' ' +
          Math.round(cx) + ' ' + Math.round(cy);
      }
      return out;
    }
    if (s.waves) {
      var d = 'M' + Math.round(px - t * L / 4) + ' ' + Math.round(py);
      for (var w = 0; w < t; w++) {
        d += 'q' + Math.round(L / 4) + ' ' + Math.round(-L / 3) + ' ' + Math.round(L / 2) + ' 0';
      }
      return d;
    }
    if (s.spiral) {
      pts.push(Math.round(px) + ' ' + Math.round(py));
      for (var k = 1; k <= t * 3; k++) {
        fwd(k * L / (t * 2));
        heading += 90;
      }
      return 'M' + pts.join('L');
    }
    // A polygon or a star, centred on (x, y).
    var turn = s.turn(t);
    var probe = [];
    var hx = 0;
    var hy = 0;
    var h = -90;
    for (var j = 0; j < t; j++) {
      hx += Math.cos(h * Math.PI / 180) * L;
      hy += Math.sin(h * Math.PI / 180) * L;
      probe.push([hx, hy]);
      h += turn;
    }
    var mx = probe.reduce(function(a2, p) { return a2 + p[0]; }, 0) / t;
    var my = probe.reduce(function(a2, p) { return a2 + p[1]; }, 0) / t;
    px = Number(x) - mx;
    py = Number(y) - my;
    pts.push(Math.round(px) + ' ' + Math.round(py));
    for (var q = 0; q < t; q++) {
      fwd(L);
      heading += turn;
    }
    return 'M' + pts.join('L') + 'Z';
  }

  function turtleBody(piece) {
    var d = piece.data || {};
    var cols = piece.colours || world('karoo').colours;
    return backdrop('karoo', d.sky === 'paper' ? 'paper' : 'night') + (d.sky === 'paper' ? '' : '') +
      (d.strokes || []).map(function(s) {
        var c = cols[(Number(s.c) || 0) % 4];
        return '<path d="' + esc(String(s.d || '').replace(/[^MLQqZ0-9 .-]/g, '')) + '" fill="none" stroke="' + c + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>';
      }).join('');
  }

  // ---------------------------------------------------------------------

  /** The piece as an SVG string. opts: {cls, label}. */
  function svg(piece, opts) {
    var o = opts || {};
    var p = piece || {};
    var cols = Array.isArray(p.colours) && p.colours.length === 4 ? p.colours : world(p.world).colours;
    var label = esc(o.label || p.title || 'Showcase picture');
    if (p.kind === 'story') {
      var panels = ((p.data && p.data.panels) || []).slice(0, 3);
      var body = '';
      panels.forEach(function(pan, i) {
        var x = i * 336;
        body += '<g transform="translate(' + x + ' 0)"><clipPath id="sc' + i + '"><rect width="320" height="200" rx="10"/></clipPath>' +
          '<g clip-path="url(#sc' + i + ')">' + sceneBody(pan.world || p.world, pan.stamps, cols) + '</g>' +
          '<rect width="320" height="200" rx="10" fill="none" stroke="' + INK + '" stroke-width="3"/>' +
          '<text x="160" y="232" text-anchor="middle" font-family="Andika, Bricolage Grotesque, sans-serif" font-weight="700" font-size="20" fill="' + INK + '">' +
            esc(String(pan.caption || '').slice(0, 40)) + '</text>' +
          (i < 2 ? '<path d="M326 100 l8 0" stroke="' + INK + '" stroke-width="3"/>' : '') + '</g>';
      });
      return '<svg class="' + (o.cls || 'sc-art') + '" viewBox="0 0 992 248" role="img" aria-label="' + label + '">' + body + '</svg>';
    }
    var inner = p.kind === 'turtle' ? turtleBody(p) : sceneBody(p.world, p.data && p.data.stamps, cols);
    return '<svg class="' + (o.cls || 'sc-art') + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + label + '">' + inner + '</svg>';
  }

  function byteSize(value) {
    var text = typeof value === 'string' ? value : JSON.stringify(value);
    var bytes = 0;
    for (var i = 0; i < text.length; i++) {
      var code = text.charCodeAt(i);
      bytes += code < 0x80 ? 1 : (code < 0x800 ? 2 : 3);
    }
    return bytes;
  }

  /** Keep only what the report and the hub need, in budget. */
  function clean(piece) {
    var p = piece || {};
    var kind = ['scene', 'story', 'turtle'].indexOf(p.kind) !== -1 ? p.kind : 'scene';
    var w = WORLDS[p.world] ? p.world : 'karoo';
    function stampList(list, max) {
      return (Array.isArray(list) ? list : []).slice(0, max).filter(function(s) {
        return Array.isArray(s) && LABELS[s[0]];
      }).map(function(s) {
        return [String(s[0]), Math.max(0, Math.min(W, Math.round(Number(s[1]) || 0))), Math.max(0, Math.min(H, Math.round(Number(s[2]) || 0))),
          Math.max(0.5, Math.min(2.2, Math.round((Number(s[3]) || 1) * 10) / 10)), Math.max(0, Math.min(3, Number(s[4]) || 0))];
      });
    }
    var data = {};
    if (kind === 'scene') {
      data.stamps = stampList(p.data && p.data.stamps, 16);
    } else if (kind === 'story') {
      data.panels = ((p.data && p.data.panels) || []).slice(0, 3).map(function(pan) {
        return {world: WORLDS[pan.world] ? pan.world : w, stamps: stampList(pan.stamps, 8), caption: String(pan.caption || '').replace(/[^\x20-\x7E]/g, '').slice(0, 60)};
      });
    } else {
      var total = 0;
      data.sky = p.data && p.data.sky === 'paper' ? 'paper' : 'night';
      data.strokes = ((p.data && p.data.strokes) || []).filter(function(s) {
        var d = String(s.d || '').replace(/[^MLQqZ0-9 .-]/g, '');
        total += d.length;
        return d && total <= MAX_PATH;
      }).map(function(s) { return {d: String(s.d).replace(/[^MLQqZ0-9 .-]/g, ''), c: Math.max(0, Math.min(3, Number(s.c) || 0))}; });
      data.shapes = ((p.data && p.data.shapes) || []).slice(0, data.strokes.length).map(function(s) {
        return {shape: SHAPES[s.shape] ? s.shape : 'star', times: Number(s.times) || 5, size: Number(s.size) || 30};
      });
    }
    var out = {v: 1, kind: kind, title: String(p.title || 'My picture').replace(/[^\x20-\x7E]/g, '').slice(0, 40).trim() || 'My picture',
      world: w, colours: world(w).colours.slice(), data: data, thumb: typeof p.thumb === 'string' && p.thumb.length <= MAX_THUMB ? p.thumb : '',
      at: Number(p.at) || Math.floor(Date.now() / 1000), week: 8, grade: Number(p.grade) || 0};
    if (byteSize(out) > MAX_BYTES) {
      out.thumb = '';
    }
    return out;
  }

  /** What the piece contains, for the report's "what they made" lines. */
  function facts(piece) {
    var p = clean(piece);
    var stamps = [];
    if (p.kind === 'scene') {
      stamps = p.data.stamps;
    } else if (p.kind === 'story') {
      p.data.panels.forEach(function(pan) { stamps = stamps.concat(pan.stamps); });
    }
    var ids = {};
    stamps.forEach(function(s) { ids[s[0]] = (ids[s[0]] || 0) + 1; });
    var colours = {};
    stamps.forEach(function(s) { colours[s[4]] = 1; });
    return {
      kind: p.kind,
      world: p.world,
      worldLabel: world(p.world).label,
      stamps: stamps.length,
      kinds: Object.keys(ids).length,
      arrows: stamps.filter(function(s) { return /^arrow-/.test(s[0]); }).length,
      bot: !!ids.bot,
      colours: Object.keys(colours).length,
      drawings: p.kind === 'turtle' ? p.data.strokes.length : 0,
      shapes: p.kind === 'turtle' ? p.data.shapes.map(function(s) { return s.shape; }) : [],
      captions: p.kind === 'story' ? p.data.panels.map(function(pan) { return pan.caption; }) : []
    };
  }

  root.ThinkaShowcaseArt = {
    W: W,
    H: H,
    MAX_BYTES: MAX_BYTES,
    MAX_THUMB: MAX_THUMB,
    MAX_PATH: MAX_PATH,
    WORLDS: WORLDS,
    WORLD_IDS: WORLD_IDS,
    ARROWS: ARROWS,
    LABELS: LABELS,
    SHAPES: SHAPES,
    backdrop: backdrop,
    stampSvg: stampSvg,
    shapeBlock: shapeBlock,
    turtlePath: turtlePath,
    svg: svg,
    clean: clean,
    facts: facts,
    byteSize: byteSize
  };
})(typeof window !== 'undefined' ? window : globalThis);
