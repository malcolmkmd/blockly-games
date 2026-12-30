/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Thinka Quest enemies and the bubble ability (Cycle 20).
 *
 * Friendly movers follow a fixed, visible path. After every block Thinka Bot
 * plays, each awake foe steps to the next square on its path. A bubble pickup
 * (A) unlocks Freeze: the foe on the square ahead stops, and Thinka Bot can
 * walk past. Same rules in the 3D worlds, Cloud Hop, the simple view and the
 * level checker.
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

  function startBubbles(lv) {
    var bag = {};
    (lv.bubbles || []).forEach(function(b) { bag[b[0] + ',' + b[1]] = true; });
    return bag;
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

  function collect(lv, st) {
    var k = st.x + ',' + st.y;
    if (st.bubbles && st.bubbles[k]) {
      var left = {};
      for (var b in st.bubbles) if (b !== k) left[b] = true;
      st.bubbles = left;
      st.ability = true;
      return [st.x, st.y];
    }
    return null;
  }

  function ahead(st, dx, dy) {
    return {x: st.x + dx, y: st.y + dy};
  }

  /** Freeze the awake foe on the square ahead. Needs the bubble. */
  function freezeAhead(st, dx, dy) {
    if (!st.ability) return {ok: false, reason: 'Pick up the bubble first.', tip: 'Walk onto the bubble, then Freeze.'};
    var cell = ahead(st, dx, dy);
    var list = st.foes || [];
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      if (!f.gone && f.x === cell.x && f.y === cell.y) {
        if (f.frozen) return {ok: false, reason: 'That friend is already frozen.', tip: 'Walk past, or freeze another one.'};
        f.frozen = true;
        return {ok: true, foe: i, at: [f.x, f.y]};
      }
    }
    return {ok: false, reason: 'No one to freeze there.', tip: 'Face a puff, then Freeze.'};
  }

  function afterAct(lv, st) {
    var got = collect(lv, st);
    if (hit(st)) {
      return {ok: false, reason: 'Oops! A puff is on that square.', tip: 'Wait, or take another path.', bubble: got};
    }
    return {ok: true, bubble: got};
  }

  /** Foes step first so a Wait lets a child see the new square, then walk. */
  function beforeAct(st) {
    tick(st);
    if (hit(st)) {
      return {ok: false, reason: 'Oops! A puff bumped Thinka Bot.', tip: 'Wait until the path is clear.'};
    }
    return {ok: true};
  }

  function stateKey(st) {
    var foes = (st.foes || []).map(function(f) {
      return f.x + ':' + f.y + ':' + f.i + (f.frozen ? 'F' : '') + (f.gone ? 'G' : '');
    }).join(';');
    var bubbles = st.bubbles ? Object.keys(st.bubbles).sort().join('|') : '';
    return foes + '/' + (st.ability ? 'A' : '') + '/' + bubbles;
  }

  function attach(st, lv) {
    st.foes = startFoes(lv);
    st.bubbles = startBubbles(lv);
    st.ability = false;
    return st;
  }

  var api = {
    cloneFoes: cloneFoes,
    startFoes: startFoes,
    startBubbles: startBubbles,
    snapFoes: snapFoes,
    liveAt: liveAt,
    hit: hit,
    tick: tick,
    collect: collect,
    freezeAhead: freezeAhead,
    afterAct: afterAct,
    beforeAct: beforeAct,
    stateKey: stateKey,
    attach: attach
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ThinkaQuestFoes = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
