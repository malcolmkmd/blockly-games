#!/bin/bash
# Download the official Windows embeddable Python for the offline pack.
# Cached under build/third-party-downloads so later packs stay offline.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$(pwd)"
VERSION="3.12.10"
NAME="python-${VERSION}-embed-amd64.zip"
URL="https://www.python.org/ftp/python/${VERSION}/${NAME}"
CACHE="$ROOT/build/third-party-downloads/windows-python"
ZIP="$ROOT/build/third-party-downloads/$NAME"

mkdir -p "$ROOT/build/third-party-downloads"
if [ ! -x "$CACHE/python.exe" ]; then
  if [ ! -f "$ZIP" ]; then
    echo "Downloading Windows embeddable Python ${VERSION}."
    curl -fL --retry 4 --retry-delay 4 -o "$ZIP" "$URL"
  fi
  rm -rf "$CACHE"
  mkdir -p "$CACHE"
  python3 - "$ZIP" "$CACHE" <<'PY'
import sys, zipfile
zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])
PY
fi

# Embeddable Python ignores the script folder unless its path file says so.
PTH="$(find "$CACHE" -maxdepth 1 -name 'python*._pth' | head -n 1)"
if [ -n "$PTH" ]; then
  python3 - "$PTH" <<'PY'
import sys
path = sys.argv[1]
text = open(path, encoding='utf-8').read().splitlines()
out = []
seen_dot = False
for line in text:
    if line.strip() == '.':
        seen_dot = True
    if line.strip() == '#import site':
        line = 'import site'
    out.append(line)
if not seen_dot:
    out.append('.')
open(path, 'w', encoding='utf-8').write('\n'.join(out) + '\n')
PY
fi

test -f "$CACHE/python.exe"
echo "$CACHE"
