/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @fileoverview Seeded Firefly Pop beatmaps, timing windows, and grades.
 *
 * Pure numbers: no DOM. Tests load this file in node. Every play draws a
 * new seed so the veld never repeats the same pattern twice.
 */
'use strict';

goog.provide('Arcade.Beatmap');


/**
 * Fixed timing windows in milliseconds, measured from the moment the
 * approach ring meets the firefly. Wider for younger bands.
 * @type {!Object<string, !{perfect: number, great: number, ok: number}>}
 */
Arcade.Beatmap.WINDOWS = {
  'foundation': {perfect: 150, great: 300, ok: 450},
  'intermediate': {perfect: 100, great: 200, ok: 300},
  'senior': {perfect: 70, great: 140, ok: 200},
};

/**
 * Approach time in ms from level 1 to level 6, per band.
 * @type {!Object<string, !Array<number>>}
 */
Arcade.Beatmap.APPROACH = {
  'foundation': [1800, 1720, 1640, 1560, 1480, 1400],
  'intermediate': [1500, 1400, 1300, 1200, 1100, 1000],
  'senior': [1200, 1110, 1020, 930, 840, 750],
};

/**
 * Beats per minute for the synth pulse.
 * @type {!Object<string, number>}
 */
Arcade.Beatmap.BPM = {
  'foundation': 80,
  'intermediate': 100,
  'senior': 120,
};

/**
 * Relax waits this long after the ring closes before a late click is a miss.
 * @type {number}
 */
Arcade.Beatmap.RELAX_LATE_MS = 2000;

/**
 * Share of slider frames the pointer must stay near the follow-ball.
 * @type {number}
 */
Arcade.Beatmap.SLIDER_KEEP = 0.6;

/**
 * Follow radius as a multiple of the circle radius.
 * @type {number}
 */
Arcade.Beatmap.SLIDER_RADIUS = 2.4;


/**
 * Mulberry32 seeded RNG. Same seed, same map.
 * @param {number} seed Integer seed.
 * @returns {function(): number} RNG returning [0, 1).
 */
Arcade.Beatmap.rng = function(seed) {
  let a = (seed >>> 0) || 1;
  return function() {
    a |= 0;
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
};


/**
 * Clamp a band name.
 * @param {string} band Requested band.
 * @returns {string} Known band.
 */
Arcade.Beatmap.bandName = function(band) {
  if (band === 'intermediate' || band === 'senior') {
    return band;
  }
  return 'foundation';
};


/**
 * Timing windows for a band.
 * @param {string} band Age band.
 * @returns {!{perfect: number, great: number, ok: number}} Windows.
 */
Arcade.Beatmap.windowsFor = function(band) {
  return Arcade.Beatmap.WINDOWS[Arcade.Beatmap.bandName(band)];
};


/**
 * Approach time for a band and level, optionally eased by mastery.
 * @param {string} band Age band.
 * @param {number} level 1-based level.
 * @param {string=} path 'practice', 'fast', or ''.
 * @returns {number} Milliseconds.
 */
Arcade.Beatmap.approachMs = function(band, level, path) {
  const list = Arcade.Beatmap.APPROACH[Arcade.Beatmap.bandName(band)];
  const idx = Math.max(0, Math.min(list.length - 1, (level || 1) - 1));
  let ms = list[idx];
  if (path === 'practice') {
    ms = Math.round(ms * 1.18);
  } else if (path === 'fast') {
    ms = Math.round(ms * 0.92);
  }
  return ms;
};


/**
 * Circle diameter. Foundation never drops below 80px.
 * @param {string} band Age band.
 * @param {number} sizePx Level size.
 * @param {string=} path Mastery path.
 * @returns {number} Pixels.
 */
Arcade.Beatmap.circleSize = function(band, sizePx, path) {
  let size = sizePx || 80;
  if (Arcade.Beatmap.bandName(band) === 'foundation') {
    size = Math.max(80, size);
  }
  if (path === 'practice') {
    size = Math.round(size * 1.16);
  } else if (path === 'fast') {
    size = Math.round(size * 0.94);
  }
  return size;
};


/**
 * Beat length in ms.
 * @param {string} band Age band.
 * @returns {number} Milliseconds per beat.
 */
Arcade.Beatmap.beatMs = function(band) {
  const bpm = Arcade.Beatmap.BPM[Arcade.Beatmap.bandName(band)] || 80;
  return Math.round(60000 / bpm);
};


/**
 * Judge a click against the hit time.
 * @param {number} dt Click time minus hitAt, in ms. Negative is early.
 * @param {!{perfect: number, great: number, ok: number}} windows Band windows.
 * @param {boolean} relax True to accept a late click as OK.
 * @returns {string} Perfect, Great, OK, early, or miss.
 */
Arcade.Beatmap.judge = function(dt, windows, relax) {
  const win = windows || Arcade.Beatmap.WINDOWS.foundation;
  if (dt < -win.ok) {
    return 'early';
  }
  const lateLimit = relax ? Arcade.Beatmap.RELAX_LATE_MS : win.ok;
  if (dt > lateLimit) {
    return 'miss';
  }
  const abs = Math.abs(dt);
  if (abs <= win.perfect) {
    return 'Perfect';
  }
  if (abs <= win.great) {
    return 'Great';
  }
  if (dt <= win.ok || (relax && dt <= Arcade.Beatmap.RELAX_LATE_MS)) {
    return 'OK';
  }
  return 'miss';
};


/**
 * Base points for a judgement label.
 * @param {string} label Perfect, Great, or OK.
 * @returns {number} Points before the combo multiplier.
 */
Arcade.Beatmap.basePoints = function(label) {
  if (label === 'Perfect') {
    return 300;
  }
  if (label === 'Great') {
    return 100;
  }
  if (label === 'OK') {
    return 50;
  }
  return 0;
};


/**
 * Combo multiplier: 1 + combo/25, capped at 2.
 * @param {number} combo Combo after this hit.
 * @returns {number} Multiplier.
 */
Arcade.Beatmap.comboMult = function(combo) {
  const n = Math.max(0, combo || 0);
  return Math.min(2, 1 + n / 25);
};


/**
 * Letter grade for seniors. S needs 95% and a full combo.
 * @param {number} accuracy Percent 0-100.
 * @param {boolean} fullCombo True if there were no misses.
 * @returns {string} S, A, B, C, or D.
 */
Arcade.Beatmap.grade = function(accuracy, fullCombo) {
  const acc = accuracy || 0;
  if (acc >= 95 && fullCombo) {
    return 'S';
  }
  if (acc >= 90) {
    return 'A';
  }
  if (acc >= 75) {
    return 'B';
  }
  if (acc >= 70) {
    return 'C';
  }
  return 'D';
};


/**
 * Weighted accuracy from judgement counts.
 * @param {!Object} counts {perfect, great, ok, miss}.
 * @returns {number} Percent 0-100.
 */
Arcade.Beatmap.accuracy = function(counts) {
  const c = counts || {};
  const p = c.perfect || 0;
  const g = c.great || 0;
  const o = c.ok || 0;
  const m = c.miss || 0;
  const total = p + g + o + m;
  if (!total) {
    return 100;
  }
  return ((p * 300 + g * 100 + o * 50) / (total * 300)) * 100;
};


/**
 * True when the pointer stayed on the follow-ball long enough.
 * @param {number} tracked Frames inside the follow radius.
 * @param {number} frames Frames sampled.
 * @returns {boolean} Trail kept.
 */
Arcade.Beatmap.sliderKept = function(tracked, frames) {
  if (!frames) {
    return false;
  }
  return (tracked / frames) >= Arcade.Beatmap.SLIDER_KEEP;
};


/**
 * Point on a quadratic path. path is [x0,y0, qx,qy, x1,y1] in 0-1 fractions.
 * @param {!Array<number>} path Quadratic path.
 * @param {number} u 0 at head, 1 at tail.
 * @returns {{x: number, y: number}} Point.
 */
Arcade.Beatmap.quadPoint = function(path, u) {
  const t = Math.max(0, Math.min(1, u));
  const a = (1 - t) * (1 - t);
  const b = 2 * (1 - t) * t;
  const c = t * t;
  return {
    x: a * path[0] + b * path[2] + c * path[4],
    y: a * path[1] + b * path[3] + c * path[5],
  };
};


/**
 * Clamp a stage fraction so circles stay inside a 48px-ish margin.
 * @param {number} v Fraction.
 * @param {number} margin Margin fraction.
 * @returns {number} Clamped fraction.
 * @private
 */
Arcade.Beatmap.clamp_ = function(v, margin) {
  return Math.max(margin, Math.min(1 - margin, v));
};


/**
 * Build a seeded beatmap for one Pop level.
 * @param {number} seed Integer seed.
 * @param {!Object} spec {level, rounds, size, band, moths, path, relax}.
 * @returns {!Object} Map with notes, moths, beatMs, approachMs, seed.
 */
Arcade.Beatmap.generate = function(seed, spec) {
  spec = spec || {};
  const band = Arcade.Beatmap.bandName(spec.band);
  const level = Math.max(1, Math.min(6, spec.level || 1));
  const path = spec.path || '';
  const rng = Arcade.Beatmap.rng(seed);
  const beat = Arcade.Beatmap.beatMs(band);
  const approach = Arcade.Beatmap.approachMs(band, level, path);
  const size = Arcade.Beatmap.circleSize(band, spec.size || 100, path);
  const rounds = Math.max(4, spec.rounds || 8);
  const margin = 0.14;
  const notes = [];
  const kindsCycle = Arcade.Beatmap.kindsForLevel_(level, path);
  let t = approach + beat;
  let group = 0;
  let nInGroup = 1;
  let placed = 0;

  while (placed < rounds) {
    const kindName = kindsCycle[group % kindsCycle.length];
    const col = group % 4;
    const cx = Arcade.Beatmap.clamp_(0.22 + rng() * 0.56, margin);
    const cy = Arcade.Beatmap.clamp_(0.24 + rng() * 0.5, margin);
    const ang = rng() * Math.PI * 2;
    const step = 0.18 + rng() * 0.04;
    let count = 3;
    if (kindName === 'line' || kindName === 'zig') {
      count = 3 + Math.floor(rng() * 2);
    }
    if (kindName === 'slider' || kindName === 'reverse' ||
        kindName === 'hold' || kindName === 'double' ||
        kindName === 'gold' || kindName === 'spinner') {
      count = 1;
    }
    count = Math.min(count, rounds - placed);

    for (let i = 0; i < count; i++) {
      let x = cx;
      let y = cy;
      if (kindName === 'line') {
        x = cx + Math.cos(ang) * step * i;
        y = cy + Math.sin(ang) * step * i;
      } else if (kindName === 'tri') {
        const a = ang + i * 2.094;
        x = cx + Math.cos(a) * step;
        y = cy + Math.sin(a) * step;
      } else if (kindName === 'zig') {
        x = cx + (i - 1) * step;
        y = cy + ((i % 2) ? -1 : 1) * step * 0.7;
      } else if (kindName === 'arc' || kindName === 'star') {
        const a = ang + (i / Math.max(1, count)) * Math.PI * 1.6;
        const r = kindName === 'star' ? (i % 2 ? 0.1 : 0.2) : 0.16;
        x = 0.5 + Math.cos(a) * r;
        y = 0.5 + Math.sin(a) * r * 0.85;
      }
      x = Arcade.Beatmap.clamp_(x, margin);
      y = Arcade.Beatmap.clamp_(y, margin);

      let kind = 'single';
      if (kindName === 'hold') {
        kind = 'hold';
      } else if (kindName === 'slider' || kindName === 'reverse') {
        kind = 'slider';
      } else if (kindName === 'double') {
        kind = 'double';
      } else if (kindName === 'gold') {
        kind = 'gold';
      } else if (kindName === 'spinner') {
        kind = 'spinner';
      }

      const note = {
        n: nInGroup,
        x: x,
        y: y,
        kind: kind,
        size: size,
        group: group,
        col: col,
        hitAt: t,
        born: t - approach,
        life: approach,
      };
      if (kind === 'slider') {
        const len = 0.16 + rng() * 0.08;
        const ex = Arcade.Beatmap.clamp_(x + Math.cos(ang) * len, margin);
        const ey = Arcade.Beatmap.clamp_(y + Math.sin(ang) * len, margin);
        const qx = Arcade.Beatmap.clamp_((x + ex) / 2 + Math.cos(ang + 1.57) * 0.1, margin);
        const qy = Arcade.Beatmap.clamp_((y + ey) / 2 + Math.sin(ang + 1.57) * 0.1, margin);
        note.path = [x, y, qx, qy, ex, ey];
        note.dur = beat * 2;
        note.reverse = kindName === 'reverse';
        t += beat * 3;
      } else if (kind === 'spinner') {
        note.dur = beat * 4;
        t += beat * 4;
      } else if (kind === 'hold') {
        note.holdMs = beat * 2;
        t += beat * 2;
      } else {
        t += beat;
      }
      notes.push(note);
      nInGroup++;
      placed++;
    }
    group++;
    nInGroup = 1;
    t += Math.round(beat * 0.5);
  }

  const moths = [];
  const mothCount = path === 'practice' ? 0 : (spec.moths || 0);
  for (let m = 0; m < mothCount; m++) {
    moths.push({
      x: Arcade.Beatmap.clamp_(0.18 + rng() * 0.64, margin),
      y: Arcade.Beatmap.clamp_(0.2 + rng() * 0.55, margin),
      size: Math.round(size * 0.7),
      born: approach + m * beat * 3,
    });
  }

  return {
    seed: seed >>> 0,
    band: band,
    level: level,
    beatMs: beat,
    approachMs: approach,
    size: size,
    notes: notes,
    moths: moths,
    durationMs: t + approach,
  };
};


/**
 * Pattern names available at a level. Later levels mix more verbs.
 * @param {number} level Level number.
 * @param {string} path Mastery path.
 * @returns {!Array<string>} Pattern names.
 * @private
 */
Arcade.Beatmap.kindsForLevel_ = function(level, path) {
  if (path === 'practice' || level <= 1) {
    return ['line', 'tri', 'arc'];
  }
  if (level === 2) {
    return ['line', 'zig', 'tri', 'arc'];
  }
  if (level === 3) {
    return ['line', 'hold', 'slider', 'tri'];
  }
  if (level === 4) {
    return ['zig', 'double', 'hold', 'slider', 'arc'];
  }
  if (level === 5) {
    return ['star', 'gold', 'slider', 'reverse', 'double', 'hold'];
  }
  return ['star', 'spinner', 'gold', 'reverse', 'double', 'slider', 'zig'];
};


/**
 * Pick a mastery path from the last saved stars for this storage+level.
 * 3 stars on the first try offers a faster lane next time. 1 star or a
 * miss-heavy round offers a slightly easier practice map.
 * @param {number} stars Last stars, 0-3.
 * @param {number} misses Last miss count.
 * @returns {string} 'practice', 'fast', or ''.
 */
Arcade.Beatmap.pathFor = function(stars, misses) {
  if ((stars || 0) >= 3 && (misses || 0) === 0) {
    return 'fast';
  }
  if ((stars || 0) <= 1 || (misses || 0) >= 3) {
    return 'practice';
  }
  return '';
};
