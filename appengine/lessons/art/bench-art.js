/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Signal & Paper illustrations for the Fix-it Bench, CAT Desk, and
 * machine builder. Parts sit where they sit in a real laptop.
 */
(function(root) {
  var INK = '#241C35';
  var FILE_ICONS = {
    Video: {label: 'MP4', fill: '#FFE3EE', mark: '▶'},
    Compressed: {label: 'ZIP', fill: '#FFF3CC', mark: '▣'},
    Folder: {label: 'DIR', fill: '#F2EADB', mark: '▤'},
    Application: {label: 'EXE', fill: '#DDF0FE', mark: '◆'},
    Document: {label: 'DOC', fill: '#DDF0FE', mark: '≡'},
    Spreadsheet: {label: 'XLS', fill: '#DAF5E6', mark: '▦'},
    Image: {label: 'PNG', fill: '#FFE3EE', mark: '◉'}
  };

  var PLACE = {
    display: {x: 78, y: 18, w: 544, h: 148},
    screen: {x: 78, y: 18, w: 544, h: 148},
    keyboard: {x: 36, y: 214, w: 292, h: 148},
    trackpad: {x: 92, y: 372, w: 168, h: 86},
    cpu: {x: 348, y: 206, w: 156, h: 156},
    processor: {x: 348, y: 206, w: 156, h: 156},
    gpu: {x: 516, y: 206, w: 156, h: 128},
    speaker: {x: 516, y: 206, w: 156, h: 120},
    ram: {x: 338, y: 358, w: 210, h: 108},
    memory: {x: 338, y: 358, w: 210, h: 108},
    ssd: {x: 36, y: 358, w: 196, h: 108},
    storage: {x: 36, y: 358, w: 196, h: 108},
    battery: {x: 548, y: 338, w: 128, h: 124},
    jack: {x: 548, y: 338, w: 128, h: 124}
  };

  function nodeIds(nodes) {
    var ids = {};
    (nodes || []).forEach(function(node) {
      ids[node.id] = node;
    });
    return ids;
  }

  function labelOf(nodes, id, fallback) {
    var i;
    for (i = 0; i < (nodes || []).length; i++) {
      if (nodes[i].id === id) {
        return nodes[i].label;
      }
    }
    return fallback;
  }

  function hit(id, box) {
    return '<rect class="bn-hit" x="' + box.x + '" y="' + box.y + '" width="' +
        box.w + '" height="' + box.h + '" rx="12" fill="transparent"/>';
  }

  function caption(text, x, y) {
    var w = Math.max(54, String(text).length * 8 + 12);
    return '<g class="bn-cap">' +
      '<rect x="' + (x - w / 2) + '" y="' + (y - 13) + '" width="' + w +
        '" height="18" rx="8" fill="#FBF6EC" stroke="' + INK + '" stroke-width="1.5"/>' +
      '<text x="' + x + '" y="' + y +
        '" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" ' +
        'font-weight="800" font-size="12" fill="' + INK + '">' + text + '</text></g>';
  }

  function partOpen(id, nodes, fallback, opts) {
    var label = labelOf(nodes, id, fallback);
    var o = opts || {};
    var cls = 'bn-part' + (o.fault === id ? ' is-fault' : '') + (o.empty === id ? ' is-empty' : '');
    return '<g class="' + cls + '" data-node="' + id + '" data-label="' + label + '"' +
        (o.fault === id ? ' data-fault="' + (o.faultKind || faultKind(id, o.hot)) + '"' : '') +
        ' data-critical role="button" tabindex="0" aria-label="' + label + '">';
  }

  /** What a broken part looks like: sparks, smoke, heat or a flicker. */
  function faultKind(id, hot) {
    if (id === 'display' || id === 'screen') {
      return 'flicker';
    }
    if (hot || id === 'cpu' || id === 'processor' || id === 'gpu') {
      return 'heat';
    }
    if (id === 'ssd' || id === 'storage' || id === 'battery') {
      return 'smoke';
    }
    return 'spark';
  }

  /**
   * Animated fault effects for a part. CSS shows only the effect that
   * matches data-fault, and hides them all once the part is fixed.
   */
  function faultFx(id) {
    var box = PLACE[id] || PLACE.cpu;
    var cx = box.x + box.w / 2;
    var top = box.y + 6;
    var star = function(x, y, r) {
      return '<path d="M' + x + ' ' + (y - r) + 'L' + (x + r * 0.3) + ' ' + (y - r * 0.3) + 'L' + (x + r) + ' ' + y +
          'L' + (x + r * 0.3) + ' ' + (y + r * 0.3) + 'L' + x + ' ' + (y + r) + 'L' + (x - r * 0.3) + ' ' + (y + r * 0.3) +
          'L' + (x - r) + ' ' + y + 'L' + (x - r * 0.3) + ' ' + (y - r * 0.3) + 'Z"/>';
    };
    var wave = function(x) {
      return '<path d="M' + x + ' ' + (top + 4) + 'c-8 -10 8 -18 0 -28s8 -18 0 -28"/>';
    };
    return '<g class="bn-fx" aria-hidden="true">' +
      '<g class="bn-fx-spark" fill="#FFC233" stroke="' + INK + '" stroke-width="1.6">' +
        star(box.x + 14, top + 8, 11) + star(box.x + box.w - 16, top + 14, 9) + star(cx, top - 4, 8) + '</g>' +
      '<g class="bn-fx-smoke" fill="#8E86A0" stroke="' + INK + '" stroke-width="1.4">' +
        '<circle cx="' + (cx - 16) + '" cy="' + top + '" r="10"/><circle cx="' + cx + '" cy="' + top + '" r="13"/>' +
        '<circle cx="' + (cx + 18) + '" cy="' + top + '" r="9"/></g>' +
      '<g class="bn-fx-heat" fill="none" stroke="#FF5A1F" stroke-width="4" stroke-linecap="round">' +
        wave(cx - 30) + wave(cx) + wave(cx + 30) + '</g>' +
      '<g class="bn-fx-heal" fill="#1FA463" stroke="' + INK + '" stroke-width="2">' +
        '<circle cx="' + (box.x + box.w - 14) + '" cy="' + (box.y + 14) + '" r="13"/>' +
        '<path d="M' + (box.x + box.w - 20) + ' ' + (box.y + 14) + 'l4 5 9-10" fill="none" stroke="#FBF6EC" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></g>' +
      '</g>';
  }

  function fan(cx, cy, r) {
    // The outer group places the fan; the inner one spins (a CSS transform
    // on the placed group would wipe its position).
    return '<g transform="translate(' + cx + ' ' + cy + ')"><g class="bn-fan">' +
      '<circle r="' + r + '" fill="#DDF0FE" stroke="' + INK + '" stroke-width="3"/>' +
      '<path d="M0 0 C10 -' + (r - 8) + ' 22 -' + (r - 18) + ' 8 -6 Z" fill="#3FA9F5" stroke="' + INK + '" stroke-width="2"/>' +
      '<path d="M0 0 C' + (r - 8) + ' 10 ' + (r - 18) + ' 22 6 8 Z" fill="#1E7FCB" stroke="' + INK + '" stroke-width="2"/>' +
      '<path d="M0 0 C-10 ' + (r - 8) + ' -22 ' + (r - 18) + ' -8 6 Z" fill="#3FA9F5" stroke="' + INK + '" stroke-width="2"/>' +
      '<path d="M0 0 C-' + (r - 8) + ' -10 -' + (r - 18) + ' -22 -6 -8 Z" fill="#1E7FCB" stroke="' + INK + '" stroke-width="2"/>' +
      '<circle r="8" fill="#FFC233" stroke="' + INK + '" stroke-width="2.5"/>' +
      '</g></g>';
  }

  function keysDeck() {
    var html = '';
    var row;
    var col;
    var x;
    var y;
    for (row = 0; row < 4; row++) {
      for (col = 0; col < 10; col++) {
        x = 52 + col * 26;
        y = 236 + row * 26;
        html += '<rect x="' + x + '" y="' + y + '" width="22" height="20" rx="4" fill="#FBF6EC" stroke="' +
            INK + '" stroke-width="2"/>';
      }
    }
    html += '<rect x="104" y="340" width="140" height="16" rx="5" fill="#FBF6EC" stroke="' + INK + '" stroke-width="2"/>';
    return html;
  }

  function displayArt(id) {
    var box = PLACE[id];
    return '<rect x="48" y="8" width="604" height="176" rx="18" fill="#E6DBC6" stroke="' + INK + '" stroke-width="4"/>' +
      '<rect x="62" y="20" width="576" height="140" rx="10" fill="#2A2147" stroke="' + INK + '" stroke-width="3"/>' +
      '<rect class="bn-screen-glass" x="' + box.x + '" y="' + box.y + '" width="' + box.w +
        '" height="' + box.h + '" rx="6" fill="#1B1530"/>' +
      '<g class="bn-screen-idle">' +
        '<rect x="110" y="48" width="180" height="12" rx="4" fill="#3FA9F5" opacity=".85"/>' +
        '<rect x="110" y="70" width="240" height="8" rx="3" fill="#8E86A0"/>' +
        '<rect x="110" y="88" width="200" height="8" rx="3" fill="#8E86A0"/>' +
        '<rect x="110" y="118" width="90" height="28" rx="8" fill="#FF5A1F"/>' +
      '</g>' +
      '<g class="bn-noise" aria-hidden="true">' +
        '<rect x="' + box.x + '" y="48" width="' + box.w + '" height="6" fill="#8B6CF6" opacity=".7"/>' +
        '<rect x="' + box.x + '" y="96" width="' + box.w + '" height="4" fill="#FBF6EC" opacity=".5"/>' +
        '<rect x="' + box.x + '" y="128" width="' + box.w + '" height="8" fill="#8B6CF6" opacity=".5"/>' +
      '</g>' +
      '<text class="bn-typed" x="350" y="122" text-anchor="middle" font-family="JetBrains Mono, monospace" ' +
        'font-weight="700" font-size="64" fill="#FFC233"></text>' +
      '<g class="bn-boot" opacity="0">' +
        '<rect x="226" y="44" width="248" height="100" rx="14" fill="#FBF6EC" stroke="' + INK + '" stroke-width="3"/>' +
        '<circle cx="270" cy="94" r="24" fill="#1FA463" stroke="' + INK + '" stroke-width="3"/>' +
        '<path d="M258 94l9 10 16-18" fill="none" stroke="#FBF6EC" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<text class="bn-boot-text" x="380" y="104" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="30" fill="' + INK + '">Fixed!</text>' +
      '</g>' +
      '<circle cx="350" cy="168" r="4" fill="#8E86A0"/>';
  }

  function cpuArt() {
    var pins = '';
    var i;
    for (i = 0; i < 7; i++) {
      pins += '<rect x="' + (368 + i * 16) + '" y="214" width="8" height="10" rx="1" fill="#C9772B" stroke="' + INK + '" stroke-width="1.5"/>';
      pins += '<rect x="' + (368 + i * 16) + '" y="338" width="8" height="10" rx="1" fill="#C9772B" stroke="' + INK + '" stroke-width="1.5"/>';
      pins += '<rect x="356" y="' + (230 + i * 14) + '" width="10" height="8" rx="1" fill="#C9772B" stroke="' + INK + '" stroke-width="1.5"/>';
      pins += '<rect x="486" y="' + (230 + i * 14) + '" width="10" height="8" rx="1" fill="#C9772B" stroke="' + INK + '" stroke-width="1.5"/>';
    }
    return pins +
      '<rect class="bn-heatsink" x="372" y="228" width="108" height="108" rx="10" fill="#E6DBC6" stroke="' + INK + '" stroke-width="3"/>' +
      '<path d="M384 244h84M384 258h84M384 272h84M384 286h84M384 300h84M384 314h84" stroke="#8E86A0" stroke-width="3"/>' +
      '<rect class="bn-cpu-die" x="396" y="252" width="60" height="60" rx="6" fill="#FF5A1F" stroke="' + INK + '" stroke-width="3"/>' +
      fan(426, 282, 28);
  }

  function ramArt() {
    var chips = '';
    var i;
    for (i = 0; i < 6; i++) {
      chips += '<rect x="' + (356 + i * 30) + '" y="384" width="24" height="36" rx="3" fill="#1FA463" stroke="' + INK + '" stroke-width="2"/>';
    }
    // The empty socket shows while the stick is out (pull scene).
    return '<rect class="bn-socket" x="340" y="364" width="208" height="86" rx="10" fill="#FFF3CC" stroke="#FF5A1F" stroke-width="4" stroke-dasharray="12 8"/>' +
      '<g class="bn-ram-art">' +
      '<rect x="344" y="368" width="200" height="78" rx="8" fill="#DAF5E6" stroke="' + INK + '" stroke-width="3"/>' +
      chips.replace(/y="390"/g, 'y="384"').replace(/height="28"/g, 'height="36"') +
      '<path d="M356 446v14M374 446v14M392 446v14M410 446v14M428 446v14M446 446v14M464 446v14M482 446v14M500 446v14M518 446v14" stroke="' + INK + '" stroke-width="2.5"/>' +
      '<rect x="424" y="436" width="22" height="12" fill="#FBF6EC"/></g>';
  }

  function ssdArt() {
    return '<rect x="42" y="368" width="184" height="78" rx="8" fill="#ECE6FF" stroke="' + INK + '" stroke-width="3"/>' +
      '<rect x="56" y="382" width="42" height="48" rx="4" fill="#8B6CF6" stroke="' + INK + '" stroke-width="2"/>' +
      '<rect x="108" y="382" width="42" height="48" rx="4" fill="#6E4FE0" stroke="' + INK + '" stroke-width="2"/>' +
      '<rect x="160" y="388" width="32" height="36" rx="3" fill="#241C35"/>' +
      '<path d="M52 446h14M72 446h14M92 446h14M112 446h14M132 446h14M152 446h14M172 446h14M192 446h14" stroke="' + INK + '" stroke-width="2.5"/>' +
      '<circle cx="214" cy="406" r="7" fill="#FBF6EC" stroke="' + INK + '" stroke-width="2"/>';
  }

  function gpuArt() {
    return '<rect x="522" y="214" width="144" height="112" rx="10" fill="#FFF3CC" stroke="' + INK + '" stroke-width="3"/>' +
      fan(572, 272, 36) +
      '<rect x="616" y="230" width="38" height="80" rx="6" fill="#FBF6EC" stroke="' + INK + '" stroke-width="2"/>' +
      '<path d="M624 246h22M624 260h22M624 274h22M624 288h16" stroke="' + INK + '" stroke-width="2"/>' +
      '<rect x="530" y="312" width="128" height="8" rx="2" fill="#C9772B" stroke="' + INK + '" stroke-width="1.5"/>';
  }

  function batteryArt() {
    return '<rect x="556" y="348" width="112" height="104" rx="12" fill="#DAF5E6" stroke="' + INK + '" stroke-width="3"/>' +
      '<rect x="660" y="382" width="12" height="34" rx="3" fill="' + INK + '"/>' +
      '<rect class="bn-batt-fill" x="570" y="364" width="84" height="72" rx="8" fill="#1FA463"/>';
  }

  function speakerArt() {
    return '<rect x="528" y="214" width="132" height="112" rx="12" fill="#FFE3EE" stroke="' + INK + '" stroke-width="3"/>' +
      '<circle cx="594" cy="270" r="34" fill="#FF6FA3" stroke="' + INK + '" stroke-width="3"/>' +
      '<circle cx="594" cy="270" r="14" fill="#241C35"/>' +
      '<path d="M640 248c16 12 16 32 0 44" fill="none" stroke="' + INK + '" stroke-width="3"/>';
  }

  function jackArt() {
    return '<circle cx="614" cy="404" r="42" fill="#FBF6EC" stroke="' + INK + '" stroke-width="3"/>' +
      '<circle cx="614" cy="404" r="18" fill="#3FA9F5" stroke="' + INK + '" stroke-width="3"/>' +
      '<circle cx="614" cy="404" r="7" fill="#241C35"/>';
  }

  function trackpadArt() {
    return '<rect x="100" y="378" width="152" height="74" rx="12" fill="#ECE6FF" stroke="' + INK + '" stroke-width="3"/>' +
      '<path d="M176 378v74" stroke="' + INK + '" stroke-width="2"/>';
  }

  function keyboardArt() {
    return '<rect x="40" y="220" width="284" height="140" rx="12" fill="#F2EADB" stroke="' + INK + '" stroke-width="3"/>' +
      keysDeck();
  }

  function traces() {
    return '<g class="bn-traces" fill="none" stroke-linecap="round" stroke-linejoin="round">' +
      '<path class="bn-trace-base" d="M182 300 H330 V282"/>' +
      '<path class="bn-trace" d="M182 300 H330 V282"/>' +
      '<path class="bn-trace-base" d="M426 206 V188 H350 V168"/>' +
      '<path class="bn-trace" d="M426 206 V188 H350 V168"/>' +
      '<path class="bn-trace-base" d="M426 348 V356 H230 V368"/>' +
      '<path class="bn-trace" d="M426 348 V356 H230 V368"/>' +
      '<path class="bn-trace-base" d="M504 270 H522"/>' +
      '<path class="bn-trace" d="M504 270 H522"/>' +
      '<path class="bn-trace-base" d="M548 400 H500 V360"/>' +
      '<path class="bn-trace" d="M548 400 H500 V360"/>' +
      '<path class="bn-trace-base" d="M330 282 H330 V400"/>' +
      '<path class="bn-trace" d="M330 282 H330 V400"/>' +
      '</g>';
  }

  function sceneryBattery(ids) {
    if (ids.battery || ids.jack) {
      return '';
    }
    return batteryArt();
  }

  function drawPart(id, nodes, opts) {
    var html = partOpen(id, nodes, id, opts);
    if (id === 'display' || id === 'screen') {
      html += displayArt(id) + caption(labelOf(nodes, id, 'Display'), 118, 36);
    } else if (id === 'keyboard') {
      html += keyboardArt() + caption(labelOf(nodes, id, 'Keyboard'), 92, 232);
    } else if (id === 'cpu' || id === 'processor') {
      html += cpuArt() + caption(labelOf(nodes, id, 'CPU'), 426, 222);
    } else if (id === 'ram' || id === 'memory') {
      html += ramArt() + caption(labelOf(nodes, id, 'RAM'), 392, 362);
    } else if (id === 'ssd' || id === 'storage') {
      html += ssdArt() + caption(labelOf(nodes, id, 'SSD'), 86, 362);
    } else if (id === 'gpu') {
      html += gpuArt() + caption(labelOf(nodes, id, 'GPU'), 548, 226);
    } else if (id === 'battery') {
      html += batteryArt() + caption(labelOf(nodes, id, 'Battery'), 612, 342);
    } else if (id === 'speaker') {
      html += speakerArt() + caption(labelOf(nodes, id, 'Sound'), 560, 226);
    } else if (id === 'jack') {
      html += jackArt() + caption(labelOf(nodes, id, 'Jack'), 614, 342);
    } else if (id === 'trackpad') {
      html += trackpadArt() + caption(labelOf(nodes, id, 'Pad'), 176, 372);
    }
    html += faultFx(id) + hit(id, PLACE[id] || PLACE.cpu) + '</g>';
    return html;
  }

  function chassis(nodes, options) {
    var ids = nodeIds(nodes);
    var opts = options || {};
    var html;
    var order = ['display', 'screen', 'keyboard', 'trackpad', 'cpu', 'processor',
      'gpu', 'speaker', 'ram', 'memory', 'ssd', 'storage', 'battery', 'jack'];
    var i;
    var id;
    html = '<div class="bn-laptop' + (opts.hot ? ' is-hot' : '') +
        (opts.calm ? ' is-calm' : '') + (opts.fault ? ' has-fault' : '') + '" data-drop="bench">' +
      '<svg class="bn-cutaway" viewBox="0 0 700 480" role="img" aria-label="Open laptop cutaway">' +
        '<rect x="18" y="188" width="664" height="278" rx="22" fill="#F2EADB" stroke="' + INK + '" stroke-width="4"/>' +
        '<rect x="30" y="200" width="640" height="254" rx="14" fill="#D5F6F1" stroke="' + INK + '" stroke-width="3"/>' +
        '<rect x="318" y="188" width="64" height="14" rx="4" fill="#C9772B" stroke="' + INK + '" stroke-width="2"/>' +
        traces() +
        sceneryBattery(ids);
    if (!ids.display && !ids.screen) {
      html += displayArt('display');
    }
    if (!ids.keyboard) {
      html += keyboardArt();
    }
    for (i = 0; i < order.length; i++) {
      id = order[i];
      if (ids[id]) {
        html += drawPart(id, nodes, opts);
      }
    }
    html += '</svg><div class="bn-bubble" id="bnBubble" hidden></div></div>';
    return html;
  }

  function underside(screws) {
    var dots = '';
    var i;
    var spots = [[118, 78], [522, 78], [118, 292], [522, 292]];
    for (i = 0; i < screws; i++) {
      dots += '<g class="bn-screw" data-screw="' + i + '" data-critical role="button" aria-label="Screw ' + (i + 1) + '">' +
          '<circle class="bn-screw-ring" cx="' + spots[i][0] + '" cy="' + spots[i][1] +
          '" r="32" fill="rgba(255,194,51,.25)" stroke="#FF5A1F" stroke-width="4" stroke-dasharray="10 7"/>' +
          '<g class="bn-screw-head" style="transform-origin:' + spots[i][0] + 'px ' + spots[i][1] + 'px">' +
          '<circle cx="' + spots[i][0] + '" cy="' + spots[i][1] +
          '" r="22" fill="#E6DBC6" stroke="' + INK + '" stroke-width="3"/>' +
          '<path d="M' + (spots[i][0] - 10) + ' ' + spots[i][1] + 'h20M' +
          spots[i][0] + ' ' + (spots[i][1] - 10) + 'v20" stroke="' + INK +
          '" stroke-width="3" stroke-linecap="round"/></g></g>';
    }
    return '<svg class="bn-art" viewBox="0 0 640 380" role="img" aria-label="Laptop underside">' +
      '<g class="bn-lid">' +
      '<rect x="40" y="24" width="560" height="332" rx="28" fill="#F2EADB" stroke="' + INK + '" stroke-width="4"/>' +
      '<rect x="86" y="150" width="180" height="90" rx="12" fill="#E6DBC6" stroke="' + INK + '" stroke-width="3"/>' +
      '<rect x="300" y="158" width="240" height="18" rx="6" fill="#8E86A0"/>' +
      '<rect x="300" y="190" width="240" height="18" rx="6" fill="#8E86A0"/>' +
      '<rect x="300" y="222" width="150" height="18" rx="6" fill="#C9772B"/>' +
      '<rect x="250" y="300" width="140" height="28" rx="8" fill="#D5F6F1" stroke="' + INK + '" stroke-width="2"/>' +
      dots + '</g></svg>';
  }

  function tray() {
    return '<div class="bn-tray" data-drop="tray" data-critical>' +
      '<svg viewBox="0 0 180 140" aria-hidden="true">' +
        '<rect x="18" y="36" width="144" height="88" rx="12" fill="#FBF6EC" stroke="' + INK + '" stroke-width="3"/>' +
        '<path d="M18 52h144" stroke="' + INK + '" stroke-width="3"/>' +
        '<rect x="48" y="18" width="84" height="28" rx="8" fill="#E6DBC6" stroke="' + INK + '" stroke-width="3"/>' +
      '</svg><b>Screw tray</b><span class="bn-tray-count" id="bnTrayCount"></span></div>';
  }

  function nodeGraph(nodes) {
    return chassis(nodes);
  }

  function fileIcon(type) {
    var spec = FILE_ICONS[type] || {label: 'FILE', fill: '#F2EADB', mark: '•'};
    return '<span class="bn-ficon" style="background:' + spec.fill + '" title="' + spec.label + '">' +
      '<i>' + spec.mark + '</i><em>' + spec.label + '</em></span>';
  }

  function diskDonut(usedPct, freeLabel) {
    var pct = Math.max(0, Math.min(100, usedPct));
    var r = 46;
    var c = 2 * Math.PI * r;
    var used = c * pct / 100;
    return '<svg class="bn-donut" viewBox="0 0 120 120" aria-label="Disk space">' +
      '<circle cx="60" cy="60" r="' + r + '" fill="none" stroke="#E6DBC6" stroke-width="14"/>' +
      '<circle class="bn-donut-used" cx="60" cy="60" r="' + r + '" fill="none" stroke="#FF5A1F" stroke-width="14" ' +
        'stroke-dasharray="' + used.toFixed(1) + ' ' + c.toFixed(1) + '" stroke-linecap="butt" transform="rotate(-90 60 60)"/>' +
      '<circle cx="60" cy="60" r="30" fill="#FBF6EC" stroke="' + INK + '" stroke-width="2"/>' +
      '<text x="60" y="56" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="13" fill="' + INK + '">SSD</text>' +
      '<text class="bn-donut-free" x="60" y="74" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="10" fill="#5B5170">' +
        (freeLabel || '') + '</text></svg>';
  }

  function binArt() {
    return '<svg class="bn-bin-art" viewBox="0 0 160 150" aria-hidden="true">' +
      '<rect x="28" y="38" width="104" height="96" rx="10" fill="#F2EADB" stroke="' + INK + '" stroke-width="3"/>' +
      '<clipPath id="bnBinClip"><rect x="34" y="46" width="92" height="82" rx="6"/></clipPath>' +
      '<rect class="bn-bin-level" x="34" y="128" width="92" height="0" fill="#FF8A57" clip-path="url(#bnBinClip)"/>' +
      '<path d="M22 38h116" stroke="' + INK + '" stroke-width="4" stroke-linecap="round"/>' +
      '<rect x="58" y="18" width="44" height="20" rx="6" fill="#E6DBC6" stroke="' + INK + '" stroke-width="3"/>' +
      '<path d="M58 62v52M80 62v52M102 62v52" stroke="' + INK + '" stroke-width="3" opacity=".35"/>' +
      '</svg>';
  }

  function bytesLadder() {
    var rungs = [
      {id: 'bit', label: 'bit', note: 'a 0 or a 1', blocks: 1},
      {id: 'B', label: 'B', note: 'byte = 8 bits', blocks: 2},
      {id: 'KB', label: 'KB', note: 'a short text file', blocks: 4},
      {id: 'MB', label: 'MB', note: 'a photo, a song', blocks: 7},
      {id: 'GB', label: 'GB', note: 'a film, an app', blocks: 10},
      {id: 'TB', label: 'TB', note: 'a whole drive', blocks: 14}
    ];
    return '<div class="bn-ladder">' + rungs.map(function(rung) {
      var blocks = '';
      var i;
      for (i = 0; i < rung.blocks; i++) {
        blocks += '<i></i>';
      }
      return '<div class="bn-rung" data-rung="' + rung.id + '"><b>' + rung.label +
        '</b><span class="bn-blocks">' + blocks + '</span><small>' + rung.note + '</small></div>';
    }).join('') +
      '<p class="bn-ladder-rule">1 KB = 1 024 bytes</p></div>';
  }

  function explorer(ticket, bytesLabel) {
    function safe(text) {
      return String(text || '').replace(/[&<>"]/g, function(ch) {
        return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[ch];
      });
    }
    var rows = (ticket.files || []).map(function(file) {
      return '<tr data-file="' + safe(file.id) + '"><td><span class="bn-chk"></span>' +
        fileIcon(file.type) + '<span class="bn-fname">' + safe(file.name) + '</span>' +
        (file.note ? '<span class="bn-flag">' + safe(file.note) + '</span>' : '') +
        '</td><td>' + safe(file.type) + '</td><td class="bn-sz">' + bytesLabel(file.bytes) +
        '</td></tr>';
    }).join('');
    return '<div class="bn-explorer">' +
      '<div class="bn-fm-title"><span class="bn-dots3"><i></i><i></i><i></i></span>Signal OS · Files' +
        '<span class="bn-fm-count" id="bnPickCount">0 selected</span></div>' +
      '<div class="bn-fm-bar"><span class="bn-crumb">C: › Users › lab-03 ›</span>' +
        '<span class="bn-chip">Sort: Size ↓</span></div>' +
      '<div class="bn-fm-table"><table><thead><tr><th>Name</th><th>Type</th><th>Size ↓</th></tr></thead><tbody>' +
        rows + '</tbody></table></div>' +
      '<div class="bn-bin" data-drop="bin" data-critical>' + binArt() +
        '<div><b>Tap the bin to delete</b><span id="bnBinLabel">Tick the safe files first.</span></div></div>' +
      '</div>';
  }

  function machineChassis(senior, pick) {
    pick = pick || {};
    if (senior) {
      return '<div class="bn-build" id="bnBuild">' +
        '<svg viewBox="0 0 520 420" class="bn-build-art" aria-label="Dev machine chassis">' +
          '<rect x="70" y="18" width="380" height="250" rx="16" fill="#E6DBC6" stroke="' + INK + '" stroke-width="4"/>' +
          '<rect class="bn-slot' + (pick.screen ? ' is-in' : '') + '" x="92" y="38" width="336" height="196" rx="8" fill="#1B1530" stroke="' + INK + '" stroke-width="3"/>' +
          '<rect x="150" y="268" width="220" height="16" rx="4" fill="#C9772B" stroke="' + INK + '" stroke-width="2"/>' +
          '<rect x="40" y="292" width="440" height="112" rx="14" fill="#F2EADB" stroke="' + INK + '" stroke-width="4"/>' +
          '<rect class="bn-slot' + (pick.cpu ? ' is-in' : '') + '" x="62" y="312" width="110" height="74" rx="8" fill="#FFE3D6" stroke="' + INK + '" stroke-width="3"/>' +
          fan(117, 349, 22) +
          '<rect class="bn-slot' + (pick.ram ? ' is-in' : '') + '" x="188" y="318" width="150" height="28" rx="5" fill="#DAF5E6" stroke="' + INK + '" stroke-width="3"/>' +
          '<rect class="bn-slot' + (pick.ram ? ' is-in' : '') + '" x="188" y="354" width="150" height="28" rx="5" fill="#DAF5E6" stroke="' + INK + '" stroke-width="3"/>' +
          '<rect class="bn-slot' + (pick.storage ? ' is-in' : '') + '" x="354" y="322" width="104" height="54" rx="6" fill="#ECE6FF" stroke="' + INK + '" stroke-width="3"/>' +
          '<text x="117" y="404" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="12" fill="' + INK + '">CPU</text>' +
          '<text x="263" y="404" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="12" fill="' + INK + '">RAM</text>' +
          '<text x="406" y="404" text-anchor="middle" font-family="Bricolage Grotesque, sans-serif" font-weight="800" font-size="12" fill="' + INK + '">Drive</text>' +
        '</svg></div>';
    }
    return '<div class="bn-build" id="bnBuild">' +
      '<svg viewBox="0 0 520 420" class="bn-build-art" aria-label="Arcade cabinet">' +
        '<path d="M90 40h340l30 50v300H60V90z" fill="#FFE3D6" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/>' +
        '<rect class="bn-slot' + (pick.screen ? ' is-in' : '') + '" x="120" y="78" width="280" height="150" rx="10" fill="#1B1530" stroke="' + INK + '" stroke-width="3"/>' +
        '<rect x="150" y="108" width="90" height="10" rx="3" fill="#3FA9F5"/>' +
        '<rect x="150" y="128" width="140" height="8" rx="3" fill="#8E86A0"/>' +
        '<rect x="80" y="248" width="360" height="92" rx="12" fill="#F2EADB" stroke="' + INK + '" stroke-width="3"/>' +
        '<circle class="bn-slot' + (pick.controls ? ' is-in' : '') + '" cx="150" cy="294" r="28" fill="#FF5A1F" stroke="' + INK + '" stroke-width="3"/>' +
        '<circle class="bn-slot' + (pick.controls ? ' is-in' : '') + '" cx="250" cy="286" r="16" fill="#FFC233" stroke="' + INK + '" stroke-width="3"/>' +
        '<circle class="bn-slot' + (pick.controls ? ' is-in' : '') + '" cx="292" cy="286" r="16" fill="#3FA9F5" stroke="' + INK + '" stroke-width="3"/>' +
        '<circle class="bn-slot' + (pick.controls ? ' is-in' : '') + '" cx="334" cy="286" r="16" fill="#1FA463" stroke="' + INK + '" stroke-width="3"/>' +
        '<circle class="bn-slot' + (pick.controls ? ' is-in' : '') + '" cx="376" cy="286" r="16" fill="#FF6FA3" stroke="' + INK + '" stroke-width="3"/>' +
        '<rect class="bn-slot' + (pick.speaker ? ' is-in' : '') + '" x="96" y="352" width="70" height="36" rx="8" fill="#FFE3EE" stroke="' + INK + '" stroke-width="3"/>' +
        '<rect class="bn-slot' + (pick.cart ? ' is-in' : '') + '" x="200" y="352" width="120" height="36" rx="8" fill="#ECE6FF" stroke="' + INK + '" stroke-width="3"/>' +
        '<rect class="bn-slot' + (pick.wrap ? ' is-in' : '') + '" x="350" y="352" width="70" height="36" rx="8" fill="#DDF0FE" stroke="' + INK + '" stroke-width="3"/>' +
      '</svg></div>';
  }

  function icon(id) {
    return chassis([{id: id, label: id}]);
  }

  root.ThinkaBenchArt = {
    faultKind: faultKind,
    underside: underside,
    tray: tray,
    chassis: chassis,
    nodeGraph: nodeGraph,
    fileIcon: fileIcon,
    machineChassis: machineChassis,
    diskDonut: diskDonut,
    binArt: binArt,
    bytesLadder: bytesLadder,
    explorer: explorer,
    icon: icon
  };
})(typeof window !== 'undefined' ? window : globalThis);
