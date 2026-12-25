/**
 * Reboot score. Music stays off until the child turns it on.
 * The theory block is unchanged so the arrangement tests still apply.
 */
/* REBOOT_MUSIC_PURE_START */
const REBOOT_BPM = 96;
const REBOOT_SCALE = [0, 2, 3, 5, 7, 8, 10]; // D natural minor, semitones from D

function musicWanted(){
  try { return window.localStorage['reboot_music'] === 'on'; }
  catch (e) { return false; }
}
function saveMusicWanted(on){
  try { window.localStorage['reboot_music'] = on ? 'on' : 'off'; }
  catch (e) {}
}

/** intro (4) · A (8) · B (8) · breakdown (4), then A–B–breakdown loop. */
function rebootSection(bar){
  const b = bar | 0;
  if (b < 4) return 'intro';
  const cycle = (b - 4) % 20;
  if (cycle < 8) return 'a';
  if (cycle < 16) return 'b';
  return 'breakdown';
}

/** Which layers the moment in the story is allowed to use. */
function rebootLayer(bar, scene){
  const s = rebootSection(bar);
  if (scene === 'break' || scene === 'fail') return 'breakdown';
  if (scene === 'title' || scene === 'card' || scene === 'story'){
    return s === 'b' ? 'a' : s;
  }
  if (scene === 'finale'){
    if (s === 'intro') return 'a';
    if (s === 'breakdown') return 'b';
    return s;
  }
  return s;
}

function rebootDegree(bar){
  return ['i', 'VI', 'III', 'VII'][Math.floor((bar | 0) / 2) % 4];
}

const REBOOT_VOICINGS = {
  i:   [[50, 53, 57, 62], [50, 53, 57, 60, 64], [50, 53, 57, 62, 65]],
  VI:  [[46, 50, 53, 58], [46, 50, 53, 57, 60], [46, 50, 53, 60]],
  III: [[53, 57, 60, 65], [41, 53, 57, 60, 64], [53, 57, 60, 67]],
  VII: [[48, 52, 55, 60], [48, 52, 55, 62], [36, 48, 55, 60]]
};

function rebootChord(bar, variation){
  const name = rebootDegree(bar);
  const list = REBOOT_VOICINGS[name];
  const idx = Math.abs((variation | 0) + Math.floor((bar | 0) / 8)) % list.length;
  return list[idx].slice();
}

function rebootDegreeMidi(degree){
  const d = Math.max(0, Math.min(11, degree | 0));
  return 62 + REBOOT_SCALE[d % 7] + 12 * Math.floor(d / 7);
}

function rebootPitchClassIn(chord, midi){
  const pc = ((midi % 12) + 12) % 12;
  for (let i = 0; i < chord.length; i++){
    if ((((chord[i] % 12) + 12) % 12) === pc) return true;
  }
  return false;
}

function rebootRng(seed){
  let a = (seed | 0) || 1;
  return function(){
    a |= 0;
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/**
 * A short lead phrase. Starts on a chord tone, then moves by a step or two
 * inside D4–A5 so it stays singable and in the key.
 */
function rebootPhrase(seed, chord){
  const rng = rebootRng(seed || 1);
  const notes = [];
  let degree = 4;
  const candidates = [];
  for (let d = 0; d <= 11; d++){
    const midi = rebootDegreeMidi(d);
    if (chord && chord.length && rebootPitchClassIn(chord, midi)) candidates.push(d);
  }
  if (candidates.length) degree = candidates[Math.floor(rng() * candidates.length)];
  const rhythms = [0.5, 1, 1, 1.5, 2];
  const steps = [-2, -1, -1, 0, 1, 1, 2];
  let beat = rng() < 0.35 ? (rng() < 0.5 ? 0.5 : 1) : 0;
  let first = true;
  while (beat < 7.5){
    const dur = first ? 1 : rhythms[Math.floor(rng() * rhythms.length)];
    if (beat + dur > 8) break;
    const isRest = !first && rng() < 0.18;
    if (!isRest){
      if (!first){
        degree = Math.max(0, Math.min(11, degree + steps[Math.floor(rng() * steps.length)]));
      }
      notes.push({ at: beat, midi: rebootDegreeMidi(degree), dur: Math.max(0.35, dur * 0.88) });
    }
    first = false;
    beat += dur;
  }
  if (!notes.length) notes.push({ at: 0, midi: 69, dur: 1 });
  return notes;
}

function rebootBassMidi(chord, eighthIndex){
  let midi = chord && chord.length ? chord[0] : 50;
  while (midi < 46) midi += 12;
  while (midi > 58) midi -= 12;
  if ((eighthIndex | 0) >= 6){
    const fifth = midi + 7;
    if (fifth <= 67) return fifth;
  }
  return midi;
}

function rebootBassSteps(section, variation){
  if (section === 'intro') return [1, 0, 0, 0, 0, 0, 0, 0];
  if (section === 'breakdown') return [1, 0, 0, 0, 0, 0, 1, 0];
  const bank = [
    [1, 0, 0, 1, 0, 0, 1, 0],
    [1, 0, 1, 0, 0, 1, 0, 0],
    [1, 0, 0, 0, 1, 0, 1, 0],
    [1, 0, 0, 1, 0, 1, 0, 1]
  ];
  const v = Math.abs(variation | 0);
  if (section === 'a') return bank[v % 2];
  return bank[v % bank.length];
}

function rebootKickSteps(section, variation){
  if (section === 'intro' || section === 'breakdown') return [0, 0, 0, 0];
  if (section === 'a') return (variation % 2 === 0) ? [1, 0, 0, 0] : [1, 0, 1, 0];
  return (variation % 2 === 0) ? [1, 0, 1, 0] : [1, 0, 0, 1];
}

function rebootHatSteps(section, variation){
  if (section === 'intro') return [0, 0, 0, 1, 0, 0, 0, 1];
  if (section === 'breakdown') return [0, 1, 0, 0, 0, 1, 0, 1];
  if (section === 'a') return [0, 1, 0, 1, 0, 1, 0, 1];
  return (variation % 2 === 0) ? [0, 1, 0, 1, 0, 1, 1, 0] : [0, 1, 1, 0, 0, 1, 0, 1];
}

function rebootArpEvery(section){
  if (section === 'intro') return 4;
  if (section === 'a' || section === 'breakdown') return 2;
  return 1;
}

function rebootArpShape(variation, bar){
  const shapes = ['up', 'down', 'updown'];
  return shapes[Math.abs((variation | 0) + Math.floor((bar | 0) / 4)) % 3];
}

function rebootArpMidi(step, chord, shape){
  if (!chord || !chord.length) return 69;
  const pcs = [];
  for (let i = 0; i < chord.length; i++){
    const pc = ((chord[i] % 12) + 12) % 12;
    if (pcs.indexOf(pc) < 0) pcs.push(pc);
  }
  pcs.sort((a, b) => a - b);
  const lifted = [];
  pcs.forEach(pc => {
    let n = pc;
    while (n < 62) n += 12;
    if (n > 81) n -= 12;
    if (n >= 62 && n <= 81 && lifted.indexOf(n) < 0) lifted.push(n);
    if (n + 12 <= 81 && lifted.indexOf(n + 12) < 0) lifted.push(n + 12);
  });
  lifted.sort((a, b) => a - b);
  if (!lifted.length) return 69;
  const n = lifted.length;
  const s = ((step % 997) + 997) % 997;
  let i;
  if (shape === 'down') i = n - 1 - (s % n);
  else if (shape === 'updown'){
    const cyc = Math.max(1, n * 2 - 2);
    const p = s % cyc;
    i = p < n ? p : cyc - p;
  } else i = s % n;
  return lifted[i];
}

/** 0.62 at act 1, 1 at act 10. Later jobs open the rhythm and the lead. */
function rebootDrive(act){
  const n = Math.max(1, Math.min(10, act || 1));
  const intensity = 0.3 + 0.7 * ((n - 1) / 9);
  return 0.62 + 0.38 * intensity;
}

/** Last bar of the intro, of A, and of the breakdown: a filter rise. */
function rebootRiser(bar){
  const b = bar | 0;
  if (b === 3) return true;
  if (b < 4) return false;
  const pos = (b - 4) % 20;
  return pos === 7 || pos === 19;
}
/* REBOOT_MUSIC_PURE_END */

