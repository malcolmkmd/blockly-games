# Rhythm Runner overhaul

Cycle 30. Multi-phase: DESIGN → PROTOTYPE → BUILD OUT.

Malcolm: “Make 3D platformer, add music it is called rythm runner. I also want an overhaul of the games mechanics and how the code is being used.”

## Phase

`phase: build-out` after the Level 1 prototype played.

## What was weak

Rhythm Runner was a flat side-view auto-runner. The child added event rules (`When hurdle ahead → Jump`) and pressed Run Track. The beat was decoration: a kick or hat played while the runner slid along, but the program never *was* the rhythm. Loops (`Repeat times`) barely changed the run. Music was a few synth hits, not a song.

## Stronger mechanic: the program is the beat chart

The song is the clock. Every beat, Thinka Bot takes one step forward on a 3D toy track.

The child’s program is a list of beat moves:

1. **Sequence.** Jump, Duck, Run, Super hop, Dash and Sparkle each take one beat. The order of the blocks is the order of the dance.
2. **Loops.** `Repeat` plays a short pattern again, like a chorus. Level 2 is the first loop: one Repeat block jumps four hurdles.
3. **Conditions.** `When … ahead` looks at this beat and picks the move. Later tracks mix hurdles and drones so a fixed pattern is not enough.
4. **Beat events.** `Every 4th beat → Sparkle` still counts with the song, now on top of the beat chart.

If a move does not match what is on that beat, Thinka Bot wobbles, the music keeps going, and a kind nudge says what to try. No lives, no fail screen, no scary crash.

Empty beats after the program are a gentle Run, so a short Grade 1 program can still finish the song.

## Grades

- **Grades 1–3 (Levels 1–4):** one new idea per level. Jump, then Repeat, then Duck, then Jump and Duck. Few large words. Tutorial on the game screen.
- **Grades 4–9 (Levels 5–12):** Super hop, gaps, Fix It, Double jump, Sparkle, When, mixed Repeat, championship song.

Saved progress still uses `rhythmrunner1` … `rhythmrunner12`, so stars and badges stay mapped.

## 3D, music, laptops

- Lightweight three.js (vendored, offline): toy platforms, chase camera, blob shadow, no shadow maps.
- If WebGL is missing, or `?gl=0`, a canvas side view plays the same beats.
- Original song from ThinkaSynth: kick, hat, bass, marimba. Synced to the same beat clock as the runner.
- Sound on / Sound off in the header. Mute uses the shared ThinkaSynth mute.

## Screen rules

- Left panel: blocks, program, Run / Reset / Clear only.
- One next action on the game screen, with a hand and a few words.
- Bright Toybox: buttercream, coral, rounded glossy buttons.
- Direct guidance, no voice-over, one primary button.

## Prototype

Level 1: three hurdles in a row. The child taps Jump three times and presses Run Track. Thinka Bot jumps on beats 1, 2 and 3 with the song.
