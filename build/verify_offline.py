#!/usr/bin/env python3
# Copyright 2026 Thinka
# SPDX-License-Identifier: Apache-2.0
"""Check a built offline ZIP before it goes to teachers. Standard library only.

Run by build/pack_offline.sh after zipping (so `make offline` fails on a bad
pack), or by hand: python3 build/verify_offline.py offline/Thinka-Coding-Games-offline.zip

Checks: Phaser 3 and three.js are inside (and match their third-party/*/VERSION.txt), the
Thinka art pack and the Phaser scene files are there, the updater and both
thinka-version.json stamps are there, and no packed page, stylesheet or
script loads anything from the internet (no CDN).
"""

import hashlib
import json
import os
import re
import sys
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
TOP = 'Thinka Coding Games/'
GAMES = TOP + 'game-files/'

REQUIRED = [
    GAMES + 'third-party/phaser/phaser.min.js',
    GAMES + 'third-party/phaser/LICENSE.md',
    GAMES + 'common/thinka-phaser.js',
    GAMES + 'lessons/computer-phaser.js',
    GAMES + 'lessons/computer.js',
    GAMES + 'arcade/src/pop-phaser.js',
    GAMES + 'arcade/src/bugsquash-phaser.js',
    GAMES + 'keys-phaser.js',
    GAMES + 'reboot-phaser.js',
    GAMES + 'race-phaser.js',
    GAMES + 'lessons/w2-phaser.js',
    GAMES + 'lessons/w34-phaser.js',
    GAMES + 'lessons/w56-phaser.js',
    GAMES + 'lessons/w7-phaser.js',
    GAMES + 'lessons/w8-phaser.js',
    GAMES + 'puzzle-phaser.js',
    GAMES + 'drone-phaser.js',
    GAMES + 'artbot-phaser.js',
    GAMES + 'botarena-phaser.js',
    GAMES + 'movie2.html',
    GAMES + 'movie2-phaser.js',
    GAMES + 'botfactory.html',
    GAMES + 'botfactory-phaser.js',
    GAMES + 'index/art/botfactory.svg',
    GAMES + 'common/thinka_synth.js',
    GAMES + 'common/thinka-tutorial.js',
    GAMES + 'common/thinka-tutorial.css',
    GAMES + 'beatlab.html',
    GAMES + 'beatlab-phaser.js',
    GAMES + 'index/art/beatlab.svg',
    GAMES + 'robosoccer.html',
    GAMES + 'robosoccer-phaser.js',
    GAMES + 'index/art/robosoccer.svg',
    GAMES + 'laservault.html',
    GAMES + 'laservault-phaser.js',
    GAMES + 'index/art/laservault.svg',
    GAMES + 'pixelpet.html',
    GAMES + 'pixelpet-phaser.js',
    GAMES + 'index/art/pixelpet.svg',
    GAMES + 'farmbot.html',
    GAMES + 'farmbot-phaser.js',
    GAMES + 'index/art/farmbot.svg',
    GAMES + 'rhythmrunner.html',
    GAMES + 'rhythmrunner-phaser.js',
    GAMES + 'index/art/rhythmrunner.svg',
    GAMES + 'trafficboss.html',
    GAMES + 'trafficboss-phaser.js',
    GAMES + 'index/art/trafficboss.svg',
    GAMES + 'codebreaker.html',
    GAMES + 'codebreaker-phaser.js',
    GAMES + 'index/art/codebreaker.svg',
    GAMES + 'arcade.html',
    GAMES + 'live.html',
    GAMES + 'thinka-art/bot/thinka-bot.png',
    GAMES + 'thinka-art/g1w1/g1w1-desk-bg.webp',
    GAMES + 'thinka-art/pop/pop-stage-bg.webp',
    GAMES + 'thinka-art/pop/orb-ember.png',
    GAMES + 'thinka-art/pop/orb-teal.png',
    GAMES + 'thinka-art/pop/orb-gold.png',
    GAMES + 'thinka-art/pop/star-burst.png',
    GAMES + 'thinka-version.json',
    TOP + 'thinka-version.json',
    TOP + 'server/serve.py',
    TOP + 'server/updater.py',
    TOP + 'server/class_store.py',
    GAMES + 'common/walkthrough.js',
    GAMES + 'lessons/teach-guide.js',
    GAMES + 'lessons/takeaway.js',
    GAMES + 'lessons/takeaway.css',
    GAMES + 'lessons/identity.js',
    GAMES + 'lessons/identity.css',
    GAMES + 'lessons/care-anim.js',
    # Thinka Bot's 3D Maze (Cycle 9) and its bundled three.js.
    GAMES + 'third-party/three/three.min.js',
    GAMES + 'third-party/three/LICENSE',
    GAMES + 'maze3d.html',
    GAMES + 'maze3d/levels.js',
    GAMES + 'maze3d/world.js',
    # The 3D Thinka Bot (Cycle 14): generated model + rig, plain scripts.
    GAMES + 'maze3d/bot-model.js',
    GAMES + 'maze3d/bot.js',
    GAMES + 'maze3d/flat.js',
    GAMES + 'maze3d/platform.js',
    GAMES + 'maze3d/foes.js',
    GAMES + 'maze3d/game.js',
    GAMES + 'maze3d/maze3d.css',
    GAMES + 'games/art/maze3d.svg',
    # Thinka Quest's own home (Cycle 15): world map, packed level data, section gate.
    GAMES + 'quest.html',
    GAMES + 'maze3d/quest-data.js',
    GAMES + 'maze3d/quest-map.js',
    GAMES + 'maze3d/quest-map.css',
    GAMES + 'common/quest_gate.js',
    # Cycle 17: the 2D maze is retired; maze.html only redirects to Quest,
    # old progress moves over, and the Maze Maker lives in Thinka Quest.
    GAMES + 'maze.html',
    GAMES + 'common/quest_legacy.js',
    GAMES + 'common/quest_progress.json',
    GAMES + 'quest-maker.html',
    GAMES + 'maze3d/check-core.js',
    GAMES + 'maze3d/maker.js',
    GAMES + 'maze3d/maker-page.js',
    GAMES + 'maze3d/quest-maker.css',
] + [GAMES + 'thinka-art/g1w1/part-%s.png' % p for p in
     ('laptop', 'camera', 'keyboard', 'mouse', 'speaker', 'power', 'mic', 'trackpad')] + [
    # Week 1 Bright Toybox pictures (lessons/basics.js, the Fix-it Shop).
    GAMES + 'lessons/art/w1/%s.webp' % name for name in (
        'care-clean-hands', 'care-no-food', 'care-two-hands', 'care-gentle-keys',
        'part-screen', 'part-keyboard', 'part-trackpad-mouse', 'part-power-charger',
        'part-speakers-headphones', 'part-ports',
        'flow-input', 'flow-brain-cpu', 'flow-memory-ram', 'flow-storage', 'flow-output')]

# Loading from the network: script/link/img src or href, CSS url()/@import,
# fetch/XHR to a full URL. Namespace strings (xmlns="http://www.w3.org/...")
# and plain links in text are not requests.
NETWORK = [
    re.compile(r'''<(?:script|img|link|iframe|source|audio|video)\b[^>]*\b(?:src|href)\s*=\s*["']\s*(?:https?:)?//''', re.I),
    re.compile(r'''url\(\s*["']?\s*(?:https?:)?//''', re.I),
    re.compile(r'''@import\s+(?:url\()?\s*["']\s*(?:https?:)?//''', re.I),
    re.compile(r'''\bfetch\(\s*["']https?://''', re.I),
    re.compile(r'''\.open\(\s*["'][A-Z]+["']\s*,\s*["']https?://''', re.I),
    re.compile(r'''\.src\s*=\s*["']https?://''', re.I),
]


def vendored_sha(name):
  with open(os.path.join(ROOT, 'third-party', name, 'VERSION.txt'), encoding='utf-8') as handle:
    m = re.search(r'SHA-256:\s+([0-9a-f]{64})', handle.read())
  return m.group(1) if m else None


def phaser_sha():
  return vendored_sha('phaser')


def main(argv):
  path = argv[1] if len(argv) > 1 else os.path.join(ROOT, 'offline', 'Thinka-Coding-Games-offline.zip')
  problems = []
  with zipfile.ZipFile(path) as zf:
    names = set(zf.namelist())
    for req in REQUIRED:
      if req not in names:
        problems.append('missing ' + req)
    if GAMES + 'third-party/phaser/phaser.min.js' in names:
      got = hashlib.sha256(zf.read(GAMES + 'third-party/phaser/phaser.min.js')).hexdigest()
      if got != phaser_sha():
        problems.append('phaser.min.js does not match third-party/phaser/VERSION.txt')
    if GAMES + 'third-party/three/three.min.js' in names:
      got = hashlib.sha256(zf.read(GAMES + 'third-party/three/three.min.js')).hexdigest()
      if got != vendored_sha('three'):
        problems.append('three.min.js does not match third-party/three/VERSION.txt')
    for stamp in (TOP + 'thinka-version.json', GAMES + 'thinka-version.json'):
      if stamp in names:
        try:
          data = json.loads(zf.read(stamp).decode('utf-8'))
        except ValueError:
          data = {}
        if not re.match(r'^[0-9a-f]{40}$', str(data.get('commit') or '')):
          problems.append(stamp + ' has no commit')
    for name in sorted(names):
      if not name.startswith(GAMES) or '/third-party/' in name:
        continue
      if not name.endswith(('.html', '.css', '.js')):
        continue
      text = zf.read(name).decode('utf-8', 'replace')
      for pattern in NETWORK:
        m = pattern.search(text)
        if m:
          problems.append('network load in %s: %s' % (name[len(TOP):], m.group(0)[:80]))
          break
  if problems:
    print('Offline pack check FAILED:')
    for line in problems:
      print('  - ' + line)
    return 1
  print('Offline pack check passed: Phaser 3, three.js, the Thinka art, the updater and '
        'version stamps are inside; nothing loads from the internet.')
  return 0


if __name__ == '__main__':
  sys.exit(main(sys.argv))
