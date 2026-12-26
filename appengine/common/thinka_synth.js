/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * ThinkaSynth — 100% offline Web Audio API synthesizer extending ThinkaSfx.
 * Zero audio files, zero network calls. Respects ThinkaSfx mute state and
 * starts cleanly on first user gesture.
 */
(function(root) {
  'use strict';

  var LESSON_KEY = 'thinkaSfxMuted';
  var ctx = null;
  var master = null;
  var noiseBuffer = null;
  var unlocked = false;
  var muted = false;

  var NOTE_SEMI = {
    C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5,
    'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11
  };

  function noteToFreq(note) {
    if (typeof note === 'number' && isFinite(note)) return note;
    if (!note || typeof note !== 'string') return 261.63;
    var m = /^([A-Ga-g][#b]?)(-?\d)$/.exec(note.trim());
    if (!m) return 261.63;
    var key = m[1].charAt(0).toUpperCase() + m[1].slice(1);
    var semi = NOTE_SEMI[key];
    if (semi === undefined) return 261.63;
    var oct = parseInt(m[2], 10);
    var midi = (oct + 1) * 12 + semi;
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function readMuted() {
    try {
      if (root.ThinkaSfx && typeof root.ThinkaSfx.isMuted === 'function') {
        if (root.ThinkaSfx.isMuted()) return true;
      }
    } catch (e) {}
    return muted;
  }

  function setMuted(val) {
    muted = !!val;
    try {
      if (root.localStorage) {
        root.localStorage.setItem(LESSON_KEY, muted ? '1' : '0');
      }
    } catch (e) {}
    if (master && ctx) {
      try {
        master.gain.setTargetAtTime(muted ? 0.0001 : 0.42, ctx.currentTime, 0.015);
      } catch (e) {}
    }
    return muted;
  }

  function getContext() {
    var Ctor = root.AudioContext || root.webkitAudioContext;
    if (!Ctor) return null;
    if (!ctx) {
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = readMuted() ? 0.0001 : 0.42;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended' && ctx.resume) {
      try { ctx.resume(); } catch (e) {}
    }
    return ctx;
  }

  function getNoiseBuffer(ac) {
    if (noiseBuffer && noiseBuffer.sampleRate === ac.sampleRate) return noiseBuffer;
    var len = Math.floor(ac.sampleRate * 0.5);
    var buf = ac.createBuffer(1, len, ac.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBuffer = buf;
    return buf;
  }

  function unlock() {
    unlocked = true;
    try {
      if (root.ThinkaSfx && typeof root.ThinkaSfx.unlock === 'function') {
        root.ThinkaSfx.unlock();
      }
    } catch (e) {}
    return getContext();
  }

  function canPlay() {
    if (readMuted()) return null;
    var ac = getContext();
    if (!ac) return null;
    return ac;
  }

  function kick(when, vol) {
    var ac = canPlay();
    if (!ac) return;
    var t = when != null ? when : ac.currentTime;
    var v = vol != null ? vol : 0.85;
    var osc = ac.createOscillator();
    var gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(155, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    gain.gain.setValueAtTime(v, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + 0.3);
  }

  function snare(when, vol) {
    var ac = canPlay();
    if (!ac) return;
    var t = when != null ? when : ac.currentTime;
    var v = vol != null ? vol : 0.55;
    // Noise burst
    var src = ac.createBufferSource();
    src.buffer = getNoiseBuffer(ac);
    var hp = ac.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1100, t);
    var ng = ac.createGain();
    ng.gain.setValueAtTime(v, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    src.connect(hp);
    hp.connect(ng);
    ng.connect(master);
    src.start(t);
    src.stop(t + 0.19);
    // Body tone
    var osc = ac.createOscillator();
    var og = ac.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(195, t);
    osc.frequency.exponentialRampToValueAtTime(115, t + 0.08);
    og.gain.setValueAtTime(v * 0.65, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(og);
    og.connect(master);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  function hihat(when, vol, open) {
    var ac = canPlay();
    if (!ac) return;
    var t = when != null ? when : ac.currentTime;
    var v = vol != null ? vol : 0.32;
    var dur = open ? 0.22 : 0.065;
    var src = ac.createBufferSource();
    src.buffer = getNoiseBuffer(ac);
    var hp = ac.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(6500, t);
    var gain = ac.createGain();
    gain.gain.setValueAtTime(v, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(hp);
    hp.connect(gain);
    gain.connect(master);
    src.start(t);
    src.stop(t + dur + 0.01);
  }

  function clap(when, vol) {
    var ac = canPlay();
    if (!ac) return;
    var t = when != null ? when : ac.currentTime;
    var v = vol != null ? vol : 0.45;
    var offsets = [0, 0.012, 0.024];
    for (var i = 0; i < offsets.length; i++) {
      var st = t + offsets[i];
      var src = ac.createBufferSource();
      src.buffer = getNoiseBuffer(ac);
      var bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1400, st);
      bp.Q.value = 1.4;
      var gain = ac.createGain();
      var dur = i === 2 ? 0.16 : 0.025;
      gain.gain.setValueAtTime(v * (i === 2 ? 1.0 : 0.65), st);
      gain.gain.exponentialRampToValueAtTime(0.001, st + dur);
      src.connect(bp);
      bp.connect(gain);
      gain.connect(master);
      src.start(st);
      src.stop(st + dur + 0.01);
    }
  }

  function logdrum(when, note, vol) {
    var ac = canPlay();
    if (!ac) return;
    var t = when != null ? when : ac.currentTime;
    var v = vol != null ? vol : 0.72;
    var f = noteToFreq(note || 'G2');
    // Signature Amapiano log-drum woody knock + pitch bend sub
    var osc = ac.createOscillator();
    var gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f * 2.1, t);
    osc.frequency.exponentialRampToValueAtTime(f, t + 0.045);
    osc.frequency.exponentialRampToValueAtTime(f * 0.94, t + 0.34);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(v, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + 0.38);
    // Woody transient
    var tri = ac.createOscillator();
    var tg = ac.createGain();
    tri.type = 'triangle';
    tri.frequency.setValueAtTime(f * 3.0, t);
    tri.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.035);
    tg.gain.setValueAtTime(v * 0.32, t);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    tri.connect(tg);
    tg.connect(master);
    tri.start(t);
    tri.stop(t + 0.065);
  }

  function marimba(when, note, vol) {
    var ac = canPlay();
    if (!ac) return;
    var t = when != null ? when : ac.currentTime;
    var v = vol != null ? vol : 0.48;
    var f = noteToFreq(note || 'C5');
    var osc = ac.createOscillator();
    var g = ac.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + 0.3);
    // 4th harmonic mallet ping
    var ov = ac.createOscillator();
    var og = ac.createGain();
    ov.type = 'sine';
    ov.frequency.setValueAtTime(f * 4, t);
    og.gain.setValueAtTime(v * 0.16, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    ov.connect(og);
    og.connect(master);
    ov.start(t);
    ov.stop(t + 0.055);
  }

  function bass(when, note, dur, vol) {
    var ac = canPlay();
    if (!ac) return;
    var t = when != null ? when : ac.currentTime;
    var d = dur != null ? dur : 0.24;
    var v = vol != null ? vol : 0.42;
    var f = noteToFreq(note || 'C2');
    var osc = ac.createOscillator();
    var lp = ac.createBiquadFilter();
    var g = ac.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f, t);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(620, t);
    lp.frequency.exponentialRampToValueAtTime(190, t + d);
    lp.Q.value = 3.0;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + d);
    osc.connect(lp);
    lp.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + d + 0.02);
  }

  function lead(when, note, dur, vol) {
    var ac = canPlay();
    if (!ac) return;
    var t = when != null ? when : ac.currentTime;
    var d = dur != null ? dur : 0.22;
    var v = vol != null ? vol : 0.30;
    var f = noteToFreq(note || 'E4');
    var osc = ac.createOscillator();
    var lp = ac.createBiquadFilter();
    var g = ac.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(f, t);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2200, t);
    lp.frequency.exponentialRampToValueAtTime(750, t + d);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(v, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + d);
    osc.connect(lp);
    lp.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + d + 0.02);
  }

  function trigger(inst, when, opts) {
    opts = opts || {};
    switch (inst) {
      case 'kick': return kick(when, opts.vol);
      case 'snare': return snare(when, opts.vol);
      case 'hihat':
      case 'hat': return hihat(when, opts.vol, !!opts.open);
      case 'clap': return clap(when, opts.vol);
      case 'logdrum': return logdrum(when, opts.note || 'G2', opts.vol);
      case 'marimba': return marimba(when, opts.note || 'C5', opts.vol);
      case 'bass': return bass(when, opts.note || 'C2', opts.dur || 0.24, opts.vol);
      case 'lead': return lead(when, opts.note || 'G4', opts.dur || 0.22, opts.vol);
      default: return;
    }
  }

  // --- Game SFX helpers ---
  function soccerKick() {
    var ac = canPlay();
    if (!ac) return;
    var t = ac.currentTime;
    kick(t, 0.7);
    snare(t + 0.005, 0.15);
  }

  function soccerWhistle() {
    var ac = canPlay();
    if (!ac) return;
    var t = ac.currentTime;
    var osc = ac.createOscillator();
    var lfo = ac.createOscillator();
    var lfoGain = ac.createGain();
    var g = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2650, t);
    lfo.frequency.value = 34;
    lfoGain.gain.value = 85;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.22, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    lfo.start(t);
    osc.stop(t + 0.34);
    lfo.stop(t + 0.34);
  }

  function soccerCheer() {
    var ac = canPlay();
    if (!ac) return;
    var t = ac.currentTime;
    var notes = ['C5', 'E5', 'G5', 'C6'];
    for (var i = 0; i < notes.length; i++) {
      marimba(t + i * 0.075, notes[i], 0.36);
    }
    clap(t + 0.18, 0.32);
    clap(t + 0.32, 0.36);
  }

  function soccerBounce() {
    var ac = canPlay();
    if (!ac) return;
    var t = ac.currentTime;
    logdrum(t, 'D3', 0.4);
  }

  function laserClick() {
    var ac = canPlay();
    if (!ac) return;
    var t = ac.currentTime;
    var osc = ac.createOscillator();
    var g = ac.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(980, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.055);
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  function laserHum(freq) {
    var ac = canPlay();
    if (!ac) return;
    var t = ac.currentTime;
    var osc = ac.createOscillator();
    var g = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq || 320, t);
    osc.frequency.exponentialRampToValueAtTime((freq || 320) * 1.4, t + 0.18);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + 0.26);
  }

  function platePress() {
    var ac = canPlay();
    if (!ac) return;
    var t = ac.currentTime;
    marimba(t, 'G4', 0.3);
    marimba(t + 0.05, 'C5', 0.28);
  }

  function vaultUnlock() {
    var ac = canPlay();
    if (!ac) return;
    var t = ac.currentTime;
    var chord = ['E4', 'G#4', 'B4', 'E5', 'G#5'];
    for (var i = 0; i < chord.length; i++) {
      marimba(t + i * 0.065, chord[i], 0.35);
    }
    laserHum(440);
  }

  var api = {
    unlock: unlock,
    getContext: getContext,
    isMuted: readMuted,
    setMuted: setMuted,
    noteToFreq: noteToFreq,
    kick: kick,
    snare: snare,
    hihat: hihat,
    clap: clap,
    logdrum: logdrum,
    marimba: marimba,
    bass: bass,
    lead: lead,
    trigger: trigger,
    soccerKick: soccerKick,
    soccerWhistle: soccerWhistle,
    soccerCheer: soccerCheer,
    soccerBounce: soccerBounce,
    laserClick: laserClick,
    laserHum: laserHum,
    platePress: platePress,
    vaultUnlock: vaultUnlock
  };

  root.ThinkaSynth = api;
  if (root.ThinkaSfx) {
    root.ThinkaSfx.synth = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
