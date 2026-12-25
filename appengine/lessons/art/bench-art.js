/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
(function(root) {
  function underside(screws) {
    var dots = '';
    var i;
    var spots = [[70, 48], [250, 48], [70, 168], [250, 168]];
    for (i = 0; i < screws; i++) {
      dots += '<circle class="bn-screw" data-screw="' + i + '" data-critical cx="' +
          spots[i][0] + '" cy="' + spots[i][1] +
          '" r="14" fill="#E6DBC6" stroke="#241C35" stroke-width="3"/>' +
          '<path d="M' + (spots[i][0] - 6) + ' ' + spots[i][1] + 'h12" stroke="#241C35" stroke-width="2"/>';
    }
    return '<svg class="bn-art" viewBox="0 0 320 220" role="img" aria-label="Laptop underside">' +
      '<rect x="24" y="20" width="272" height="180" rx="18" fill="#F2EADB" stroke="#241C35" stroke-width="4"/>' +
      '<rect x="48" y="78" width="90" height="54" rx="8" fill="#E6DBC6" stroke="#241C35" stroke-width="3"/>' +
      '<rect x="168" y="86" width="100" height="18" rx="4" fill="#8E86A0"/>' +
      '<rect x="168" y="112" width="100" height="18" rx="4" fill="#8E86A0"/>' +
      dots + '</svg>';
  }

  function tray() {
    return '<div class="bn-tray" data-drop="tray" data-critical>Screw tray</div>';
  }

  function nodeButton(node) {
    return '<button type="button" class="bn-node" data-node="' + node.id +
        '" data-critical><b>' + node.label + '</b><small>' + node.role + '</small></button>';
  }

  root.ThinkaBenchArt = {
    underside: underside,
    tray: tray,
    nodeButton: nodeButton
  };
})(typeof window !== 'undefined' ? window : globalThis);
