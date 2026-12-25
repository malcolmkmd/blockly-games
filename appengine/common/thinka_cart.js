/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * The child's Term 1 cart. Stored as thinkaCart_t1 so class sync
 * carries the machine, and later the hero and code, to another laptop.
 */
(function(root) {
  var KEY = 'thinkaCart_t1';

  function store() {
    try {
      return root.localStorage;
    } catch (err) {
      return null;
    }
  }

  function empty(grade) {
    return {
      v: 1,
      grade: Number(grade) || 0,
      title: '',
      controls: '',
      machine: null,
      hero: null,
      story: '',
      versions: [],
      bugs: [],
      credits: [],
      launchedAt: 0
    };
  }

  function read() {
    var local = store();
    var raw;
    var data;
    if (!local) {
      return empty(0);
    }
    try {
      raw = local.getItem(KEY);
      data = raw ? JSON.parse(raw) : null;
    } catch (err) {
      data = null;
    }
    if (!data || typeof data !== 'object') {
      return empty(0);
    }
    data.v = 1;
    return data;
  }

  function write(cart) {
    var local = store();
    if (!local) {
      return cart;
    }
    try {
      local.setItem(KEY, JSON.stringify(cart));
    } catch (err) {
      // Quota. The next laptop still has the last good save.
    }
    return cart;
  }

  function patch(path, value) {
    var cart = read();
    var parts = String(path || '').split('.');
    var cursor = cart;
    var i;
    if (!path) {
      return cart;
    }
    for (i = 0; i < parts.length - 1; i++) {
      if (!cursor[parts[i]] || typeof cursor[parts[i]] !== 'object') {
        cursor[parts[i]] = {};
      }
      cursor = cursor[parts[i]];
    }
    cursor[parts[parts.length - 1]] = value;
    return write(cart);
  }

  function version(tag) {
    var cart = read();
    cart.versions = cart.versions || [];
    cart.versions.push({
      tag: String(tag || ''),
      week: 1,
      at: Math.floor(Date.now() / 1000)
    });
    return write(cart);
  }

  root.ThinkaCart = {
    KEY: KEY,
    read: read,
    write: write,
    patch: patch,
    version: version,
    empty: empty
  };
})(typeof window !== 'undefined' ? window : globalThis);
