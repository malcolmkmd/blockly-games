#!/bin/bash
# Build offline/Thinka-Coding-Games-offline.zip for facilitators.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$(pwd)"
PACK="$ROOT/offline/Thinka Coding Games"
GAMES="$PACK/game-files"
STAGE="$ROOT/offline/_stage"

rm -rf "$ROOT/offline"
mkdir -p "$GAMES" "$PACK/server" "$STAGE"

cp -R appengine/. "$GAMES/"

# Phaser 3 and the Thinka art pack ship inside game-files even when
# `make deps` was never run on this machine (appengine/third-party/ is
# git-ignored; third-party/phaser/ is the tracked source of truth).
mkdir -p "$GAMES/third-party/phaser"
if [ ! -f "$GAMES/third-party/phaser/phaser.min.js" ]; then
  cp third-party/phaser/phaser.min.js "$GAMES/third-party/phaser/"
fi
cp third-party/phaser/LICENSE.md "$GAMES/third-party/phaser/LICENSE.md"
# three.js (3D Maze) comes from the tracked third-party/three/ the same way.
mkdir -p "$GAMES/third-party/three"
cp third-party/three/three.min.js third-party/three/LICENSE "$GAMES/third-party/three/"
if [ ! -d "$GAMES/thinka-art" ]; then
  cp -R appengine/thinka-art "$GAMES/thinka-art"
fi
# Reference sheets and PNG copies of the WebP backgrounds are not used at runtime.
rm -f "$GAMES/thinka-art/g1w1/g1w1-desk-bg.png" "$GAMES/thinka-art/pop/pop-stage-bg.png" \
      "$GAMES/thinka-art/g1w1/g1w1-parts-sheet.png" "$GAMES/thinka-art/g1w1/g1w1-parts-sheet.json" \
      "$GAMES/thinka-art/pop/pop-orb-sprites.png" "$GAMES/thinka-art/pop/pop-orb-sprites.json"

rm -f "$GAMES"/*.yaml "$GAMES"/*.py "$GAMES"/*.sh || true
rm -f "$GAMES/admin.html" "$GAMES/apple-touch-icon.png" "$GAMES/favicon.ico" "$GAMES/robots.txt" || true
rm -rf "$GAMES/gallery" "$GAMES/gallery_api" "$GAMES/generated"
find "$GAMES" -type d -name src -prune -exec rm -rf {} +
mkdir -p "$GAMES/src"
cp appengine/src/thinka.config.js "$GAMES/src/thinka.config.js"
# Pop's Phaser renderer is a plain script (not Closure) that lives in src/.
mkdir -p "$GAMES/arcade/src"
cp appengine/arcade/src/pop-phaser.js "$GAMES/arcade/src/pop-phaser.js"
cp appengine/arcade/src/bugsquash-phaser.js "$GAMES/arcade/src/bugsquash-phaser.js"
find "$GAMES" -name 'uncompressed.js' -delete
find "$GAMES" -name '.DS_Store' -delete
rm -f "$GAMES/index/title.png" "$GAMES/index/title-beta.png"
rm -f "$GAMES/pond/crobots.txt"
rm -rf "$GAMES/pond/battle"
rm -f "$GAMES/common/stripes.svg"
rm -f "$GAMES/third-party/base.js"
rm -f "$GAMES/third-party/soundfonts/README.txt"

mv "$GAMES/third-party/ace/ace.js" \
   "$GAMES/third-party/ace/ext-language_tools.js" \
   "$GAMES/third-party/ace/mode-javascript.js" \
   "$GAMES/third-party/ace/theme-chrome.js" \
   "$GAMES/third-party/ace/worker-javascript.js" \
   "$STAGE/"
rm -rf "$GAMES/third-party/ace"
mkdir -p "$GAMES/third-party/ace"
mv "$STAGE/ace.js" "$STAGE/ext-language_tools.js" "$STAGE/mode-javascript.js" \
   "$STAGE/theme-chrome.js" "$STAGE/worker-javascript.js" \
   "$GAMES/third-party/ace/"

mv "$GAMES/third-party/SoundJS/soundjs.min.js" "$STAGE/"
rm -rf "$GAMES/third-party/SoundJS"
mkdir -p "$GAMES/third-party/SoundJS"
mv "$STAGE/soundjs.min.js" "$GAMES/third-party/SoundJS/"

mv "$GAMES/third-party/blockly/media" "$STAGE/"
rm -rf "$GAMES/third-party/blockly"
mkdir -p "$GAMES/third-party/blockly"
mv "$STAGE/media" "$GAMES/third-party/blockly/"

mv "$GAMES/third-party/JS-Interpreter/compressed.js" "$STAGE/"
rm -rf "$GAMES/third-party/JS-Interpreter"
mkdir -p "$GAMES/third-party/JS-Interpreter"
mv "$STAGE/compressed.js" "$GAMES/third-party/JS-Interpreter/"
rm -rf "$STAGE"

cp build/serve.py build/race_hub.py build/race_ws.py build/race_rules.py \
   build/class_store.py build/class_api.py build/updater.py "$PACK/server/"
cp build/start_class_mac.command "$PACK/Start Class (Mac).command"
cp build/start_class_windows.bat "$PACK/Start Class (Windows).bat"
PYDIR="$(bash build/fetch_windows_python.sh | tail -n 1)"
mkdir -p "$PACK/server/python"
cp -R "$PYDIR"/. "$PACK/server/python/"
chmod +x "$PACK/Start Class (Mac).command" build/start_class_mac.command
cp build/start_here.html "$PACK/START HERE - Thinka Games.html"
cp build/offline-readme.txt "$PACK/README.txt"

# Version stamp for "Check for updates" (install root and web root).
python3 build/updater.py write-version "$PACK/thinka-version.json" "$GAMES/thinka-version.json"

find "$PACK" -name 'test_*' -delete
find "$PACK" -type d -name '__pycache__' -prune -exec rm -rf {} + || true
find "$PACK" -name '.git' -prune -exec rm -rf {} + || true

(
  cd "$ROOT/offline"
  zip -r9 Thinka-Coding-Games-offline.zip "Thinka Coding Games"
)
python3 build/verify_offline.py "$ROOT/offline/Thinka-Coding-Games-offline.zip"
echo "Wrote offline/Thinka-Coding-Games-offline.zip"
