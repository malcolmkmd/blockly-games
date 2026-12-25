/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Tiny offline synth. Oscillators only, no audio files. Starts after the
 * first click. Pop music mute stays in arcade_pop_music. Lesson taps use
 * thinkaSfxMuted and start muted.
 */
(function(root) {
  var MUSIC_KEY = 'arcade_pop_music';
  var LESSON_KEY = 'thinkaSfxMuted';
  var ctx = null;
  var master = null;
  var muted = false;
  var lessonMuted = true;
  var started = false;
  var beatTimer = 0;
  var nextBeat = 0;
  var beatMs = 750;
  var melody = [392, 494, 587, 494, 440, 523, 659, 523];
  var step = 0;
  var PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
  var NOTES = {
    C4: 261.63, D4: 293.66, E4: 329.63, G4: 392.00, A4: 440.00,
    C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880.00
  };

  function store() {
    try {
      return root.localStorage || null;
    } catch (err) {
      return null;
    }
  }

  function readMute() {
    var local = store();
    if (!local) {
      return false;
    }
    try {
      return local.getItem(MUSIC_KEY) === 'off';
    } catch (err) {
      return false;
    }
  }

  function writeMute(off) {
    var local = store();
    if (!local) {
      return;
    }
    try {
      local.setItem(MUSIC_KEY, off ? 'off' : 'on');
    } catch (err) {
      // Quota or private mode. The toggle still works for this visit.
    }
  }

  function readLessonMuted() {
    var local = store();
    var raw;
    if (!local) {
      return true;
    }
    try {
      raw = local.getItem(LESSON_KEY);
    } catch (err) {
      return true;
    }
    if (raw === '0') {
      return false;
    }
    return true;
  }

  function writeLessonMuted(value) {
    var local = store();
    lessonMuted = !!value;
    if (!local) {
      return;
    }
    try {
      local.setItem(LESSON_KEY, lessonMuted ? '1' : '0');
    } catch (err) {
      // Ignore quota.
    }
  }

  function audio() {
    var Ctor = root.AudioContext || root.webkitAudioContext;
    if (!Ctor) {
      return null;
    }
    if (!ctx) {
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = 0.2;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended' && ctx.resume) {
      ctx.resume();
    }
    return ctx;
  }

  function tone(freq, dur, vol, type) {
    var ac;
    var osc;
    var gain;
    var now;
    if (muted) {
      return;
    }
    ac = audio();
    if (!ac) {
      return;
    }
    now = ac.currentTime;
    osc = ac.createOscillator();
    gain = ac.createGain();
    osc.type = type || 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function scheduleBeat() {
    var ac = audio();
    if (!ac || muted) {
      return;
    }
    while (nextBeat < ac.currentTime + 0.18) {
      tone(melody[step % melody.length], 0.16, 0.035, 'triangle');
      if (step % 2 === 0) {
        tone(196, 0.2, 0.03, 'sine');
      }
      step++;
      nextBeat += beatMs / 1000;
    }
    beatTimer = root.setTimeout(scheduleBeat, 40);
  }

  function envGain(now, attack, hold, release, peak) {
    var gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + attack + hold + release);
    gain.connect(master);
    return gain;
  }

  function lessonTone(freq, dur, type, peak) {
    var now;
    var osc;
    var gain;
    if (!audio() || lessonMuted || !started) {
      return;
    }
    now = ctx.currentTime;
    osc = ctx.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain = envGain(now, 0.008, Math.max(0.02, dur - 0.06), 0.05, peak || 0.18);
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + dur);
  }

  function noise(dur, peak, hp) {
    var now;
    var buffer;
    var src;
    var filter;
    var gain;
    var i;
    var data;
    if (!audio() || lessonMuted || !started) {
      return;
    }
    now = ctx.currentTime;
    buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    data = buffer.getChannelData(0);
    for (i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    }
    src = ctx.createBufferSource();
    src.buffer = buffer;
    filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = hp || 800;
    gain = envGain(now, 0.004, dur * 0.4, dur * 0.5, peak || 0.08);
    src.connect(filter);
    filter.connect(gain);
    src.start(now);
  }

  function sweep(from, to, dur) {
    var now;
    var osc;
    var gain;
    if (!audio() || lessonMuted || !started) {
      return;
    }
    now = ctx.currentTime;
    osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(from, now);
    osc.frequency.exponentialRampToValueAtTime(to, now + dur);
    gain = envGain(now, 0.01, dur * 0.5, dur * 0.4, 0.12);
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + dur);
  }

  var PLAY = {
    tap: function() { lessonTone(NOTES.E5, 0.05, 'square', 0.08); },
    snap: function() { lessonTone(NOTES.G4, 0.09, 'triangle', 0.14); },
    stamp: function() { lessonTone(NOTES.C4, 0.12, 'triangle', 0.16); },
    star: function() { lessonTone(NOTES.G5, 0.14, 'sine', 0.12); },
    badge: function() {
      lessonTone(NOTES.C5, 0.12, 'sine', 0.1);
      root.setTimeout(function() { lessonTone(NOTES.E5, 0.12, 'sine', 0.1); }, 90);
      root.setTimeout(function() { lessonTone(NOTES.G5, 0.18, 'sine', 0.12); }, 180);
    },
    pff: function() { noise(0.16, 0.07, 600); },
    bonk: function() { lessonTone(NOTES.C4, 0.1, 'triangle', 0.1); },
    whoosh: function() { sweep(NOTES.C4, NOTES.G5, 0.28); },
    tick: function() { lessonTone(NOTES.A4, 0.04, 'square', 0.06); }
  };

  function play(name) {
    if (lessonMuted || !started) {
      return;
    }
    if (PLAY[name]) {
      PLAY[name]();
    }
  }

  function unlock() {
    started = true;
    audio();
  }

  function bindUnlock() {
    if (!root.document || root.document._thinkaSfxBound) {
      return;
    }
    root.document._thinkaSfxBound = true;
    root.document.addEventListener('pointerdown', unlock, true);
    root.document.addEventListener('keydown', unlock, true);
  }

  muted = readMute();
  lessonMuted = readLessonMuted();
  bindUnlock();

  root.ThinkaSfx = {
    MUSIC_KEY: MUSIC_KEY,
    KEY: LESSON_KEY,
    unlock: unlock,
    muted: function() {
      return muted;
    },
    setMuted: function(off) {
      muted = !!off;
      writeMute(muted);
      if (muted) {
        root.ThinkaSfx.stopBeat();
      }
    },
    toggle: function() {
      root.ThinkaSfx.setMuted(!muted);
      return muted;
    },
    hit: function(combo) {
      var i = Math.max(0, (combo || 1) - 1) % PENTA.length;
      tone(PENTA[i], 0.16, 0.1, 'triangle');
    },
    pff: function() {
      tone(180, 0.18, 0.05, 'sine');
    },
    tick: function() {
      tone(1046.5, 0.03, 0.03, 'sine');
    },
    startBeat: function(ms) {
      var ac;
      root.ThinkaSfx.stopBeat();
      if (muted) {
        return;
      }
      ac = audio();
      if (!ac) {
        return;
      }
      beatMs = ms || 750;
      step = 0;
      nextBeat = ac.currentTime + 0.05;
      scheduleBeat();
    },
    stopBeat: function() {
      if (beatTimer) {
        root.clearTimeout(beatTimer);
        beatTimer = 0;
      }
    },
    play: play,
    isMuted: function() {
      return lessonMuted;
    },
    setLessonMuted: function(value) {
      writeLessonMuted(value);
      if (!lessonMuted) {
        unlock();
      }
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
