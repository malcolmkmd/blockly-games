# Phaser 3 vertical slice + one-click updates — implementation spec

For: Claude Opus (`--model opus --effort high`), 12:55 PM SAST build on Malcolm's MacBook.
Prepared: 26 Dec 2026 on the prep box. Nothing here has been applied to the repo yet.
Repo baseline checked: GitHub `malcolmkmd/blockly-games` `master` = `60bef00` "Ship Week 8 Signal Tower, Play-Swap launch, and printable showcase report for Grades 1-9." (26 Dec 2026, 08:50 SAST).
The MacBook also has local Pass 1 work on branch `wip/ux-pass1` that is not on GitHub. **Build on top of the local working tree (Pass 1 + Pass 2), not a fresh checkout of master.** Where this spec names a hook that Pass 1/2 renamed (for example `ThinkaProgress`, `ThinkaHub`), use the name that exists in the working tree and keep its behaviour.

## 0. Prep files to copy in

All under `/workspace/thinka-phaser-prep/` on the box:

| Prep path | Goes to (repo) |
|---|---|
| `third-party/phaser/phaser.min.js` (+ `LICENSE.md`, `VERSION.txt`) | `third-party/phaser/` (tracked) and copied to `appengine/third-party/phaser/` at build time. See §1. |
| `thinka-art/bot/thinka-bot.png` | `appengine/thinka-art/bot/thinka-bot.png` |
| `thinka-art/g1w1/*` | `appengine/thinka-art/g1w1/` |
| `thinka-art/pop/*` | `appengine/thinka-art/pop/` |
| `art-pack-preview.png` | reference only (do not ship) |

Art inventory (all checked visually; sprites are transparent PNGs, palette-optimised):

- `bot/thinka-bot.png` 512×512, 17 KB. Matches the existing SVG Thinka Bot (star eyes, ember body with T, star antenna, wheel).
- `g1w1/g1w1-desk-bg.webp` 1366×768, 106 KB (plus `.png` fallback 498 KB). Warm wooden classroom desk, empty centre.
- `g1w1/part-laptop.png`, `part-camera.png`, `part-keyboard.png`, `part-mouse.png`, `part-speaker.png`, `part-power.png`, `part-mic.png`, `part-trackpad.png`: each 384×384, 13–27 KB.
- `g1w1/g1w1-parts-sheet.png` 1536×768 + `g1w1-parts-sheet.json` (4×2 grid of 384 px cells, alphabetical: camera, keyboard, laptop, mic / mouse, power, speaker, trackpad).
- `pop/pop-stage-bg.webp` 1366×768, 61 KB (plus `.png` 358 KB). Night-shift purple stage, calm centre.
- `pop/orb-ember.png`, `orb-teal.png`, `orb-gold.png`, `star-burst.png`: each 256×256, 11–13 KB.
- `pop/pop-orb-sprites.png` 1024×256 + `pop-orb-sprites.json` (ember, teal, gold, star-burst).

Ship the individual sprites (simplest, and lets Phaser load only what a scene needs). Use the `.webp` backgrounds at runtime; keep the `.png` only if a test needs it. Whole art pack is about 1.5 MB including sheets and PNG backgrounds; the runtime subset (webp backgrounds + individual sprites) is about 0.4 MB.

## 1. Directory layout and build

```
third-party/phaser/phaser.min.js        tracked source of truth (repo root third-party/, like third-party/base.js)
third-party/phaser/LICENSE.md
third-party/phaser/VERSION.txt
appengine/third-party/phaser/phaser.min.js   runtime copy (appengine/third-party/ is git-ignored and produced by make deps)
appengine/thinka-art/bot|g1w1|pop/...   tracked art
appengine/common/thinka-phaser.js       small loader + shared helpers (new)
appengine/lessons/computer-phaser.js    Grade 1 Week 1 Phaser scenes (new)
appengine/arcade/src/pop-phaser.js      Pop Phaser scene (new)
build/updater.py                        update logic (new), called from build/serve.py
```

Why not only `appengine/third-party/phaser/`: `.gitignore` ignores `appengine/third-party/`, and `make clean-deps` deletes it. A file committed only there would be lost. So:

1. Commit the bundle in `third-party/phaser/`.
2. In the `deps` target add: `mkdir -p appengine/third-party/phaser && cp third-party/phaser/phaser.min.js third-party/phaser/LICENSE.md appengine/third-party/phaser/`.
3. `make offline` must work on a machine that never ran `make deps` for Phaser: in `build/pack_offline.sh`, after copying `appengine/.`, copy `third-party/phaser/phaser.min.js` into `$GAMES/third-party/phaser/` if it is missing. `appengine/thinka-art/` is copied automatically by `cp -R appengine/.`.
4. Pages reference `third-party/phaser/phaser.min.js` relative to the web root (`appengine/` in dev, `game-files/` in the pack).

Do not add Phaser or the new scene files to Closure compilation. Load them with plain `<script>` tags. Phaser 3.90 is already minified.

Offline check: `make offline`, unzip, and confirm `game-files/third-party/phaser/phaser.min.js` and `game-files/thinka-art/` exist, and that no page requests a CDN.

## 2. Shared mounting helper (`appengine/common/thinka-phaser.js`)

- `ThinkaPhaser.load(cb)`: injects the Phaser script once, calls `cb` when `window.Phaser` exists; on failure calls the fallback (keep the current DOM/SVG version of that screen as the fallback so a laptop without WebGL/Canvas still works).
- `ThinkaPhaser.mount(parentEl, config)`: creates the game with
  `type: Phaser.AUTO`, `width: 1366`, `height: 768`, `scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH }`, `backgroundColor` matching the scene, `banner: false`, `audio: { noAudio: true }` (use existing `ThinkaSfx` for sound so the mute button keeps working), `input: { activePointers: 2 }`.
- Destroy the game (`game.destroy(true)`) when the lesson step or arcade level changes, so repeated rounds do not leak canvases or listeners.
- Text: use the bundled fonts (`Bricolage Grotesque` display, `Andika` text). Wait for `document.fonts.ready` before the first text draw, or text falls back for one frame.
- Respect `prefers-reduced-motion`: keep feedback, drop screen shake and long particle flights.
- Colours from `thinka-tokens.css`: paper `#FBF6EC`, ink `#241C35`, ember `#FF5A1F`, sun `#FFC233`, tidepool `#14B8A6`, jacaranda `#8B6CF6` (try-again), fynbos `#1FA463` (correct). **No red for mistakes.**

## 3. Grade 1 Week 1 "Knowing Your Computer" in Phaser

Where: `lesson-play.html?week=1` for the foundation band (Grades 1–3). `lessons/load.js` loads the module `computer` (`lessons/computer.js`, `ThinkaModules.computer = {scenes, exercise}`). Keep that module contract: the player calls scene `setup(ctx)` and the scene reports through `ctx.done()`, `ctx.recordAttempt(ok, meta)`, `ctx.hint()`, `ctx.setFace()`, and at the end `ThinkaPlayer.finishExercise()`. The Phaser version must call the same ctx methods with the same meta (`partsCorrectFirstTry`, `roundType`) so stars, `ThinkaMetrics`, class sync, badges (`computer-care`), rewards and the parent report stay identical.

Mount: inside `#xpRoot`, create a `<div class="tk-phaser-stage">` that fills the play area under the caption bar. Keep the existing header (Lessons, dots, Need help, Sound, Replay) and caption as DOM. Only foundation-band Week 1 uses Phaser in this slice; Grades 4–9 Week 1 stays as it is.

Art direction: scrap the old SVG laptop. Scene = `g1w1-desk-bg` full bleed, `part-laptop` sitting on the desk centre, Thinka Bot (`thinka-bot.png`) at the lower left, bobbing gently (idle tween, ±4 px, 1.6 s). A tray card on the right holds the part tiles for the round.

Make the missing slots visible (Malcolm: the old game showed a finished laptop with no target):
- For drag rounds, the laptop starts with the needed part **missing**: draw a dashed ink cut-out "slot" with a soft ember glow pulse where the part belongs (screen area, keyboard area, etc.). Phaser can draw the slot as a rounded rectangle with a dashed stroke on top of the laptop sprite, positioned from a small anchor table (fractions of the laptop sprite). When the part lands, the slot fills with the part sprite, a squash-and-stretch pop, a few star particles from `star-burst`, and `ThinkaSfx` snap.
- First move of the lesson: an animated guide hand/arrow travels from the tray tile to its slot once, then fades. Show it again after 8 s idle.

Interaction (tap or drag, both must work; the old drag handler swallowed clicks):
- Drag: `this.input.setDraggable(tile)`; on `dragend`, if the tile centre is within the slot's generous hit area (slot bounds inflated by 40 px), snap it in; otherwise tween it back to the tray with a small wobble.
- Tap: tapping a tile selects it (tile lifts and gets an ember outline); then tapping the slot places it. Tapping the selected tile again deselects.
- Wrong placement: tile wobbles, floats back, slot glows jacaranda briefly, Thinka Bot does the encourage pose, hint text "Try again. Look at the picture." Never red, never a buzzer.

Rounds for the foundation band (keep the existing 10-round hunt structure and order from `huntBank('foundation')`, but rewrite every prompt as a concrete question a 6-year-old understands). Use these prompts:

| # | Type | Answer part | Prompt (foundation) |
|---|---|---|---|
| 1 | tap | screen | Tap the screen. |
| 2 | drag | keyboard | Put the keys on the laptop. |
| 3 | tap | trackpad | Tap the trackpad. It moves the pointer. |
| 4 | tap | power | Tap the power button. |
| 5 | tap | camera | Which part of the computer can see you? |
| 6 | tap | speaker | Which part plays sound? |
| 7 | drag | mouse | Put the mouse next to the laptop. |
| 8 | tap | mic | Which part can hear you? |
| 9 | drag | screen | Put the screen on the laptop. |
| 10 | tap | keyboard | Which part do you press to type? |

Rules for copy: one short sentence, names the part or its job, no "Drag a part", no "Build it", no "Tap me". Show the part name as a label under each tray tile, with the picture above it (tiles are never text-only). Say **"Teacher"**, never "facilitator", anywhere a student can see. Adult pages may keep their existing wording.

Round progress: big dots or "3 of 10" in the display font. End of lesson: laptop lights up, Thinka Bot cheers, star burst, then the existing finish flow (`ThinkaPlayer.finishExercise()`) so the lesson completion, stars and unlock of extra games behave exactly as now.

Assets for mic/mouse/speaker/camera are separate sprites placed on the desk beside the laptop for "which part" rounds, as a row of chunky objects the child taps. Each tap target must be at least 96×96 px on the 1366×768 stage.

## 4. Arcade Pop in Phaser

Where: Pop is **not** a separate `appengine/pop/` folder. It is the Arcade zone `pop`, played at `arcade.html?zone=pop&level=N`, implemented in `appengine/arcade/src/` (`main.js` `popController()`, `beatmap.js`, `scoring.js`, `levels.js`, `engine.js`). Keep the URL, level list, beatmaps, scoring and judgements (perfect / great / ok / miss), relax mode (`arcade_pop_relax`), music toggle (`arcade_pop_music`), run record (`thinkaRuns_arcade_pop`), Champions board and result card.

Approach: keep the existing controller's timing, spawning schedule and scoring as the source of truth, and replace only the drawing layer with a Phaser scene. The Phaser scene receives spawn events and reports hits back with the pointer position and timestamp, so scores do not change. If that split is too invasive, port the controller into the scene but keep `scoring.js` and `beatmap.js` unchanged and assert identical scores in `test_arcade.js`.

Look and feel:
- Background `pop-stage-bg` (cover the playfield). Targets are `orb-ember`, `orb-teal`, `orb-gold`, chosen per note type or cycled.
- osu!-style approach ring: a paper-white circle that shrinks onto the orb; tap when it meets the orb edge.
- Hit: orb squashes, `star-burst` pops, 8–14 small particles, floating "+points" in the display font, judgement word (Perfect / Great / OK) in sun/fynbos/paper colours.
- Miss: orb fades to jacaranda and drifts down. No red.
- Combo counter top right, big display numerals, bumps (scale 1.2 → 1) on each hit; milestone burst at 10, 25, 50.
- Idle life: slow drifting sparkles, bunting sway is optional and subtle.
- Signed-in students: use the signed-in name and grade; do not ask "Who is playing?" again (Pass 2 item).

Progress hooks: keep the existing calls in `main.js` (`ThinkaMetrics.exerciseOpen/exerciseWrong/exerciseDone`, best scores, `thinkaRuns_arcade_pop`) exactly as they are, so per-grade leaderboards and parent-report rewards keep working.

Lock/teacher pass: Pop stays behind the same extra-game lock as today (unlocked by finishing the weekly lesson, a live-board pass, or the teacher code). Do not add a new way in.

## 5. One-click "Check for updates"

Goal: the teacher presses one button on the consolidated Teacher Dashboard (`live.html`), and the class laptop updates the games from GitHub `malcolmkmd/blockly-games` when it has internet, without touching student progress, class rosters, launched games or teacher settings.

### 5.1 Version identity

There are no GitHub releases or tags (checked 26 Dec 2026: 0 releases, 0 tags), so track the `master` commit.

- Add `thinka-version.json` at the install root and in the web root: `{"commit": "<sha>", "date": "<iso>", "label": "Term 1 2027 · Week 8"}`. `build/pack_offline.sh` writes it from `git rev-parse HEAD` when run in a checkout. The updater writes it after each update.
- If the file is missing (older installs), report `current: null` and treat any remote commit as an update.

### 5.2 Install layout detection

- Dev checkout: repo root has `appengine/`, `build/serve.py`; data in `<repo>/data/thinka-class.json` (or `THINKA_DATA_DIR`).
- Offline pack: `Thinka Coding Games/` with `game-files/`, `server/` (serve.py, class_api.py, class_store.py, race_*.py, bundled Windows python), `Start Class (Mac).command`, `Start Class (Windows).bat`, `README.txt`, and `data/`.
- `serve.py` already knows the web root (`web_root()`). The install root is its parent. Data dir = `THINKA_DATA_DIR` or `<install root>/data`.

### 5.3 `GET /api/update/status`

Read-only, no teacher code needed, never blocks the page (timeout 4 s).
Response:
```json
{"current": {"commit": "60bef00", "date": "...", "label": "..."},
 "latest": {"commit": "abc1234", "date": "...", "message": "..."},
 "updateAvailable": true, "offline": false, "checkedAt": "...", "canInstall": true, "reason": ""}
```
- Latest = `GET https://api.github.com/repos/malcolmkmd/blockly-games/commits/master` (stdlib `urllib`, `User-Agent: ThinkaUpdater`). Compare full SHAs.
- Any network error, DNS failure or timeout: HTTP 200 with `offline: true`, `updateAvailable: false`, `latest: null`.
- `canInstall: false` with a reason when the install folder is not writable, or the server is not the teacher laptop.
- Cache the GitHub answer for 10 minutes so opening the dashboard repeatedly does not hit the API limit (60 requests/hour unauthenticated).

### 5.4 `POST /api/update/apply`

Body `{"commit": "<sha from status>"}`, optional. Steps:

1. **Authorise.** Only from the teacher laptop: client address must be loopback (`127.0.0.1` / `::1`). Require header `X-Thinka-Teacher-Code`. The teacher code lives in the browser today (`ThinkaConfig.TEACHER_PASSWORD = 'thinka'`, override in localStorage `thinkaTeacherPassword`), so the server cannot read a changed code. Keep a server copy: `<data dir>/teacher-settings.json` with a salted SHA-256 of the teacher code, defaulting to `thinka`. When the teacher changes the code on the dashboard, also POST it to a small `/api/update/teacher-code` sync (loopback only) so the server copy follows. Compare with `hmac.compare_digest`. Also require header `X-Thinka-Update: 1` and, if `Origin` is present, that it matches this server, to block cross-site form posts. Wrong code: 403.
2. **Download** `https://codeload.github.com/malcolmkmd/blockly-games/zip/<sha>` (or `.../zip/refs/heads/master`) into a temp dir **outside** the install and data folders (`tempfile.mkdtemp()`). Stream with a size cap (for example 300 MB) and timeouts.
3. **Verify integrity:** the download is a valid zip (`zipfile.is_zipfile`, `testzip()`); no entry path is absolute or contains `..`; exactly one top folder `blockly-games-<sha>/`; required files exist (`serve.py`, `build/serve.py`, `appengine/index.html`, `appengine/live.html`, `Makefile`). If the repo checkout in the zip lacks built `generated/compressed.js` bundles or `appengine/third-party/` (these are git-ignored and produced by `make games` / `make deps`), **do not install from the source zip**. Instead prefer a release asset or a published offline ZIP if one is added later; until then, the updater must build: if `make`, `java` and the closure compiler are available, run `make deps && make games` in the temp dir; otherwise stop with "This update needs the offline package. Ask Thinka for the new offline ZIP." and change nothing. Decide this by checking whether `appengine/maze/generated/compressed.js` exists in the zip. Record the choice in the status response as `installMode`.
4. **Stage** the new app files in `<install root>/.update-staging/` (same filesystem, so the swap is a rename).
5. **Back up** the current app files to `<install root>/.update-backup/<timestamp>-<oldsha>/`. Keep the last 2 backups.
6. **Swap only app code and assets:**
   - Offline pack: replace `game-files/`, `server/*.py`, `Start Class` launchers, `README.txt`. Never replace or delete `server/python/` unless the update ships a newer one and the copy succeeds. Never touch `data/`.
   - Dev checkout: replace tracked app files (`appengine/`, `build/`, `serve.py`, `Makefile`, docs). Never touch `data/`, `.git/`, `offline/`, `node_modules/`. If the dev checkout has uncommitted changes (`git status --porcelain` not empty), refuse with "This copy has unsaved changes" rather than overwrite Malcolm's work.
   - Always exclude any path named `data`, any `*.sqlite`, `*.db`, `thinka-class.json`, `teacher-settings.json`, and anything under `THINKA_DATA_DIR`.
   - Files the new version no longer has are removed from app folders only (swap whole folders by rename rather than copying over, so stale files disappear).
7. **Write** `thinka-version.json` with the new commit.
8. **Roll back** automatically if any step from 5 onward fails: restore the backup, return an error, leave the class working.
9. **Restart:** the running Python process still holds the old `serve.py` in memory. Static files are served from disk, so page changes apply on reload, but server changes need a restart. Response: `{"ok": true, "restartRequired": true|false, "from": "...", "to": "..."}`. If server files changed, the dashboard says "Update installed. Close the Start Class window and double-click Start Class again." Otherwise "Update installed. Reload the page." Optional later: self re-exec with `os.execv`.
10. Run apply on a worker thread; expose progress via `GET /api/update/progress` (`{"phase": "downloading|checking|backing-up|installing|done|error", "percent": n}`) so the card can show progress. Only one update at a time (lock).

Student browsers keep their own localStorage progress; the updater never serves anything that clears it. Do not change localStorage key names in the update.

### 5.5 Teacher Dashboard card (`live.html`)

Place a small "Updates" card at the bottom of the consolidated Teacher Dashboard (teacher-only page, `data-thinka-gate="off"`). Contents:
- "Version: Term 1 2027 · Week 8 (60bef00)".
- Button **Check for updates**.
- Status line, plain language:
  - "You have the newest version."
  - "A new version is ready." + button **Install update**.
  - "No internet right now. Connect to Wi-Fi and try again." (when `offline`).
  - "Downloading the update…" / "Installing…" with a progress bar.
  - "Update installed. Reload the page." with a **Reload** button.
  - "The update did not install. Your games are unchanged." on error.
- Installing asks for the teacher code in the masked non-credential field used elsewhere (not `<input type="password">`, `autocomplete="off"`, `-webkit-text-security: disc`), unless the dashboard is already unlocked this session.
- Never show this card on student pages.

### 5.6 Tests for the updater

Add `build/test_update.py` (stdlib only): fake GitHub with a local HTTP server; check status online/offline, apply refuses non-loopback and wrong code, zip-slip entries rejected, data dir byte-for-byte unchanged after apply (hash `data/thinka-class.json` before and after), rollback on a forced failure, dev checkout with uncommitted changes refused.

## 6. Keep these green

`make test-levels`, `make test`, `make games`, `make offline`. Add tests rather than weakening existing ones: a lessons-play check that foundation Week 1 mounts the Phaser stage and still calls `finishExercise`, an arcade check that Pop scores are unchanged, and an offline-pack check that Phaser and `thinka-art` are inside the ZIP.

Also carry the standing Pass 2 rules into these screens: "Teacher" not "facilitator" for students; clear child-friendly instructions; 1366×768 layout with no scrolling; no browser password saving.

## 7. Known gaps in the art

- `part-laptop.png` shows a complete laptop. Missing-part slots are drawn by Phaser on top (dashed glowing cut-outs), not baked into the art.
- There is no separate "screen" sprite; the screen is part of the laptop. For "Put the screen on the laptop", use a cropped copy of the laptop's screen area or draw a rounded sky-blue screen card in the same style.
- Thinka Bot is one pose (waving). Other poses still come from the existing SVG `ThinkaBot` until more poses are drawn.
- No sound assets are included; keep `ThinkaSfx`.
