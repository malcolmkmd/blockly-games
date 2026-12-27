/**
 * @license
 * Copyright 2014 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @fileoverview JavaScript for correctly linking the title link.
 * @author fraser@google.com (Neil Fraser)
 */
'use strict';

(function() {
  // Offline-first: always use the HTML filename (file:// and static hosts).
  // Relative hrefs only (setAttribute, so the link never turns absolute).
  ['back', 'aboutHome'].forEach(function(id) {
    var link = document.getElementById(id);
    if (link) {
      link.setAttribute('href', 'index.html' + location.search);
    }
  });
})();
