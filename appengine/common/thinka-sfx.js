/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Tiny offline synth. Oscillators only, no audio files. Starts after the
 * first click. Mute is stored in arcade_pop_music so Pop keeps its toggle.
 */
(function(root) {
  var MUSIC_KEY = 'arcade_pop_music';
  var ctx = null;
  var muted = false;
  var beatTimer = 0;
  var nextBeat = 0;
  var beatMs = 750;
  var melody = [392, 494, 587, 494, 440, 523, 659, 523];
  var step = 0;
  var PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];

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

  function audio() {
    var Ctor = root.AudioContext || root.webkitAudioContext;
    if (!Ctor) {
      return null;
    }
    if (!ctx) {
      ctx = new Ctor();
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

  muted = readMute();

  root.ThinkaSfx = {
    MUSIC_KEY: MUSIC_KEY,
    unlock: function() {
      audio();
    },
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
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
