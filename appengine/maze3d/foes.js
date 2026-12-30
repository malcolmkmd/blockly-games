/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Thinka Quest enemies and the bubble abilities (Cycle 20 Freeze, Cycle 25 Pop).
 *
 * Friendly movers follow a fixed, visible path. After every block Thinka Bot
 * plays, each awake foe steps to the next square on its path. A bubble pickup
 * (A) unlocks Freeze: the foe on the square ahead stops, and Thinka Bot can
 * walk past. A pop orb (O) unlocks Pop: the foe on the square ahead leaves in
 * a burst of bubbles. Same rules in the 3D worlds, Cloud Hop, the simple view
 * and the level checker.
 */
(function(root) {
  'use strict';

  function cloneFoes(list) {
    return (list || []).map(function(f) {
      return {kind: f.kind, x: f.x, y: f.y, i: f.i, frozen: !!f.frozen, gone: !!f.gone,
        path: f.path};
    });
  }

  function startFoes(lv) {
    return (lv.foes || []).map(function(f) {
      var path = f.path || [];
      var p = path[0] || [0, 0];
      return {kind: f.kind || 'puff', x: p[0], y: p[1], i: 0, frozen: false, gone: false, path: path};
    });
  }

  function bagOf(list) {
    var bag = {};
    (list || []).forEach(function(b) { bag[b[0] + ',' + b[1]] = true; });
    return bag;
  }

  function startBubbles(lv) {
    return bagOf(lv.bubbles);
  }

  function startOrbs(lv) {
    return bagOf(lv.orbs);
  }

  function snapFoes(st) {
    return cloneFoes(st.foes);
  }

  function liveAt(st, x, y) {
    var list = st.foes || [];
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      if (!f.gone && !f.frozen && f.x === x && f.y === y) return f;
    }
    return null;
  }

  function hit(st) {
    return !!liveAt(st, st.x, st.y);
  }

  function tick(st) {
    (st.foes || []).forEach(function(f) {
      if (f.frozen || f.gone || !f.path || f.path.length < 2) return;
      f.i = (f.i + 1) % f.path.length;
      f.x = f.path[f.i][0];
      f.y = f.path[f.i][1];
    });
  }

  function takeFrom(bag, key) {
    var left = {};
    for (var b in bag) if (b !== key) left[b] = true;
    return left;
  }

  function collect(lv, st) {
    var k = st.x + ',' + st.y;
    var got = {bubble: null, orb: null};
    if (st.bubbles && st.bubbles[k]) {
      st.bubbles = takeFrom(st.bubbles, k);
      st.ability = true;
      got.bubble = [st.x, st.y];
    }
    if (st.orbs && st.orbs[k]) {
      st.orbs = takeFrom(st.orbs, k);
      st.popReady = true;
      got.orb = [st.x, st.y];
    }
    return got;
  }

  function ahead(st, dx, dy) {
    return {x: st.x + dx, y: st.y + dy};
  }

  function foeAhead(st, dx, dy) {
    var cell = ahead(st, dx, dy);
    var list = st.foes || [];
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      if (!f.gone && f.x === cell.x && f.y === cell.y) return {foe: f, i: i};
    }
    return null;
  }

  /** Freeze the awake foe on the square ahead. Needs the bubble. */
  function freezeAhead(st, dx, dy) {
    if (!st.ability) return {ok: false, reason: 'Pick up the bubble first.', tip: 'Walk onto the bubble, then Freeze.'};
    var hitFoe = foeAhead(st, dx, dy);
    if (!hitFoe) return {ok: false, reason: 'No one to freeze there.', tip: 'Face a friend, then Freeze.'};
    if (hitFoe.foe.frozen) return {ok: false, reason: 'That friend is already frozen.', tip: 'Walk past, or freeze another one.'};
    hitFoe.foe.frozen = true;
    return {ok: true, foe: hitFoe.i, at: [hitFoe.foe.x, hitFoe.foe.y]};
  }

  /** Pop the foe on the square ahead. Needs the pop orb. Friendly: they leave in bubbles. */
  function popAhead(st, dx, dy) {
    if (!st.popReady) return {ok: false, reason: 'Pick up the pop first.', tip: 'Walk onto the pop, then Pop.'};
    var hitFoe = foeAhead(st, dx, dy);
    if (!hitFoe) return {ok: false, reason: 'No one to pop there.', tip: 'Face a friend, then Pop.'};
    hitFoe.foe.gone = true;
    hitFoe.foe.frozen = false;
    return {ok: true, foe: hitFoe.i, at: [hitFoe.foe.x, hitFoe.foe.y]};
  }

  function afterAct(lv, st) {
    var got = collect(lv, st);
    if (hit(st)) {
      return {ok: false, reason: 'Oops! A friend is on that square.', tip: 'Wait, Pop, Freeze, or take another path.',
        bubble: got.bubble, orb: got.orb};
    }
    return {ok: true, bubble: got.bubble, orb: got.orb};
  }

  /** Foes step first so a Wait lets a child see the new square, then walk. */
  function beforeAct(st) {
    tick(st);
    if (hit(st)) {
      return {ok: false, reason: 'Oops! A friend bumped Thinka Bot.', tip: 'Wait until the path is clear.'};
    }
    return {ok: true};
  }

  function keysOf(bag) {
    return bag ? Object.keys(bag).sort().join('|') : '';
  }

  function stateKey(st) {
    var foes = (st.foes || []).map(function(f) {
      return f.x + ':' + f.y + ':' + f.i + (f.frozen ? 'F' : '') + (f.gone ? 'G' : '');
    }).join(';');
    return foes + '/' + (st.ability ? 'A' : '') + '/' + keysOf(st.bubbles) +
      '/' + (st.popReady ? 'P' : '') + '/' + keysOf(st.orbs);
  }

  function attach(st, lv) {
    st.foes = startFoes(lv);
    st.bubbles = startBubbles(lv);
    st.orbs = startOrbs(lv);
    st.ability = false;
    st.popReady = false;
    return st;
  }

  var api = {
    cloneFoes: cloneFoes,
    startFoes: startFoes,
    startBubbles: startBubbles,
    startOrbs: startOrbs,
    snapFoes: snapFoes,
    liveAt: liveAt,
    hit: hit,
    tick: tick,
    collect: collect,
    freezeAhead: freezeAhead,
    popAhead: popAhead,
    afterAct: afterAct,
    beforeAct: beforeAct,
    stateKey: stateKey,
    attach: attach
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ThinkaQuestFoes = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
