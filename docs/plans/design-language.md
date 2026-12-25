# Thinka Blockly Games: design language "Signal & Paper"

Status: proposal for Malcolm, 25 Dec 2026. Planning only. Nothing in the code has changed.
Companion files: `design-language-preview.html` (style tile and screen mock-ups) and `term1-2027-plan.md` (how it rolls out in Term 1).

This replaces the current look completely: the dark navy pages, the Blockly Games defaults, and the PR #9 restyle. Thinka orange survives as one accent colour, renamed **Ember**, and it now has a single job (see §2).

---

## 1. Concept and mood

### 1.1 The idea in one line
**A sunlit maker's workshop built from thick cut card, where every piece of code is a glowing signal line you can watch travel.**

Two ideas carry the whole system.

1. **Paper**: everything a child touches looks like a thick piece of card or a sticker. Each piece has a confident ink outline and a hard offset shadow, and it presses down when tapped. That makes the screen feel physical and friendly, and it reads well on cheap, washed-out laptop panels. The surfaces are light and warm, not dark navy.
2. **Signal**: one living line, the Ember signal trace, shows that something is *running*. The bot follows it through a maze, a progress bar fills along it, the explainer hands off to the exercise as a signal sweeps across the screen, and on a level card the signal reaches each star. Children learn a single visual rule: **when the orange line moves, the computer is following your instructions.** That rule is itself the lesson of computing, so the brand teaches the subject.

### 1.2 Mood words
Warm, tactile, curious, confident, local, unhurried, with flashes of arcade energy in the games.

### 1.3 Grounded in South Africa
The colour comes from the South African landscape and city: jacaranda purple from Pretoria in October, Karoo ochre, fynbos green, protea pink, Highveld sky blue, False Bay teal, and the warm afternoon light in a classroom. The worlds (§7) use local places and objects: windpumps, koppies, tide pools, market stalls and spaza shop signs. We do **not** borrow sacred or ceremonial cultural patterns. Pattern work is our own geometry built from the signal line and the dot grid.

### 1.4 Craft references and what we take from each
| Reference | What we take | What we leave behind |
|---|---|---|
| **Media Molecule: *Tearaway*** | Paper as a world. Folded, cut and layered card makes cheap 2D art feel handmade and alive | 3D rendering and photographic paper textures |
| **Toca Boca (*Toca Lab*, *Toca Builders*)** | Toys with no failure states and no reading. Discovery happens by poking things | Their rule-free sandbox. We need lesson structure |
| **Nintendo: *Kirby and the Rainbow Curse*, *Paper Mario*** | A drawn line as gameplay, and flat paper characters that squash, stretch and flip | Large asset budgets |
| **osu! (ppy)** | Approach rings, hit judgements, combo counters, sliders and grade screens. A rhythm-based way to make *mouse practice* feel like a game (§10) | Punishing difficulty, high-speed visuals, health drain |
| **Duolingo (2022 brand refresh)** | A confident character-led system. The mascot's reactions carry the feedback, and every lesson ends with a clear progress moment | Guilt notifications and streak anxiety (§ Term 1 plan, kind rewards) |
| **Mini Metro / Mini Motorways (Dinosaur Polo Club)** | Restraint. Thick lines on calm grounds, colour used for meaning, and motion that explains the system | The minimalism stops at the edge of our play areas |
| **Khan Academy Kids** | Large touch targets, a narrated feel without needing narration, gentle pacing for 5–7 year olds | Their full voice-over approach (our lessons are silent) |
| **Teenage Engineering (product UI)** | For seniors: crisp monospace numbers, orange-on-ink hardware labels, a "real tool" feel | Price-tag minimalism |
| **Scratch 3** | Block colour families as meaning, which children already recognise | The default Blockly Games / Scratch look as a whole |

The aim is that a parent who sees the hub on a school laptop thinks "this was made for my child", and nobody thinks "this is a website".

---

## 2. Colour system

All colours are CSS custom properties in one file, `appengine/common/thinka-tokens.css` (new). Hex values are final for Term 1. Contrast ratios use WCAG 2.x relative luminance.

### 2.1 Core neutrals: paper and ink
| Token | Hex | Role |
|---|---|---|
| `--paper-0` | `#FBF6EC` | Page background ("chalk paper"). Warm, so it does not glare on cheap TN panels |
| `--paper-1` | `#FFFFFF` | Cards, tiles, dialogs |
| `--paper-2` | `#F2EADB` | Sunken areas: wells, Blockly workspace, input fields |
| `--paper-3` | `#E6DBC6` | Dividers and dot-grid dots |
| `--ink` | `#241C35` | Outlines, main text, hard shadows. A deep aubergine-charcoal, not navy and not black |
| `--ink-2` | `#5B5170` | Secondary text and captions |
| `--ink-3` | `#8E86A0` | Disabled text and placeholders (never used for information) |

Contrast: `--ink` on `--paper-0` is about 15:1. `--ink-2` on `--paper-1` is about 7.4:1. `--ink-3` is decorative only.

### 2.2 Signal and action
| Token | Hex | Role |
|---|---|---|
| `--ember` | `#FF5A1F` | **The signal.** Primary action buttons, running code, progress, and Thinka Bot's body. Ember is the only accent that ever moves |
| `--ember-deep` | `#D9400B` | Pressed or hover state, signal trail |
| `--ember-tint` | `#FFE3D6` | Selected backgrounds, focus wash |

The primary button is Ember with **ink text and an ink outline** (contrast 5.2:1). White on Ember is only 3.1:1, so ink text is mandatory. This sticker-like look is part of the identity.

### 2.3 Landscape hues: meaning colours
Each hue has a strong value (fills and icons) and a tint (backgrounds). Text never sits on a strong value except ink text on Sun, Sky and Fynbos.

| Token | Strong | Tint | Meaning in the system |
|---|---|---|---|
| Sky (Highveld sky) | `#3FA9F5` | `#DDF0FE` | Movement blocks, info, focus ring |
| Jacaranda | `#8B6CF6` | `#ECE6FF` | Loops, "try again" (mistakes are purple, never red), hints |
| Fynbos | `#1FA463` | `#DAF5E6` | Success, Done, correct |
| Sun (Karoo afternoon) | `#FFC233` | `#FFF3CC` | Stars, XP, rewards, warnings |
| Protea | `#FF6FA3` | `#FFE3EE` | Events and celebrations, friendship and team goals |
| Tidepool | `#14B8A6` | `#D5F6F1` | Logic and conditionals, keyboard skills |
| Ochre (Karoo earth) | `#C9772B` | `#F6E4D0` | Earth, paths and terrain in worlds |
| Brick | `#D93F4C` | `#FDE2E4` | **System errors only** (server offline, save failed). Never used for a child's mistake |

### 2.4 Feedback roles
| Role | Colour | Required shape and text (never colour alone) |
|---|---|---|
| Success / correct | Fynbos | Round check badge and the word ("Yes!", "Done") |
| Try again / mistake | Jacaranda | Curved retry arrow, Thinka Bot "encourage" pose, a fix-it hint |
| Warning / attention | Sun with ink text | Triangle badge |
| Needs help (teacher board) | Protea fill with ink outline | Raised-hand icon and the label "Needs help" |
| System error | Brick | Plug icon and a plain fix ("Double-click Start Class") |

### 2.5 Blockly block colours
We replace the Blockly hue numbers with hex values in the block definitions (`appengine/maze/src/blocks.js` and the other games' block files). This keeps colour meaning the same across games:
- Movement: Sky `#3FA9F5` (text ink)
- Turns: Sky deep `#1E7FCB` (text white, 4.6:1)
- Loops: Jacaranda `#8B6CF6` (text white on `#6E4FE0`, 5.1:1)
- Logic / if: Tidepool deep `#0E8A7D` (text white, 4.6:1)
- Events / start: Ember `#FF5A1F` (text ink)
- Values / numbers: Sun `#FFC233` (text ink)

Blocks get a 2px ink outline through Blockly's renderer constants (the zelos or geras path stroke). Selected blocks get an Ember glow (a stroke, not a filter).

### 2.6 Dark "Night Shift" variant
Some playfields (osu!-style Pop, Firefly Veld) and the optional senior theme use a dark ground so glow effects read well:
`--night-0 #1B1530`, `--night-1 #2A2147`, `--night-2 #3A2F5E`, text `#FBF6EC` (about 15:1). The landscape hues stay the same, and the chrome (HUD, buttons) keeps paper cards. Night Shift is a world or band setting, never the default hub.

---

## 3. Typography

Fonts must be bundled with the offline ZIP, never fetched. The repo already ships **Fredoka 600/700** and **Nunito 400/700** (`appengine/common/fonts/`, OFL 1.1). Those give the friendly but generic "kids app" look we are moving away from. Proposal:

| Role | Font | Licence | Why | Bundle |
|---|---|---|---|---|
| Display: headings, numbers, HUD, scores | **Bricolage Grotesque** 800 (static instance) | SIL Open Font License 1.1 | Chunky and characterful, with ink-trap details that echo the cut-paper idea. It reads "made by a studio", not "default rounded" | One woff2, Latin and Latin Extended subset, about 30 KB |
| Text: all body copy, captions, name tiles | **Andika** 400 and 700 | SIL Open Font License 1.1 (made by SIL for literacy) | Designed for beginning readers: single-storey **a** and **g** like the print that Foundation children are taught, clear I/l/1, and wide spacing. It covers the diacritics in South African names (š in Sesotho, ê and ë in Afrikaans), so name tiles never fall back to another font | Two woff2 files, Latin Extended subset, about 55 KB each |
| Code: Keys Code, Pond, senior terms, TIC-80 notes | **JetBrains Mono** 400 and 700 | SIL Open Font License 1.1 | Clear brackets and operators, and 0 and O look different | Two woff2 files, Basic Latin only, about 25 KB each |

The total is about 190 KB, which meets the 200 KB font budget (§16). Fredoka and Nunito stay in the folder while games migrate and are removed once the last page has moved over (Term 1 build step R6 in the plan). `appengine/common/fonts/README.txt` lists each font with its licence and source.

**Fallback stacks** (and what the preview uses until the fonts are bundled):
- Display: `"Bricolage Grotesque", "Thinka Nunito", "Segoe UI", system-ui, sans-serif`
- Text: `"Andika", "Thinka Nunito", "Segoe UI", system-ui, sans-serif`
- Code: `"JetBrains Mono", Consolas, "Courier New", monospace`

### 3.1 Type scale per band
Sizes are in px at the 1366×768 reference screen. Line height is 1.25 for display and 1.45 for text. The band is set on `<body data-band="foundation|intermediate|senior">` (the lesson player already does this).

| Token | Foundation (Gr 1–3) | Intermediate (Gr 4–6) | Senior (Gr 7–9) | Font |
|---|---|---|---|---|
| `--t-hero` (scene caption, world title) | 44 | 38 | 34 | Display 800 |
| `--t-h1` | 34 | 30 | 28 | Display 800 |
| `--t-h2` | 26 | 24 | 22 | Display 800 |
| `--t-body` | 22 | 19 | 17 | Text 400 |
| `--t-label` (buttons, tiles) | 22 bold | 19 bold | 17 bold | Text 700 |
| `--t-small` (meta, hints) | 18 | 16 | 14 | Text 400 |
| `--t-num` (HUD numbers, combo) | 48 | 44 | 40 | Display 800, tabular |
| `--t-code` | — | 16 | 15 | Mono 400 |

Copy length rules (these match the existing `cap(band, …)` helper in `lessons/sequence.js`): Foundation 0–2 words, Intermediate 3–5 words, Senior one short sentence. Captions are never longer than one line at the band's hero size.

---

## 4. Shape language

### 4.1 The cut card
Every interactive surface is a **card**: a solid fill, an ink outline, and a hard offset shadow with no blur.
```
border: var(--stroke) solid var(--ink);
border-radius: var(--r-card);
box-shadow: 0 var(--lift) 0 var(--ink);
```
Pressed state: `transform: translateY(var(--lift)); box-shadow: 0 0 0 var(--ink);`, so the card visibly presses into the page. Hard shadows are also the cheapest shadows to draw, because there is no blur.

| Token | Foundation | Intermediate | Senior |
|---|---|---|---|
| `--stroke` | 3px | 2.5px | 2px |
| `--lift` | 5px | 4px | 3px |
| `--r-card` | 22px | 16px | 12px |
| `--r-pill` | 999px | 999px | 999px |
| `--r-chip` | 12px | 10px | 8px |

### 4.2 The signal trace
A 6px (Foundation) or 4px (others) Ember stroke with round caps and joins. It runs as a path along the edges of cards. Its "active" state animates `stroke-dashoffset`, and a 2px paper-coloured highlight runs along the middle of the line. It is used for progress bars, maze paths, the explainer-to-exercise hand-off, and links between steps in a sequence.

### 4.3 Grid and page
- Background: `--paper-0` with a **pegboard dot grid**: `radial-gradient(var(--paper-3) 1.5px, transparent 1.6px) 0 0 / 24px 24px`. This is one static background with no image file.
- Layout grid: 12 columns, 24px gutter, 32px outer margin at 1366 wide. Safe area 1024×600 (the smallest school screens). Nothing important goes outside it.
- Spacing scale: 4, 8, 12, 16, 24, 32, 48, 64.

### 4.4 Icons
- Drawn on a 24px grid with a 2.5px ink stroke, round caps, and **one flat landscape-hue fill**. They look like stickers.
- One inline SVG sprite: `appengine/common/icons.svg`, used through `<use href="common/icons.svg#i-check">`. That works over HTTP. For `file://` the sprite is inlined at build time by `build/compress.py`, so icons always work offline.
- Starter set of 32: play, pause, next, replay, home, help-hand, check, retry, star, lock, unlock, hint-bulb, mouse, trackpad, keyboard, laptop, screen, speaker, mute, flag, trophy-team, flame-streak, badge, people, export, print, cog, eye, signal, loop, bug, wrench.

---

## 5. Illustration style

- **Cut-paper flats.** Characters and props are simple shapes with an ink outline (the same stroke token) and flat fills. Depth comes from 1–2 **paper layers**: a darker duplicate offset by `--lift` behind the shape, never a gradient.
- **No outlines on backgrounds.** Scenery (hills, sea, buildings) has no ink outline and uses tints, so foreground objects pop. Rule: *outlined = touchable or important; unoutlined = scenery.* Children learn quickly what they can tap.
- **Palette discipline:** each world uses paper, ink, Ember, and three of its own hues (§7).
- **Production:** every asset is hand-authored inline SVG with integer coordinates on a 4px grid, at most 2 decimal places, and no embedded bitmaps. Fills are CSS variables (`fill="var(--w-1)"`), so one SVG can be recoloured per world and per band.
- **Budget:** 8 KB or less per prop, 40 KB or less per world backdrop set, gzipped. `build/compress.py` runs an SVG minify step (strip metadata and round numbers) in pure Python, adding nothing new at runtime.
- **Photos:** only on the parent report and the facilitator "about" page (real Thinka class photos, §12.9). They are never shown in kids' screens.

---

## 6. Thinka Bot, the guide character

### 6.1 Design
Thinka Bot is about two heads tall. Everything is a primitive, so every pose is a cheap SVG state change.
- **Body:** a squat rounded "pebble" in Ember (`#FF5A1F`) with an ink outline and a lighter Ember belly panel.
- **Head:** a rounded-square **screen** in paper white, joined to the body (no neck). The face is drawn *on the screen*: two rounded-rectangle eyes and a single-line mouth, all ink. Because the face is a display, expressions are free: a new expression is just a different path.
- **Antenna:** one stalk ending in a **spark** (a Sun-coloured 4-point star). The signal line comes out of the antenna. When Thinka Bot "runs" code, the spark glows and the trace flows out of it.
- **Arms:** two "noodle" arms (thick round-capped ink-outlined Ember strokes), so pointing and waving only change one path.
- **Moving:** a single wheel (ink tyre, Sun hub), so it can roll through mazes, wobble on bumps and spin when celebrating.
- **Chest mark:** a small Sun "T" made from a signal-trace glyph.

It replaces the current `robotSvg()` in `appengine/lessons/player.js` (inline SVG) and the robot art elsewhere, so there is one character everywhere. In Maze, the player is a 21-frame PNG sprite sheet, so Thinka Bot is drawn there by a new `draw_thinka_bot()` in `build/generate_maze_art.py` (§10.8) from the same shapes, rather than by inline SVG.

### 6.2 Personality
- **Curious first.** It asks before it tells ("Which way?"). It tilts its head at things.
- **A little clumsy, never silly about the child.** When code goes wrong, *Thinka Bot* bonks, shakes it off and laughs at itself. The child's program is "a plan", and the bot "tried the plan".
- **Celebrates the child, not itself.** On success it turns towards the child's work and points at it.
- **Never says "wrong".** It shows a fix (§6.4).
- **Silent.** There is no voice-over. Expression, motion and at most a two-word speech chip in Foundation do all the work.

### 6.3 Expressions and poses
These are implemented as classes on one SVG symbol: `tb--{pose}`. The existing `ctx.setFace()` names stay as aliases.

| Pose | Eyes / mouth on screen | Body | When | Existing alias |
|---|---|---|---|---|
| `idle` | Rounded rectangles, blinking every 4–6 s at random. Gentle smile | 2px bob every 2.4 s | Waiting for the child | `happy` |
| `asleep` | Two flat lines, a small "z" drifting from the antenna | Slumped, spark dim | Lesson start ("Tap to wake") | `asleep` |
| `wave` | Happy arcs (^ ^) | One arm waving | Greeting, sign-in | `wave` |
| `point` | Eyes looking towards the target | Arm extended. The SVG flips horizontally to face left or right | Drawing attention to the next thing to tap | (new) |
| `think` | Eyes looking up and to one side, mouth a small flat "o". Three dots pulse on the screen edge | Hand on chin | While code runs, or before a choice | (new) |
| `hint` | Wide eyes, raised "brows" | Holds up a card. The antenna spark becomes a Sun light bulb that pulses twice | When a hint shows | (new) |
| `bump` | Squished eyes (> <) | Wobbles back 8px with a 120ms squash | Maze collision, wrong drop | `bump` |
| `encourage` | Soft happy eyes, small smile | A small nod and a thumbs-up arm. Follows `bump` 600ms later | After any mistake, always | (new) |
| `cheer` | ^ ^ and an open smile | Arms up, a 12px hop, wheel spin, a burst of 6 spark particles from the antenna | Level complete | `cheer` |
| `proud` | Starry eyes (4-point stars) | Points at the child's result | 3-star result, personal best | (new) |

**Rules:** at most one pose change every 400ms. `bump` always leads into `encourage`, so a mistake never ends on a negative face. In reduced-motion mode, poses swap instantly with no hops or particles.

### 6.4 Where it appears
| Place | Size | Behaviour |
|---|---|---|
| Lesson explainer (Foundation) | Large, about 30% of stage height | On stage in every scene. Acts out the concept (it *is* the thing being programmed) |
| Lesson explainer (Intermediate) | Medium | In most scenes. Appears in the corner on hints |
| Lesson explainer (Senior) | A small 64px avatar in the HUD | Appears on hints and the final hand-off only |
| Maze | The player sprite | Rolls along the signal trace. `bump` and `encourage` on walls |
| Arcade / Pop | Bottom-left corner of the HUD, 72px | Reacts to combos: `cheer` at 10x and `proud` on a full combo. Never covers the playfield |
| Hint dialog | Next to the hint card | `hint` pose |
| Sign-in | Waving on the name screen | Then rolls off as the child's name tile flips |
| End-of-level card | Beside the stars | `cheer` or `proud` |
| Teacher and parent pages | A small static `wave` in the header only | No animation |

---

## 7. Themed worlds

There is one world per Term 1 week. Mixed-grade classes share the week's world, and each band gets its own track inside it. A world is a token set (`--w-bg`, `--w-1`, `--w-2`, `--w-3`, `--w-ground`) plus a small prop kit. It is applied with `<body data-world="karoo">`.

| Week | World | Story hook | Palette (bg / w1 / w2 / w3) | Signature props | Dark? |
|---|---|---|---|---|---|
| W1 Knowing Your Computer | **The Workshop** | Thinka Bot's home bench. Meet the tools: screen, keys, trackpad, ports | `#FBF6EC` / Ember `#FF5A1F` / Sky `#3FA9F5` / Sun `#FFC233` | Pegboard, toolbox, cut-out laptop that opens, labelled parts tags | No |
| W2 Mouse & Trackpad | **Firefly Veld** | Dusk on the Highveld. Catch fireflies by tapping them on the beat | `#1B1530` / Jacaranda `#8B6CF6` / Firefly `#FFE066` / Protea `#FF6FA3` | Glowing approach rings, grass silhouettes, a jacaranda tree, a moon | Yes |
| W3–4 Keyboard & Typing | **Market Lane** | A busy street market. Type letters to serve customers and words to paint stall signs | `#FFF3CC` / Tidepool `#14B8A6` / Protea `#FF6FA3` / Ember `#FF5A1F` | Striped awnings, crates of letters, a hand-painted sign board, a minibus taxi that brings new "customers" | No |
| W5 Sequencing | **Karoo Trails** | Lead Thinka Bot along a dusty trail to the windpump charger | `#F6E4D0` / Ochre `#C9772B` / Sky `#3FA9F5` / Fynbos `#1FA463` | Windpump (goal), koppies, aloe, path stones, a tortoise that blocks a tile | No |
| W6 Algorithms | **Fynbos Garden** | Plan the watering route and sort the seed recipe *before* you start | `#DAF5E6` / Fynbos `#1FA463` / Protea `#FF6FA3` / Sun `#FFC233` | Proteas, watering can, recipe cards, sundial planner | No |
| W7 Loops | **Tidepool Coast** | Waves repeat, tides repeat, the lighthouse turns. Find the pattern | `#D5F6F1` / Tidepool `#14B8A6` / Jacaranda `#8B6CF6` / Sky `#3FA9F5` | Lighthouse with a looping beam, starfish, wave loops, rock pools | No |
| W8 Debugging + Checkpoint | **Fix-it Depot**, then **Signal Tower** | Broken machines need fixing. The checkpoint lights up the Signal Tower with every world's colour | `#2A2147` / Ember `#FF5A1F` / Sun `#FFC233` / Fynbos `#1FA463` | Bolts, spanners, bugs (friendly beetles), the tower with eight lamps, one per week | Yes (depot) |

**Progress map:** the hub's "Term 1" strip is a single signal trace that passes through eight world badges. Finished weeks light up in the world's colour, and the current week pulses (Ember). This is the term's visible spine for children *and* facilitators.

**Later terms:** keep the system and add worlds per unit (Term 2 examples: "Taxi Rank Junction" for conditionals, "Drakensberg Climb" for variables). A new world must reuse the prop pipeline in §5 and cost 40 KB or less.

---

## 8. UI component kit

All components live in `appengine/common/thinka-ui.css` (new) and use the tokens. Class prefix: `tk-`. The preview HTML shows each one.

### 8.1 Buttons
| Variant | Look | Use |
|---|---|---|
| `tk-btn--go` (primary) | Ember fill, ink label, ink stroke, lift shadow. Optional right-arrow icon | One per screen: Run, Start, Next |
| `tk-btn` (secondary) | Paper-1 fill, ink label and stroke, lift shadow | Replay, Back |
| `tk-btn--ghost` | No fill, ink-2 label, underline on hover | Low-priority links |
| `tk-btn--help` | Protea tint fill, raised-hand icon, "Need help". Toggles (`aria-pressed`) and fills Protea when on | Always visible in lessons and games (it already exists as `#xpHelp`) |
| `tk-btn--icon` | Square, icon only, `aria-label` required | Mute, settings |

Minimum sizes: Foundation 64×64, Intermediate 52×52, Senior 44×44. The label sits in the middle. Press animation: 90ms translate plus shadow collapse. A hover lift of −2px is for pointer devices only.

### 8.2 HUD (games)
A **top bar 64px tall** made of paper cards floating over the playfield:
- Left: world badge and level name ("Karoo Trails · 3").
- Centre: the **signal progress trace** (steps done) or a timer arc.
- Right: score (Display font, tabular numbers), the Help button, and pause.
- Combo and judgement text float **over the playfield** (Pop only, §10).
- Thinka Bot avatar in the bottom-left corner.

### 8.3 Cards
- `tk-card`: paper-1, stroke, lift, `--r-card`, 24px padding.
- `tk-card--world`: hub tile with a world colour band at the top (a clipped SVG landscape), title, and a progress trace along the bottom edge.
- `tk-card--locked`: dashed ink stroke, lock icon, paper-2 fill. Never greyed into illegibility.
- `tk-card--today`: the hub's hero card ("Today's lesson") is twice the size, with a pulsing Ember trace around its edge.

### 8.4 End-of-level card (1–3 stars)
Slides up from the bottom (240ms), with the stage dimmed by a 40% ink overlay (no blur).
1. Three star slots, cut-paper stars with outlines. The signal trace draws from the left and reaches each earned star in turn, and that star *pops* (scale 0→1.2→1, 160ms, each 200ms after the last). Unearned stars stay as outlined empty slots, not grey stars, so a 1-star result reads "one of three filled", not "two failed".
2. One line of plain feedback tied to the star rule: "Solved with 1 hint" or "Try it in 6 blocks for the next star".
3. Thinka Bot in `cheer`, or `proud` at 3 stars.
4. Buttons: **Next** (go, focused by default) and **Try again** (secondary). There is **no** button to dismiss the card without choosing.
5. For Senior, an optional stats row: time, attempts, blocks, accuracy.
6. XP gained floats up from the stars into the HUD XP chip (Term 1 plan §d).

**Lesson rule:** the lesson explainer → exercise hand-off **never** shows this card (Malcolm: no celebration screen, no tap-through). The hand-off is the 600ms **signal wipe** (§9.4). The card appears only at the end of an exercise level.

### 8.5 Progress indicators
- **Signal trace bar** (default): a rounded track in paper-2 with an Ember fill along a path. Its node dots mark scenes or levels. Done nodes are filled Ember with a check, the current node pulses, and future nodes are outlined.
- **Scene dots** in the explainer reuse this, replacing `.xp-dot`.
- **Ring** (timer): an SVG circle with an Ember stroke-dashoffset draining clockwise. In reduced-motion mode it steps in 10% chunks.
- **Term map:** the eight-world trace on the hub (§7).

### 8.6 Badges and achievements
- **Shape:** a cut-paper hexagon "patch" (like a sewn-on scout patch), 2 paper layers, outline, world-hue fill, and a white sticker icon in the middle. Tiers: **Bronze-free.** Tiers are shown by stitch rings (1, 2 or 3 dashed inner rings), not metal colours. This is colour-blind safe and avoids "loser bronze".
- **Locked badges** show as dashed outlines with the badge name and a one-line "how to get it". Nothing is a mystery.
- **Earn moment:** the patch flips in (Y-axis scale trick, 300ms) on the end card, then flies to the HUD badge counter.

### 8.7 Sign-in name tiles (tap your name)
Malcolm's rule: children just tap their name. No pictures, no PINs.
- A grid of large tiles, 4 columns at 1366 wide (3 for Foundation classes). Each tile is at least 200×96.
- Each tile has the **first name in Andika 700** (28px) and the surname initial, plus a **personal colour chip** with the child's monogram. The colour comes from a stable hash of the student id, picked from 8 world hues, so a child learns "I'm the purple one" and it works without reading.
- Tiles are alphabetical, with a large letter rail (A–Z) on the right for classes over 24 children.
- Tapping a tile flips it to a **"Hi, Amahle! Is this you?"** confirm with two big buttons, "Yes, that's me" and "No". This stops wrong-name taps without needing a secret.
- A tile whose child is **already signed in on another laptop** shows a small "on another laptop" tag and still works. The teacher board flags the duplicate.

### 8.8 Teacher live board
A view on the teacher laptop, `class.html` Live Class card, redesigned as its own page `appengine/live.html` (Term 1 plan §e).
- **Header strip:** class name, "Today: Week 5 · Karoo Trails" world badge, a timer showing the lesson part (Hook / Explainer / Exercise / Share with minutes), and class controls (Pause everyone, Unlock next, Send to…, Mute class).
- **Status summary pills** with counts: **Needs help** (Protea, hand icon), **Working** (Sky, play triangle), **Done** (Fynbos, check), **Not signed in** (paper-2, dashed circle). Each pill has an icon and a word as well as colour.
- **Child tiles** in four lanes in that order, Needs help first (this matches the existing sort in `ClassStore.report`). A tile shows the name, the personal colour chip, where they are ("Explainer · Scene 3/5" or "Maze 2"), stars so far, a stuck counter, and a "since" timer. Needs-help tiles are larger and have a slow 2s Protea outline pulse (no pulse in reduced-motion mode).
- **Cue card panel** (collapsible, right side): this week's 3 bullets (hook question, what to watch for, wrap-up prompt).
- Readable from 2 metres: names 22px or larger, status words 18px or larger.

### 8.9 Parent report page
An A4 portrait one-pager, print-first (`@page { size: A4; margin: 14mm }`). Ink on white saves printer toner.
- **Header:** Thinka wordmark, "Term 1, 2027 · Extra-curricular coding and robotics", the child's first name large, grade, and school.
- **Photo strip:** 1–2 real Thinka class photos chosen by the facilitator (a group or activity photo, never a close-up portrait unless consent is on file).
- **Four areas** (the rubric), each a row: patch icon, area name in plain words, 1–3 stars (outlined slots), and one warm sentence.
- **"What we did this term"**: an eight-world strip with tiny badges and plain week names.
- **"Something to try at home"**: one sentence.
- Footer: the facilitator's name, a contact line, and the date.
- Copy rules (enforced by a lint in the report generator; see the Term 1 plan §f): plain words, no acronyms or abbreviations, "extra-curricular", short and warm.

---

## 9. Motion and game feel

### 9.1 Principles
1. **Motion explains.** Every animation answers "what just happened?" or "where do I look next?" Decoration loops are limited to Thinka Bot's idle bob and the current-node pulse.
2. **Instant response.** Every press gets visible feedback within 1 frame (the card presses), even before the logic runs.
3. **Squash and settle.** Things arrive with a small overshoot (`--ease-snap`) and leave quickly (`--ease-out`). Nothing bounces more than once.
4. **The signal moves; nothing else glows.** Glow and trail effects are reserved for Ember signal events, so they keep their meaning.
5. **Mistakes are soft and short.** A wobble of 8px or less, 200ms or less, then Thinka Bot's `encourage` pose. No red flashes, no screen shake on mistakes. Screen shake is used *only* for celebrations, at 4px or less.

### 9.2 Tokens
| Token | Value | Use |
|---|---|---|
| `--t-tap` | 90ms | Press, toggle |
| `--t-quick` | 160ms | Star pop, chip in or out |
| `--t-move` | 240ms | Card slide, scene element arrival |
| `--t-scene` | 360ms | Scene change in the explainer |
| `--t-wipe` | 600ms | Explainer to exercise hand-off |
| `--ease-snap` | `cubic-bezier(.2,.9,.3,1.35)` | Arrivals, pops |
| `--ease-out` | `cubic-bezier(.2,.8,.2,1)` | Exits, slides |
| `--ease-linear` | `linear` | Signal trace flow |

`ctx.fast` (tests) multiplies everything by 0.05, which matches the existing `stepMs()` behaviour (30ms).

### 9.3 Juice: what makes success feel good
- **Hit-stop:** pause 40ms on a big moment (last maze step reaching the goal, a 3-star result) before the celebration.
- **Particles:** spark stars (4-point, Sun and Ember), 6–12 per burst, lasting 500ms or less, drawn with CSS transforms or a single shared canvas. Never more than 24 alive at once.
- **Number roll-ups:** scores count up over 400ms or less with tabular figures.
- **Pitch ladder:** consecutive successes play a rising pentatonic note (§11).
- **Card stamps:** a stamp effect (scale 1.3 → 1, 120ms) when something is locked in: a block snapped, a word typed, a step placed.

### 9.4 The signal wipe (lesson hand-off)
When `ctx.finish()` runs in the final explainer scene, the Ember trace draws across the screen from Thinka Bot's antenna (300ms), the page fades to the exercise's world background (300ms), and the exercise loads. There is no confetti, no "well done" card and nothing to tap. This replaces the current 1.5s `#xpCelebrate` hand-off in `lesson-play.html` and `player.js` `finish()`. The explainer's stars are still recorded silently, as they are today.

---

## 10. osu!-inspired mouse games (the new Pop)

Malcolm found Arcade Pop boring because it is "click a bubble, repeat". osu! shows that the same mouse skill becomes compelling with **anticipation, timing, rhythm and graded feedback**. The new Pop, named **Firefly Pop** in the Firefly Veld world, keeps the Arcade engine (`appengine/arcade/src/engine.js`, `scoring.js`, the six-level structure and storage `arcade_pop`).

**It is built on PR #9's Pop, not from scratch.** PR #9 (034a3f0f, read from `docs/plans/reference/pr9/`) already turned Pop into an osu!-style game in `appengine/arcade/src/main.js` `popController()`. Its mechanics are mostly sound. Its visuals (orange-on-navy, `#FACC15` bursts, text "★" stars) are replaced by this language.

### 10.0 What we keep from PR #9, and what changes
| PR #9 piece (file · function) | Verdict | Why / what changes |
|---|---|---|
| `popController()` controller shape (`setup` / `update(now)` / `teardown`, a `live` list, clean `clearLive`, pointer listeners added and removed on the stage) | **Keep** | It fits `makeController(zoneId)` and the engine loop, and teardown is tidy. Firefly Pop is a refactor of this function, not a new file |
| Note kinds `single`, `double`, `hold`, `slider`, `gold`, numbered `'n'`, `note.hitAt = born + life × 0.72` | **Keep the kinds and the numbering.** Rename for the world: single → firefly, double → double-click flower, hold → hold lantern, gold → golden firefly | Numbered circles are the Week 5 sequencing link. A double-click and a hold are real Week 2 skills |
| `judge(note, now)` with `windows.perfect / great / good` | **Keep the function. Change the numbers.** | PR #9 derives the windows from `level.life` (`perfect = max(140, life × 0.10 × tighten)`), which makes level 1 Perfect about ±520ms (too loose to feel like timing) and couples timing to circle lifetime. Use fixed per-band windows instead (§10.2) |
| Early clicks ignored (`if (now < note.hitAt - windows.good) return;`, "Too early for young kids: leave the circle up") | **Keep.** This is the right kid rule | Add a tiny "wait for the ring" hint on early taps (the preview does this) |
| `popPatternSpot_(lv, i, total, sizePx)`: lines, arcs, stars, a grid walk, with jitter | **Keep as the seed of the pattern library** | Replace `Math.random()` with a seeded RNG (`Arcade.Beatmap.rng(seed)`) so runs can be replayed and tested. Group notes into patterns of 3–5 that share one colour and restart numbering at 1, as osu! does |
| Spawn timing: `startedAt + next × gap`, `gap = max(380, life × 0.38)` | **Change** | Put notes on a beat grid (`t = k × beatMs`) so the music and the notes agree. See §10.4 |
| Sliders: `placeSliderPath_` (a straight bar), success when the pointer gets near the end (`nearEnd_`, 0.12 of the stage) | **Change.** The current slider is a "drag to the end" | Make it a real follow-slider: a quadratic path, a follow-ball that moves along it during `dur`, and a score for the share of frames the pointer was inside 2.4 × r of the ball (≥ 60% = trail kept). That is what trains trackpad drag control. The preview implements this |
| `hold` succeeds on release after `hitAt` | **Keep** | It is the slider's simpler cousin for Foundation |
| Bombs (`spawnBomb`, `engine.penalty`) | **Change to moths** | Same rule (do not click), with calmer art. In Relax mode a moth tap costs no combo |
| `fail()` → `flashMiss()` → `ThinkaFx.shake(el)` | **Change** | This language never shakes on a mistake (§9.1.5). A miss becomes a soft grey "miss" label and a combo reset only |
| HUD combo `streak × mult` where `mult = 1 + min(3, floor(streak / 4))` | **Change** | Replace with the combo counter in §10.3, and a multiplier of (1 + combo/25), capped at 2×, applied inside `Arcade.Scoring` (not in the HUD painter) so `build/test_arcade.js` can test it |
| `popGrade_(accuracy)` → S ≥ 95, A ≥ 90, B ≥ 75, else C | **Keep the function, show it to seniors only** | Add D below 70, and S requires a full combo. Foundation and Intermediate see stars only |
| `POP_MUSIC_KEY = 'arcade_pop_music'`, `startPopMusic_()` / `stopPopMusic_()` triangle melody on a `setTimeout(beat, 420)` | **Keep the toggle, the storage key and the synth idea. Change the clock** | The melody runs on its own 420ms timer, so it drifts from the notes. Drive it from the same beat grid, scheduled on `AudioContext.currentTime`. Move the synth into `common/thinka-sfx.js` (§11) |
| 4:3 playfield (`.arcade-page--pop .arcade-stage { aspect-ratio: 4 / 3 }`, tested in `test_arcade.js`) | **Keep** | It matches §10.4. Keep that test |
| DOM nodes per note (`addToStage('arcade-hit')`, ring `transform: scale()` each frame) | **Keep for Term 1, plan a canvas later** | Scaling a ring through `transform` is fine at 24 notes. Move to a single canvas only if Lite mode (§16) shows Pop below 30fps on the reference laptop |
| Tests in `build/test_arcade.js` that check the 4:3 stage, `popGrade_` and `POP_MUSIC_KEY` | **Keep, then extend** | Add tests for the fixed windows, the seeded beatmap, the follow-slider ratio and the combo multiplier |

### 10.1 Hit objects
| Object | What the child does | Skill | Level | PR #9 origin |
|---|---|---|---|---|
| **Firefly circle** | Click when the approach ring meets the circle | Point and click with timing | 1 | `single` |
| **Approach ring** | A ring starts at about 2× the circle size and shrinks to 1× over the approach time (AR) | Anticipation, looking ahead | 1 | `arcade-approach` (scale 2.15 → 1) |
| **Numbered chains** | Circles show 1, 2, 3… in colour groups. Click them in order | Sequencing, which links to Week 5 | 2 | `'n'` numbering (now restarts per group) |
| **Hold lantern** | Press and hold until the ring closes, then release | Steady press | 3 | `hold` |
| **Slider (trail)** | Press on the head, *hold*, keep the cursor on the follow-ball along a curved signal-trace path, release at the tail | Click-and-drag control, which trackpads find hard | 3 | `slider` (rebuilt as a true follow-slider) |
| **Double-click flower** | Two clicks inside the window | Double-click timing (W2 curriculum) | 4 | `double` |
| **Golden firefly** | A bonus circle worth double | A reason to stay accurate | 5 | `gold` |
| **Reverse slider** | The trail bounces back once (an arrow at the tail) | Change of direction while dragging | 5 | new |
| **Spinner (windmill)** | Hold and circle the cursor around the centre to fill the meter | Continuous motion, trackpad fluency | 6 | new |
| **Moth (do not click)** | Grey moths drift through. Leave them alone | Inhibition | 5 | `bomb` (renamed, gentler) |

### 10.2 Timing windows and judgements
Timing is measured from the moment the ring meets the circle (`note.hitAt`). The windows widen for younger bands, and Foundation has an extra **Relax** rule (below). These fixed numbers replace PR #9's `life`-derived `windows` object. The labels are PR #9's Perfect / Great / Good, with "Good" renamed "OK".

| Judgement | Points | Label and colour | Foundation | Intermediate | Senior |
|---|---|---|---|---|---|
| Perfect | 300 | **PERFECT** in Sun with an ink outline, plus a big spark burst | ±150ms | ±100ms | ±70ms |
| Great | 100 | **GREAT** in Sky | ±300ms | ±200ms | ±140ms |
| OK | 50 | **OK** in Jacaranda | ±450ms | ±300ms | ±200ms |
| Miss | 0 | A small grey "miss" that drifts down. No sound sting | outside | outside | outside |

- **Judgement text** appears where the circle was, rises 12px and fades over 400ms. Senior bands also see the number (300/100/50).
- **Relax rule (Foundation, and an option for anyone):** a circle does not disappear when the ring closes. It waits up to 2s and accepts a late click as OK. Timing becomes a bonus, not a gate, so a 6-year-old on a sticky trackpad still progresses.
- **Approach rate (AR)** per level: Foundation 1800 → 1400ms, Intermediate 1500 → 1000ms, Senior 1200 → 750ms.
- **Circle size** uses the existing `POP_SIZE` curve (140 → 64px), with a minimum of 80px for Foundation.

### 10.3 Combo counter
- Bottom-left, in Display font at `--t-num`, for example "**24x**". It grows 1.15× on every hit (90ms) and adds a spark at multiples of 10.
- A **combo break** (miss) shrinks the number to 0 with a soft "pff" (§11), and Thinka Bot does `encourage`. There is no harsh sound and no flash.
- **Full combo** (no misses) gives an "FC" ribbon on the grade screen and Thinka Bot's `proud` pose.
- Score per hit = judgement × (1 + combo/25), capped at 2×. This replaces the current flat `STREAK_STEP` bonus in `Arcade.Scoring.hitPoints` and `finalScore`. Star thresholds stay the existing `par` and `target` per level.

### 10.4 Rhythm without music files
- A synthesised beat (§11) at 80 BPM (Foundation), 100 BPM (Intermediate) or 120 BPM (Senior). Hit objects land on beats or half-beats. This is PR #9's optional "♪ Music on" beat (same `arcade_pop_music` toggle, default on), now locked to the note grid.
- **Beatmaps are generated, not authored:** `Arcade.Beatmap.generate(seed, levelSpec)` (new file `appengine/arcade/src/beatmap.js`) grows PR #9's `popPatternSpot_` shapes into a pattern library: a line (3–5 objects), a triangle, an arc, a star, a zigzag "jump", a slider into a circle, and a ring of circles around a spinner. Every play uses a new seed, so no two runs are the same. The seed is stored with the score so a facilitator can replay "Amahle's map".
- **Playfield:** PR #9's 4:3 stage, with a 48px safe margin so objects never sit under the HUD or the screen edge.

### 10.5 Grade screen
On the end-of-level card (§8.4) the Pop version adds:
- **A grade letter for Senior** from PR #9's `popGrade_`, extended: S 95% or more *and* a full combo, A 90%, B 75%, C 70%, else D. **Foundation and Intermediate see stars only.** (PR #9 shows the grade to every band; that changes.)
- Counts: Perfect / Great / OK / Miss, max combo, accuracy %.
- A **"timing bar"**: a small histogram showing whether the child tends to click early or late, with a one-line tip ("You click a little early. Wait for the ring!").
- Stars come from the existing `Arcade.Scoring.starsFor(level, score, done)`, so telemetry and the hub do not change.

### 10.6 Other Arcade zones get the same feel
- **Drag** becomes "Market Lane deliveries": drag stock to the stall that matches, with **slider-style follow paths** in later levels.
- **Combo** keeps "click then key" and adds the approach ring to the click.
- **Catch** and **Zap** are **keyboard** zones (`input: 'keys'` in `arcade/src/levels.js`), so they move to the keyboard weeks (W3–4), not the mouse week.

### 10.7 PR #9's shared effects (`common/thinka-fx.js`, `thinka-fx.css`)
Keep the **module and its API** (`ThinkaFx.reduced()`, `burst(x, y, color)`, `burstFromEvent`, `paintStars(container, earned)`, `celebrate(stars)`, `confetti({count})`). It is small, offline, removes its own nodes, caps particles and checks `prefers-reduced-motion`. Change the following:
- `COLORS` (`#FF5A1F`, `#FACC15`, `#60A5FA`, …) → read the tokens (Ember, Sun, Sky, Protea, Fynbos).
- `MAX_CONFETTI = 42` DOM nodes is over the 24-particle budget (§16.1). Cap it at 24, and use confetti **only** on 3-star end cards, never in lessons or the explainer hand-off.
- `shake(el)` stays for celebrations (4px or less) but is **removed from `flashMiss()`**. There is no shake on mistakes.
- `reduced()` also reads the per-child `thinkaPref_reducedMotion` (§12.3), not only the operating system setting.
- `paintStars()` draws the outlined SVG star slots of §8.4 instead of the "★" text glyph.

### 10.8 PR #9's Maze work: what to keep mechanically
- **`build/generate_maze_art.py`** (PIL, run at build time by a developer only; the PNG output is committed, so `make games` and facilitators never need PIL). Keep its **contracts**: character sheets of 21 frames at 49×52 and tile sheets of 5×4 tiles at 50×50 at 4× resolution, the `TILE_SHAPES` neighbour-code map, deterministic `random.Random(f'{skin}-{code}')` seeding, palettes as plain data (`PALETTES`), and the documented East/West swap in `path_dirs`. Replace the palettes with Karoo, Fynbos and Tidepool, replace `draw_pegman` with a `draw_thinka_bot` that matches §6, and check that the 4× PNGs stay within the §16.2 budget (add a size print to the script).
- **`drawGoal_(svg)`** in `maze/src/main.js` draws the goal as SVG instead of `marker.png`. Keep that approach, and draw the windpump (Karoo), protea (Garden) or lighthouse (Coast) there.
- **`drawBackdrop_(svg)`** replaces the photo backgrounds (`bg_astro.jpg`, `bg_panda.jpg`) with drawn SVG. Keep it: it saves ZIP size and removes third-party photo credits. Swap the three-stop sky gradient for flat world bands (§5).
- **`defaultSkinId_()`** (skin by stage) → replace with "world by lesson week" (`?lesson=` picks the week's world). Otherwise the default comes from the stage.
- The "clean high-contrast path" idea (a rim, a fill and a light inner lane) maps directly onto the signal trace: the inner lane becomes the Ember trace once Run has passed over it.

---

## 11. Sound principles

- **Lessons have no voice-over and no instructional audio.** They may use soft interaction sounds (tap, snap, stamp), which are off by default in lessons and on by default in games. The facilitator can mute the whole class from the live board.
- **All sound is synthesised** with the Web Audio API in one tiny file, `appengine/common/thinka-sfx.js` (about 4 KB). It uses oscillators, a noise buffer and gain envelopes. There are no audio files, so nothing is added to the ZIP. Music (Reboot) keeps its existing bundled tracks.
- **One pentatonic scale** (C major pentatonic) for every pitched sound, so random combos always sound musical.
- **Sound set:** `tap` (a 20ms click), `snap` (a block locks), `stamp`, `hit-perfect`, `hit-great`, `hit-ok` (rising pitch with combo), `slider-tick`, `spin` (a pitch sweep tied to the meter), `star` (one note per star, rising), `badge` (a 3-note arpeggio), `pff` (combo break, soft filtered noise), `bonk` (maze wall, a low wooden knock) and `whoosh` (signal wipe).
- **Volume:** the master level is −14 dB by default. Sounds are 400ms or shorter, except the 3-note badge at 600ms. Most classes have 20+ laptops in one room, so we prefer quiet, short and mid-frequency sounds. There are no high-pitched alarms.
- **No sound carries meaning on its own.** Every sound has a matching visual. The game is fully playable on mute (many school laptops have broken speakers).
- **The audio context only starts after the first click** (a Chrome rule). The Pop beat begins on the "Start" press.
- **Pop music** is PR #9's synthesised melody (`startPopMusic_`), kept behind its existing "♪ Music on/off" toggle (`arcade_pop_music`). It moves into `thinka-sfx.js` and is scheduled from the note grid (§10.4), so the music and the circles share one clock.

---

## 12. Accessibility

### 12.1 Contrast
- Text: 4.5:1 or more (ink and ink-2 on paper meet it easily). Large text (24px bold or larger): 3:1 or more.
- UI parts and icon strokes: 3:1 or more against their ground. The ink outline makes this automatic.
- Night Shift worlds: paper text on night grounds is about 15:1. Coloured objects keep their ink outline on dark grounds.

### 12.2 Colour-blind safety
- Status is always **colour + icon + word**: Done ✓, Working ▶, Needs help ✋, Not signed in (dashed circle).
- The success/mistake pair is **Fynbos green vs Jacaranda purple**, which are distinct for protanopia and deuteranopia (green reads tan or yellow, purple reads blue) and have different icons.
- Stars use a filled-vs-outlined shape, not yellow vs grey.
- Combo colours in Pop are paired with **numbers** on every circle.
- Blockly categories are also told apart by block shape and icon, not only hue.

### 12.3 Reduced motion
- Respect `prefers-reduced-motion: reduce` **and** an in-app toggle stored per child (`thinkaPref_reducedMotion`, synced like other progress keys), because many school laptops never have the OS setting changed.
- In reduced-motion mode: no particles, no hops, no shake, no idle bob, pulses become a static thicker outline, slides become 120ms fades, and the signal wipe becomes a 200ms cross-fade.
- **Pop in reduced-motion mode:** the approach ring stays, because it carries the timing information, but it shrinks in 4 discrete steps rather than smoothly, and Relax mode is on by default.

### 12.4 Large targets for young children
- Minimum targets: Foundation 64px, Intermediate 48px, Senior 44px, with at least 12px between targets.
- Drag targets accept drops within 1.5× their drawn size for Foundation (`DRAG_SLACK` already allows this).
- Nothing requires a double-click except the double-click lesson itself, and there the window is 600ms for Foundation.
- Nothing requires holding for more than 1.5s.

### 12.5 Keyboard access
- Every interactive element is reachable with Tab and shows a **focus ring**: a 3px Sky outline with a 2px paper gap (`outline: 3px solid var(--sky); outline-offset: 2px`).
- Explainer drag-and-drop already has a click-to-place fallback (`installInput` in `player.js`). That becomes the rule for every drag interaction: **every drag has a click-click alternative**.
- Pop has a keyboard mode for children who cannot use a pointing device: Z and X keys to hit while the cursor auto-moves (this is osu!'s own convention), plus a "follow the beat" mode.
- Game shortcuts (shown on the pause card): Space = Run / Start, R = Replay, H = Hint, Esc = Pause.

### 12.6 Reading load
- Foundation screens should be usable without reading. Every instruction is also an animated demonstration by Thinka Bot (`point` pose plus a ghost hand cursor).
- Senior term cards (`opts.terms` in the player) stay optional side panels.

---

## 13. Scaling from Grade 1 to Grade 9

It is one system with three dials, all driven by `data-band`.

| Dial | Foundation (Gr 1–3) | Intermediate (Gr 4–6) | Senior (Gr 7–9) |
|---|---|---|---|
| Shape | Fat strokes (3px), big radius (22px), big lift | Medium | Crisp (2px, 12px radius), small lift |
| Type | 22px body, very short words | 19px, short labels | 17px, sentences, monospace for code |
| Thinka Bot | Large co-star, on stage | Helper, appears in the corner | Small HUD avatar, hints only. Can be minimised |
| Illustration | Full world scenery, props, characters | Scenery simplified to 2 layers | Mostly flat grounds, diagrams, a "blueprint" overlay (dot grid and dimension lines) |
| Colour | Full world palette | Full world palette | Paper or **Night Shift** (choice saved per child), world hue as accent only |
| Feedback | Stars, big celebrations | Stars, accuracy % | Stars, grade letters, stats, timing bar |
| Density | 1 task per screen | 1–2 | A full HUD and side panels allowed |
| Copy voice | "Tap!", "Go!" | "Drag one arrow" | "Order matters. The wrong sequence bumps." |
| Motion | Bouncy (snap ease, full juice) | Same, a little less | Restrained: shorter, no hops, particles only for 3 stars |

The test: a Grade 9 learner should look at the senior screen and see a clean tool, not a baby game. A Grade 1 child should see a toy. Both are recognisably Thinka, because the ink outline, the Ember signal, the paper cards and Thinka Bot are always present.

---

## 14. Copy voice (all audiences)

- **Kids:** second person, present tense, verbs first ("Drag one arrow"). No "wrong", "fail" or "lose". Use "Try again", "Almost", "Fix it".
- **Facilitators:** calm and procedural ("Walk over to anyone marked Needs help"). This matches the tone already in `class.html`.
- **Parents:** plain words, no acronyms or abbreviations at all ("Grade 2", not "Gr 2"; "words a minute", not "WPM"), "extra-curricular" (never "after-school"), short and warm, and the child's first name rather than "he" or "she" (the generator does not know pronouns). See Term 1 plan §f.

---

## 15. Applying the system to existing screens

| Screen / file | Change |
|---|---|
| `appengine/common/thinka-theme.css`, `common.css` | Replace dark navy theme variables with the tokens. Keep class names so games keep working, and restyle them |
| `appengine/index.html` + `index/hub.js`, `index/style.css` | Hub: a "Today's lesson" hero card, a Term map trace, world-tinted game cards. Retire `title.png` and `title-beta.png`. The PNG game thumbnails become world SVG cards |
| `appengine/lesson-play.html`, `lessons/player.css`, `player.js` | New HUD bar, signal-trace scene dots, Thinka Bot symbol, signal wipe replacing `#xpCelebrate` |
| `appengine/maze/*` | Karoo Trails skin: path tiles as signal trace, windpump goal, Thinka Bot sprite. Tile and character PNG sheets come from `build/generate_maze_art.py` (PR #9 version, new palettes and `draw_thinka_bot`). The goal and backdrop are drawn as SVG by PR #9's `drawGoal_` / `drawBackdrop_` (§10.8). With `?lesson=`, skip the unit's picture-book (`Maze.Explain.maybeAutoShow`) so nothing stops the hand-off |
| `appengine/arcade/*` | Firefly Pop (§10, built on PR #9's `popController()`), HUD, end card. With `?lesson=`, treat the zone's how-to card as seen (`hasSeenExplainer`), because the lesson explainer has already taught it |
| `appengine/keys/*` | Market Lane skin, Andika text, JetBrains Mono for Code mode |
| `appengine/class.html`, `class.css`, new `live.html` | Live board (§8.8) |
| `common/class_signin.js`, `class_signin.css` | Tap-your-name tiles (§8.7) |
| Classic games (Puzzle, Bird, Turtle, Movie, Music, Pond) | Term 1: only restyle the shared chrome (header, buttons, dialogs, end card) through `common.css`. Their internal art waits for Term 2 |

---

## 16. Low-spec laptop performance rules

**Reference device:** a 2019–2021 education laptop with an Intel Celeron N4020 / N4120 (or an older Core i3), 4 GB RAM, a 1366×768 TN panel, Windows 10 or older macOS, running Chrome or Edge 100+. Every screen must hold **30 fps or more** there, with a target of 60 fps.

### 16.1 Hard rules
1. **No runtime network.** No CDNs, web fonts, analytics or remote images. `build/test_offline_first.js` already checks this, and it gets extended to fail on any `http(s)://` in CSS `url()`, `@font-face` or `<img src>`.
2. **No WebGL, no WebGPU.** Canvas 2D and DOM/SVG only.
3. **Animate only `transform` and `opacity`.** Never animate `width`, `height`, `top`, `left`, `box-shadow`, `filter`, or SVG path data at 60fps. (Thinka Bot pose changes are class swaps, not tweens of path data.)
4. **No `backdrop-filter`, no `filter: blur()`, no `mix-blend-mode`** on anything visible during gameplay. Overlays are solid colours with alpha.
5. **One `requestAnimationFrame` loop per page**, owned by the game engine. CSS animations pause when the tab is hidden (`visibilitychange`).
6. **Concurrent animation budget:** 12 or fewer CSS-animated elements at once in lessons, and 24 or fewer particles in games.
7. **Pop playfield:** Term 1 keeps PR #9's DOM notes (one button plus one ring per live note, rings scaled through `transform`) with **at most 8 notes alive at once**. If Lite-mode measurement shows Pop below 30fps on the reference laptop, move rings, trails and particles onto one `<canvas>` (the preview HTML shows that version) and keep the DOM for the HUD and for keyboard-accessible buttons.
8. **`will-change`** only on the 1–3 elements that are actually moving, removed afterwards.
9. **Lite mode:** measure the rAF frame time over the first 2s of each game. If the median is above 28ms, switch on `data-lite="1"`: no particles, no idle animations, signal trace without dash animation, and Pop trails drawn every other frame. It is stored per laptop (not per child), because it describes the machine.
10. **Memory:** keep pages small. Under 150 MB JS heap per game page. Clear timers on scene change (`ctx.onCleanup` already exists for this).

### 16.2 Size budgets (gzipped where relevant)
| Item | Budget |
|---|---|
| Fonts (all) | 200 KB or less |
| `thinka-tokens.css` + `thinka-ui.css` | 25 KB or less |
| `thinka-bot.js` (SVG + poses) | 10 KB or less |
| `thinka-sfx.js` | 5 KB or less |
| Icon sprite | 15 KB or less |
| One world's SVG art | 40 KB or less (8 worlds = 320 KB or less) |
| Each lesson module `lessons/<slug>.js` + `.css` | 60 KB or less |
| **Total ZIP growth from the design language** | **2 MB or less** (much of it is offset by deleting the PNG thumbnails and title PNGs) |

### 16.3 Browser support
Chrome and Edge 90+ (Chromium). Firefox and Safari should work but are not tested every build. CSS custom properties, `clamp()` and grid are allowed. `:has()`, container queries and `@layer` are avoided until school laptops are known to be newer.

### 16.4 Checks
- Add `build/test_design_tokens.js`: fail the build if a CSS file uses a raw hex outside `thinka-tokens.css` (with an allowlist for legacy game files during migration), uses `backdrop-filter` or `blur(`, or animates a non-transform/opacity property in `@keyframes`.
- Manual check each release: open the hub, a lesson, Maze, Pop and the live board on the oldest Thinka laptop with Chrome DevTools' FPS meter. Record the result in the release notes.
