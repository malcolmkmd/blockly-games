/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
(function(root) {
  var ICONS = {
    keyboard: '<rect x="4" y="10" width="40" height="22" rx="4" fill="#DDF0FE" stroke="#241C35" stroke-width="2"/><path d="M10 16h4M18 16h4M26 16h4M34 16h4M12 24h24" stroke="#241C35" stroke-width="2" stroke-linecap="round"/>',
    trackpad: '<rect x="10" y="6" width="28" height="30" rx="6" fill="#ECE6FF" stroke="#241C35" stroke-width="2"/><path d="M24 6v14" stroke="#241C35" stroke-width="2"/>',
    processor: '<rect x="10" y="10" width="28" height="28" rx="4" fill="#FFE3D6" stroke="#241C35" stroke-width="2"/><rect x="18" y="18" width="12" height="12" rx="2" fill="#FF5A1F"/><path d="M16 6v4M24 6v4M32 6v4M16 38v4M24 38v4M32 38v4M6 16h4M6 24h4M6 32h4M38 16h4M38 24h4M38 32h4" stroke="#241C35" stroke-width="2"/>',
    cpu: '<rect x="10" y="10" width="28" height="28" rx="4" fill="#FFE3D6" stroke="#241C35" stroke-width="2"/><rect x="18" y="18" width="12" height="12" rx="2" fill="#FF5A1F"/><path d="M16 6v4M24 6v4M32 6v4M16 38v4M24 38v4M32 38v4M6 16h4M6 24h4M6 32h4M38 16h4M38 24h4M38 32h4" stroke="#241C35" stroke-width="2"/>',
    memory: '<rect x="6" y="14" width="36" height="16" rx="3" fill="#DAF5E6" stroke="#241C35" stroke-width="2"/><path d="M12 30v6M20 30v6M28 30v6M36 30v6" stroke="#241C35" stroke-width="2"/><rect x="12" y="18" width="8" height="8" fill="#1FA463"/>',
    ram: '<rect x="6" y="14" width="36" height="16" rx="3" fill="#DAF5E6" stroke="#241C35" stroke-width="2"/><path d="M12 30v6M20 30v6M28 30v6M36 30v6" stroke="#241C35" stroke-width="2"/><rect x="12" y="18" width="8" height="8" fill="#1FA463"/>',
    gpu: '<rect x="6" y="12" width="36" height="24" rx="4" fill="#FFF3CC" stroke="#241C35" stroke-width="2"/><circle cx="18" cy="24" r="6" fill="#FFC233" stroke="#241C35" stroke-width="2"/><rect x="28" y="18" width="10" height="12" rx="2" fill="#FBF6EC" stroke="#241C35" stroke-width="1.5"/>',
    screen: '<rect x="6" y="6" width="36" height="26" rx="3" fill="#DDF0FE" stroke="#241C35" stroke-width="2"/><path d="M16 38h16M24 32v6" stroke="#241C35" stroke-width="2"/><path d="M12 14h16M12 20h22" stroke="#1E7FCB" stroke-width="2" stroke-linecap="round"/>',
    display: '<rect x="6" y="6" width="36" height="26" rx="3" fill="#DDF0FE" stroke="#241C35" stroke-width="2"/><path d="M16 38h16M24 32v6" stroke="#241C35" stroke-width="2"/><path d="M12 14h16M12 20h22" stroke="#1E7FCB" stroke-width="2" stroke-linecap="round"/>',
    storage: '<rect x="8" y="10" width="32" height="28" rx="4" fill="#ECE6FF" stroke="#241C35" stroke-width="2"/><circle cx="20" cy="24" r="6" fill="none" stroke="#241C35" stroke-width="2"/><path d="M30 18h6M30 24h6M30 30h6" stroke="#241C35" stroke-width="2"/>',
    ssd: '<rect x="8" y="12" width="32" height="24" rx="3" fill="#ECE6FF" stroke="#241C35" stroke-width="2"/><rect x="14" y="18" width="8" height="12" fill="#8B6CF6"/><rect x="26" y="18" width="8" height="12" fill="#8B6CF6"/>',
    speaker: '<rect x="8" y="12" width="18" height="24" rx="3" fill="#FFE3EE" stroke="#241C35" stroke-width="2"/><path d="M28 18c6 4 6 8 0 12" fill="none" stroke="#241C35" stroke-width="2"/>',
    battery: '<rect x="6" y="14" width="32" height="20" rx="3" fill="#DAF5E6" stroke="#241C35" stroke-width="2"/><rect x="38" y="20" width="4" height="8" fill="#241C35"/><rect x="10" y="18" width="16" height="12" fill="#1FA463"/>',
    jack: '<circle cx="24" cy="24" r="12" fill="#FBF6EC" stroke="#241C35" stroke-width="2"/><circle cx="24" cy="24" r="5" fill="#3FA9F5"/>'
  };

  var FILE_ICONS = {
    Video: {label: 'MP4', fill: '#FFE3EE'},
    Compressed: {label: 'ZIP', fill: '#FFF3CC'},
    Folder: {label: 'DIR', fill: '#F2EADB'},
    Application: {label: 'EXE', fill: '#DDF0FE'},
    Document: {label: 'DOC', fill: '#DDF0FE'},
    Spreadsheet: {label: 'XLS', fill: '#DAF5E6'},
    Image: {label: 'PNG', fill: '#FFE3EE'}
  };

  function underside(screws) {
    var dots = '';
    var i;
    var spots = [[78, 52], [262, 52], [78, 176], [262, 176]];
    for (i = 0; i < screws; i++) {
      dots += '<circle class="bn-screw" data-screw="' + i + '" data-critical cx="' +
          spots[i][0] + '" cy="' + spots[i][1] +
          '" r="16" fill="#E6DBC6" stroke="#241C35" stroke-width="3"/>' +
          '<path d="M' + (spots[i][0] - 7) + ' ' + spots[i][1] + 'h14M' +
          spots[i][0] + ' ' + (spots[i][1] - 7) + 'v14" stroke="#241C35" stroke-width="2"/>';
    }
    return '<svg class="bn-art" viewBox="0 0 340 230" role="img" aria-label="Laptop underside">' +
      '<rect x="20" y="16" width="300" height="198" rx="22" fill="#F2EADB" stroke="#241C35" stroke-width="4"/>' +
      '<rect x="48" y="86" width="100" height="58" rx="8" fill="#E6DBC6" stroke="#241C35" stroke-width="3"/>' +
      '<rect x="176" y="92" width="112" height="16" rx="4" fill="#8E86A0"/>' +
      '<rect x="176" y="118" width="112" height="16" rx="4" fill="#8E86A0"/>' +
      '<rect x="176" y="144" width="70" height="16" rx="4" fill="#C9772B"/>' +
      dots + '</svg>';
  }

  function tray() {
    return '<div class="bn-tray" data-drop="tray" data-critical>Screw tray</div>';
  }

  function icon(id) {
    return '<svg class="bn-part-icon" viewBox="0 0 48 48" aria-hidden="true">' +
        (ICONS[id] || ICONS.processor) + '</svg>';
  }

  function nodeButton(node) {
    return '<button type="button" class="bn-node bn-part" data-node="' + node.id +
        '" data-critical>' + icon(node.id) +
        '<b>' + node.label + '</b><small>' + node.role + '</small>' +
        '<i class="bn-meter" hidden><em></em></i></button>';
  }

  function chassis(nodes) {
    return '<div class="bn-laptop" data-drop="bench">' +
      '<svg class="bn-laptop-shell" viewBox="0 0 640 340" aria-hidden="true">' +
        '<rect x="18" y="18" width="604" height="250" rx="18" fill="#2A2147" stroke="#241C35" stroke-width="4"/>' +
        '<rect x="36" y="36" width="568" height="214" rx="10" fill="#3A2F5E"/>' +
        '<rect x="70" y="278" width="500" height="42" rx="10" fill="#E6DBC6" stroke="#241C35" stroke-width="4"/>' +
        '<path class="bn-trace" d="M120 150 H250 V90 H390 H520"/>' +
        '<path class="bn-trace" d="M250 150 V230 H390"/>' +
        '<path class="bn-trace bn-trace-stop" d="M390 150 V230"/>' +
      '</svg>' +
      '<div class="bn-part-grid">' + (nodes || []).map(nodeButton).join('') + '</div>' +
      '</div>';
  }

  function nodeGraph(nodes) {
    return '<div class="bn-graph" id="bnKeyBoard">' +
      '<svg class="bn-graph-lines" viewBox="0 0 640 280" aria-hidden="true">' +
        '<path class="bn-trace" d="M90 140 H230 V70 H400 H540"/>' +
        '<path class="bn-trace" d="M230 140 V210 H400"/>' +
      '</svg>' +
      '<div class="bn-part-grid">' + (nodes || []).map(nodeButton).join('') + '</div>' +
      '</div>';
  }

  function fileIcon(type) {
    var spec = FILE_ICONS[type] || {label: 'FILE', fill: '#F2EADB'};
    return '<span class="bn-ficon" style="background:' + spec.fill + '">' + spec.label + '</span>';
  }

  function machineChassis(senior, pick) {
    pick = pick || {};
    return '<div class="bn-build" id="bnBuild">' +
      '<svg viewBox="0 0 420 280" class="bn-build-art" aria-label="Machine chassis">' +
        '<rect x="30" y="24" width="360" height="200" rx="16" fill="#F2EADB" stroke="#241C35" stroke-width="4"/>' +
        '<rect class="bn-slot' + (pick.screen ? ' is-in' : '') + '" x="54" y="44" width="200" height="120" rx="8" fill="#DDF0FE" stroke="#241C35" stroke-width="3"/>' +
        '<rect class="bn-slot' + (pick.cpu || pick.controls ? ' is-in' : '') + '" x="270" y="48" width="96" height="52" rx="6" fill="#FFE3D6" stroke="#241C35" stroke-width="3"/>' +
        '<rect class="bn-slot' + (pick.ram || pick.speaker ? ' is-in' : '') + '" x="270" y="112" width="96" height="28" rx="6" fill="#DAF5E6" stroke="#241C35" stroke-width="3"/>' +
        '<rect class="bn-slot' + (pick.storage || pick.cart ? ' is-in' : '') + '" x="54" y="176" width="150" height="28" rx="6" fill="#ECE6FF" stroke="#241C35" stroke-width="3"/>' +
        '<text x="210" y="250" text-anchor="middle" font-family="Bricolage Grotesque" font-weight="800" font-size="16" fill="#241C35">' +
          (senior ? 'Dev machine' : 'Arcade cabinet') + '</text>' +
      '</svg></div>';
  }

  root.ThinkaBenchArt = {
    underside: underside,
    tray: tray,
    nodeButton: nodeButton,
    chassis: chassis,
    nodeGraph: nodeGraph,
    fileIcon: fileIcon,
    machineChassis: machineChassis,
    icon: icon
  };
})(typeof window !== 'undefined' ? window : globalThis);
