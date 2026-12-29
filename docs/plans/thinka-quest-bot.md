# Thinka Quest: the 3D Thinka Bot (Cycle 14)

The 3D Thinka Bot in Thinka Quest (`maze3d.html`) is a sculpted toy
character that matches the reference turnaround
(`thinka-gr49-shots/ref/quest-bot-turnaround.jpg`): a wide cream head with a
dark glossy visor and glowing ring eyes, pink blush, coral ear discs and
antenna, a coral barrel body, mitten hands, slipper feet, and a plain cream
back of the head with a small coral vent (no face), so "facing away" is
obvious.

## Files

| File | What it is |
| --- | --- |
| `build/make_quest_bot.js` | The generator: every part is a signed-distance sculpt, meshed with surface nets, smoothed, simplified (quadric edge collapse that never spans a sharp bend), put back on the exact surface with exact normals, and shaded with baked occlusion. `--glb FILE` also writes a `.glb` for any 3D viewer. |
| `appengine/maze3d/bot-model.js` | The generated model (tracked; about 210 KB, about 14k triangles). Plain script, so it loads offline and from `file://` (a `.glb` would need `fetch`, which `file://` pages cannot use). |
| `appengine/maze3d/bot.js` | The rig: decodes the model, builds soft vinyl materials with studio reflections and a warm rim light, the face (a canvas per expression: ring, happy, wide, focus, worry, dizzy, squint, unsure; mouths smile / o / wobble), springs (antenna, head lag), idle life (breathing, blinks, glances, a hop, a wave) and the clips. |
| `appengine/maze3d/world.js` | Moves the bot round the board and calls the clips; soft contact shadow; the facing arrow (drawn through the bot where the bot hides it). |

## Changing the bot

1. Edit the sculpt (sizes are in reference-sheet pixels, `px(…)`) in
   `build/make_quest_bot.js`.
2. `make quest-bot` (about 5 s) rewrites `appengine/maze3d/bot-model.js`.
3. `node build/test_cycle14.js` checks the model is up to date and light,
   every part and clip exists, the arrow shows from all four facings, and
   saves the compare sheets (`cycle14-compare-*.png`) with `THINKA_SHOTS`.

## Clips

`idle`, `walk`, `turn`, `jump` (wind-up, then air), `land`, `celebrate`,
`oops` (walking into something), `pickup`, `press`, `teeter`, `splash`,
`shrug`, `wave`. Each sets pose channels (squash and stretch, lean, limbs,
head, face) for a progress value 0..1; `world.js` owns where the bot is.

## Facing

The head stays with the body (a slight cheat of at most 0.32 rad toward
the camera, none when facing away). The floor arrow sits in front of the
feet; a see-through copy draws only where something stands in front of it.

## Fly-over

The first visit to a level sweeps the camera from Thinka Bot over the middle
of the board to the flag. It is given only those two squares, never the
stored answer.
