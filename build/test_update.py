#!/usr/bin/env python3
# Copyright 2026 Thinka
# SPDX-License-Identifier: Apache-2.0
"""One-click updates (build/updater.py). Standard library only.

A fake GitHub (local HTTP server) answers the commits, compare and codeload
URLs. Checks: status online / offline / cached, the HTTP routes in serve.py,
the loopback + header + Origin + teacher-code guard, the teacher-code sync,
zip-slip and other unsafe zips, a full install on an offline-pack layout and
on a git dev checkout, the data folder byte-for-byte unchanged, rollback on a
forced failure, "needs the offline package", unsaved changes, one update at a
time, and keeping the last two backups.

Run: python3 build/test_update.py
     python3 build/test_update.py --fixture DIR   (for test_phaser.js: makes a
         fake offline-pack install plus a newer pack zip, prints JSON)
"""

import hashlib
import io
import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
import zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)

import updater  # noqa: E402

OLD = 'a' * 40
NEW = 'b' * 40
FAILURES = []


def check(name, cond):
  if cond:
    print('ok  ' + name)
  else:
    FAILURES.append(name)
    print('FAIL ' + name)


# ---------------------------------------------------------------------------
# Fixtures.


def tree_hash(path):
  """sha256 of every file (relative name + bytes) under path."""
  h = hashlib.sha256()
  for dirpath, dirnames, filenames in os.walk(path):
    dirnames.sort()
    for name in sorted(filenames):
      full = os.path.join(dirpath, name)
      h.update(os.path.relpath(full, path).encode('utf-8'))
      with open(full, 'rb') as handle:
        h.update(handle.read())
  return h.hexdigest()


def write(path, text):
  os.makedirs(os.path.dirname(path), exist_ok=True)
  with open(path, 'w', encoding='utf-8') as handle:
    handle.write(text)


def seed_data(data):
  write(os.path.join(data, 'thinka-class.json'), json.dumps({
      'version': 2, 'classes': {'c1': {'id': 'c1', 'name': 'Tuesday'}},
      'students': {'s1': {'id': 's1', 'firstName': 'Amahle', 'progress': {'maze1': '<xml/>'}}},
      'tokens': {}, 'patterns': {}, 'carts': {'k1': {'title': 'My launched game'}}}))
  write(os.path.join(data, 'teacher-settings.json'), json.dumps({'note': 'teacher settings'}))
  write(os.path.join(data, 'launched', 'cart-1.json'), '{"code": "move()"}')


def make_pack_install(base, web_src=None, commit=OLD):
  """Thinka Coding Games/ as the offline ZIP lays it out."""
  root = os.path.join(base, 'Thinka Coding Games')
  games = os.path.join(root, 'game-files')
  if web_src:
    shutil.copytree(web_src, games, ignore=shutil.ignore_patterns(
        'third-party', 'generated', 'thinka-art', '*.py', '*.yaml'))
  else:
    write(os.path.join(games, 'index.html'), 'OLD hub')
    write(os.path.join(games, 'live.html'), 'OLD dashboard')
    write(os.path.join(games, 'old-only.js'), 'stale file the new version dropped')
  server = os.path.join(root, 'server')
  os.makedirs(server)
  for name in updater.SERVER_FILES:
    shutil.copy2(os.path.join(HERE, name), os.path.join(server, name))
  write(os.path.join(server, 'python', 'python.exe'), 'bundled windows python')
  write(os.path.join(root, 'README.txt'), 'old readme')
  write(os.path.join(root, 'Start Class (Mac).command'), '#!/bin/bash\necho old\n')
  updater.write_json_atomic(os.path.join(root, updater.VERSION_FILE),
                            {'commit': commit, 'label': 'Term 1 2027 · Week 7'})
  updater.write_json_atomic(os.path.join(games, updater.VERSION_FILE),
                            {'commit': commit, 'label': 'Term 1 2027 · Week 7'})
  data = os.path.join(root, 'data')
  seed_data(data)
  return root


def pack_zip_bytes(top='Thinka Coding Games', server_text='# new serve\n', extra=None):
  buf = io.BytesIO()
  with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as zf:
    zf.writestr(top + '/game-files/index.html', 'NEW hub')
    zf.writestr(top + '/game-files/live.html', 'NEW dashboard')
    zf.writestr(top + '/game-files/thinka-version.json', json.dumps({'label': 'Term 1 2027 · Week 9'}))
    zf.writestr(top + '/server/serve.py', server_text)
    zf.writestr(top + '/README.txt', 'new readme')
    # An update must never carry data onto the laptop.
    zf.writestr(top + '/data/thinka-class.json', '{"evil": true}')
    zf.writestr(top + '/game-files/data/thinka-class.json', '{"evil": true}')
    for name, body in (extra or {}).items():
      zf.writestr(name, body)
  return buf.getvalue()


def source_zip_bytes(sha, prebuilt=True, extra=None):
  top = 'blockly-games-' + sha
  buf = io.BytesIO()
  with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as zf:
    zf.writestr(top + '/serve.py', '# root wrapper\n')
    zf.writestr(top + '/Makefile', 'games:\n\techo built\n')
    zf.writestr(top + '/build/serve.py', '# new build serve\n')
    zf.writestr(top + '/build/updater.py', '# new updater\n')
    zf.writestr(top + '/appengine/index.html', 'NEW hub')
    zf.writestr(top + '/appengine/live.html', 'NEW dashboard')
    zf.writestr(top + '/thinka-version.json', json.dumps({'label': 'Term 1 2027 · Week 9'}))
    if prebuilt:
      zf.writestr(top + '/' + updater.PREBUILT_MARKER, '/* built */')
    for name, body in (extra or {}).items():
      zf.writestr(name, body)
  return buf.getvalue()


def evil_zip(kind):
  buf = io.BytesIO()
  top = 'blockly-games-' + NEW
  with zipfile.ZipFile(buf, 'w') as zf:
    for req in updater.SOURCE_REQUIRED:
      zf.writestr(top + '/' + req, 'x')
    if kind == 'slip':
      zf.writestr(top + '/../../escaped.txt', 'gotcha')
    elif kind == 'absolute':
      zf.writestr('/etc/thinka-evil', 'gotcha')
    elif kind == 'two-tops':
      zf.writestr('other-folder/readme.txt', 'x')
    elif kind == 'link':
      info = zipfile.ZipInfo(top + '/appengine/link')
      info.external_attr = (0o120777 << 16)
      zf.writestr(info, '/etc/passwd')
  return buf.getvalue()


# ---------------------------------------------------------------------------
# Fake GitHub.


class FakeGitHub(object):

  def __init__(self):
    self.latest = NEW
    self.compare = 'behind'
    self.zips = {}
    self.release = None        # {'tag': 'v9', 'sha': ..., 'zip': bytes}
    self.hits = {'commits': 0, 'compare': 0, 'zip': 0, 'release': 0, 'asset': 0}
    fake = self

    class Handler(BaseHTTPRequestHandler):
      def log_message(self, *args):
        pass

      def do_GET(self):
        path = self.path.split('?')[0]
        if path == '/repos/%s/releases/latest' % updater.REPO:
          fake.hits['release'] += 1
          rel = fake.release
          if not rel:
            self._send(404, 'application/json', b'{"message": "Not Found"}')
            return
          body = json.dumps({'tag_name': rel['tag'], 'assets': [
              {'name': 'notes.txt', 'browser_download_url': fake.base + '/assets/notes.txt'},
              {'name': updater.PACKAGE_ASSET, 'size': len(rel['zip']),
               'browser_download_url': fake.base + '/assets/' + updater.PACKAGE_ASSET}]}).encode('utf-8')
          self._send(200, 'application/json', body)
          return
        if path == '/assets/' + updater.PACKAGE_ASSET and fake.release:
          fake.hits['asset'] += 1
          self._send(200, 'application/zip', fake.release['zip'])
          return
        if fake.release and path == '/repos/%s/commits/%s' % (updater.REPO, fake.release['tag']):
          self._send(200, 'application/json', json.dumps({'sha': fake.release['sha']}).encode('utf-8'))
          return
        if path == '/repos/%s/commits/%s' % (updater.REPO, updater.BRANCH):
          fake.hits['commits'] += 1
          body = json.dumps({'sha': fake.latest, 'commit': {
              'committer': {'date': '2027-01-20T08:00:00Z'},
              'message': 'Ship Week 9\n\nDetails'}}).encode('utf-8')
          self._send(200, 'application/json', body)
          return
        if path.startswith('/repos/%s/compare/' % updater.REPO):
          fake.hits['compare'] += 1
          self._send(200, 'application/json', json.dumps({'status': fake.compare}).encode('utf-8'))
          return
        prefix = '/%s/zip/' % updater.REPO
        if path.startswith(prefix):
          fake.hits['zip'] += 1
          sha = path[len(prefix):]
          data = fake.zips.get(sha)
          if data is None:
            self._send(404, 'text/plain', b'missing')
            return
          self._send(200, 'application/zip', data)
          return
        self._send(404, 'text/plain', b'nope')

      def _send(self, status, kind, body):
        self.send_response(status)
        self.send_header('Content-Type', kind)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    self.server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
    self.port = self.server.server_address[1]
    self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
    self.thread.start()

  @property
  def base(self):
    return 'http://127.0.0.1:%d' % self.port

  def use(self):
    os.environ['THINKA_UPDATE_API'] = self.base
    os.environ['THINKA_UPDATE_CODELOAD'] = self.base

  def stop(self):
    self.server.shutdown()
    self.server.server_close()


def dead_port():
  sock = socket.socket()
  sock.bind(('127.0.0.1', 0))
  port = sock.getsockname()[1]
  sock.close()
  return port


def local_headers(code='thinka', port=None, **extra):
  h = {'Host': '127.0.0.1:%d' % (port or 8088), 'X-Thinka-Update': '1'}
  if code is not None:
    h['X-Thinka-Teacher-Code'] = code
  h.update(extra)
  return h


def make_updater(root):
  inst = updater.Install.detect(os.path.join(root, 'server') if os.path.isdir(
      os.path.join(root, 'server')) else os.path.join(root, 'build'))
  return updater.Updater(inst)


# ---------------------------------------------------------------------------
# Tests.


def test_status(fake, base):
  root = make_pack_install(os.path.join(base, 'status'))
  up = make_updater(root)
  check('pack layout detected', up.install.layout == 'pack')
  check('data dir is <install>/data', up.install.data_dir == os.path.join(root, 'data'))
  st = up.status('127.0.0.1')
  check('status online: latest commit', st['latest'] and st['latest']['commit'] == NEW)
  check('status online: current from thinka-version.json',
        st['current'] and st['current']['commit'] == OLD and st['current']['label'].endswith('Week 7'))
  check('status online: update available', st['updateAvailable'] is True and st['offline'] is False)
  check('status: first line of the commit message', st['latest']['message'] == 'Ship Week 9')
  check('status: a pack without Java needs the offline ZIP',
        st['installMode'] == 'package-needed' and st['canInstall'] is False and
        'offline ZIP' in st['reason'])
  before = fake.hits['commits']
  up.status('127.0.0.1')
  check('status: GitHub answer cached for 10 minutes', fake.hits['commits'] == before)
  remote = up.status('192.168.1.20')
  check('status from a student laptop: read-only, cannot install',
        remote['canInstall'] is False and 'teacher laptop' in remote['reason'])
  # Same commit -> newest.
  fake.latest = OLD
  up.cache = None
  st = up.status('127.0.0.1')
  check('status: same commit is the newest version', st['updateAvailable'] is False)
  # This copy ahead of GitHub -> no downgrade.
  fake.latest = 'c' * 40
  fake.compare = 'ahead'
  up.cache = None
  st = up.status('127.0.0.1')
  check('status: a copy ahead of GitHub is not offered a downgrade', st['updateAvailable'] is False)
  fake.latest = NEW
  fake.compare = 'behind'
  # Missing version file -> current null, any remote is an update.
  os.unlink(os.path.join(root, updater.VERSION_FILE))
  os.unlink(os.path.join(root, 'game-files', updater.VERSION_FILE))
  up.cache = None
  st = up.status('127.0.0.1')
  check('status: no version file -> current null and update offered',
        st['current'] is None and st['updateAvailable'] is True)


def test_offline(fake, base):
  root = make_pack_install(os.path.join(base, 'offline'))
  saved = os.environ['THINKA_UPDATE_API']
  os.environ['THINKA_UPDATE_API'] = 'http://127.0.0.1:%d' % dead_port()
  try:
    up = make_updater(root)
    t0 = time.time()
    st = up.status('127.0.0.1')
    took = time.time() - t0
    check('offline: answers, never errors', st['offline'] is True and st['latest'] is None)
    check('offline: no update offered', st['updateAvailable'] is False)
    check('offline: answers fast (under 5 s)', took < 5)
    check('offline: current version still shown', st['current']['commit'] == OLD)
    try:
      up.apply()
      check('offline: apply refuses', False)
    except updater.UpdateError as err:
      check('offline: apply refuses with the Wi-Fi message', 'internet' in str(err))
    # An unreachable DNS name also stays offline (bounded by the timeout).
    os.environ['THINKA_UPDATE_API'] = 'http://thinka-no-such-host.invalid'
    up2 = make_updater(root)
    st = up2.status('127.0.0.1')
    check('offline: DNS failure is offline too', st['offline'] is True)
  finally:
    os.environ['THINKA_UPDATE_API'] = saved


def test_guard(fake, base):
  root = make_pack_install(os.path.join(base, 'guard'))
  up = make_updater(root)
  code, err = up.authorize('192.168.1.20', local_headers())
  check('guard: a student laptop (non-loopback) is refused', code == 403)
  code, err = up.authorize('127.0.0.1', local_headers(**{'X-Thinka-Update': '0'}))
  check('guard: missing X-Thinka-Update is refused', code == 403)
  code, err = up.authorize('127.0.0.1', local_headers(Host='192.168.1.4:8088'))
  check('guard: a non-local Host (DNS rebinding) is refused', code == 403)
  code, err = up.authorize('127.0.0.1', local_headers(Origin='http://evil.example'), port=8088)
  check('guard: a cross-site Origin is refused', code == 403)
  code, err = up.authorize('127.0.0.1', local_headers(code='nope'))
  check('guard: a wrong teacher code is refused', code == 403 and 'code' in err)
  code, err = up.authorize('127.0.0.1', local_headers(Origin='http://127.0.0.1:8088'), port=8088)
  check('guard: loopback + header + default code passes', code == 200)
  code, err = up.authorize('::ffff:127.0.0.1', local_headers())
  check('guard: IPv4-mapped loopback passes', code == 200)
  # Through the router: a refused apply never starts anything.
  status, payload = updater.handle(up, 'POST', '/api/update/apply', '10.0.0.7',
                                   local_headers(), b'{}', port=8088)
  check('route: apply from a student laptop -> 403', status == 403 and up.progress['phase'] == 'idle')
  status, payload = updater.handle(up, 'POST', '/api/update/apply', '127.0.0.1',
                                   local_headers(code='wrong'), b'{}', port=8088)
  check('route: apply with a wrong code -> 403', status == 403)
  # Teacher code sync.
  data_before = os.path.getmtime(os.path.join(root, 'data', 'thinka-class.json'))
  status, payload = updater.handle(up, 'POST', '/api/update/teacher-code', '10.0.0.7',
                                   local_headers(code=None), b'{"code": "owl"}', port=8088)
  check('sync: a student laptop cannot change the server code', status == 403)
  status, payload = updater.handle(up, 'POST', '/api/update/teacher-code', '127.0.0.1',
                                   local_headers(code=None), b'{"code": "owl"}', port=8088)
  check('sync: the dashboard sets the server copy', status == 200 and payload['changed'])
  saved = json.load(open(os.path.join(root, 'data', 'teacher-settings.json')))
  check('sync: stored salted, never the plain code',
        'owl' not in json.dumps(saved) and saved['teacherCode']['salt'] and saved['note'] == 'teacher settings')
  check('sync: new code passes, old code fails',
        up.authorize('127.0.0.1', local_headers(code='owl'))[0] == 200 and
        up.authorize('127.0.0.1', local_headers(code='thinka'))[0] == 403)
  status, payload = updater.handle(up, 'POST', '/api/update/teacher-code', '127.0.0.1',
                                   local_headers(code=None), b'{"off": true}', port=8088)
  check('sync: code turned off on the dashboard -> no code needed on this laptop',
        up.authorize('127.0.0.1', local_headers(code=''))[0] == 200)
  check('sync: the roster file was not touched',
        os.path.getmtime(os.path.join(root, 'data', 'thinka-class.json')) == data_before)


def test_unsafe_zips(fake, base):
  root = make_pack_install(os.path.join(base, 'zips'))
  up = make_updater(root)
  for kind in ('slip', 'absolute', 'two-tops', 'link'):
    path = os.path.join(base, 'zips', kind + '.zip')
    with open(path, 'wb') as handle:
      handle.write(evil_zip(kind))
    try:
      up.verify(path)
      check('unsafe zip rejected: ' + kind, False)
    except updater.UpdateError:
      check('unsafe zip rejected: ' + kind, True)
  path = os.path.join(base, 'zips', 'junk.zip')
  write(path, 'not a zip at all')
  try:
    up.verify(path)
    check('a non-zip download is rejected', False)
  except updater.UpdateError:
    check('a non-zip download is rejected', True)
  # Through apply: nothing changes, nothing escapes.
  fake.zips[NEW] = evil_zip('slip')
  before = tree_hash(root)
  try:
    up.apply(NEW)
  except updater.UpdateError:
    pass
  check('zip-slip apply: install unchanged', tree_hash(root) == before)
  check('zip-slip apply: nothing written outside', not os.path.exists(os.path.join(base, 'escaped.txt')))
  check('zip-slip apply: progress says unchanged', up.progress['phase'] == 'error' and
        'unchanged' in up.progress['message'])


def test_pack_apply(fake, base):
  root = make_pack_install(os.path.join(base, 'pack'))
  up = make_updater(root)
  data = os.path.join(root, 'data')
  data_hash = tree_hash(data)
  python_hash = tree_hash(os.path.join(root, 'server', 'python'))
  fake.latest = NEW
  fake.zips[NEW] = pack_zip_bytes()
  result = up.apply(NEW)
  check('pack apply: ok', result['ok'] is True and result['to'] == NEW and result['from'] == OLD)
  check('pack apply: new game files', open(os.path.join(root, 'game-files', 'index.html')).read() == 'NEW hub')
  check('pack apply: files the new version dropped are gone',
        not os.path.exists(os.path.join(root, 'game-files', 'old-only.js')))
  check('pack apply: data folder byte-for-byte unchanged', tree_hash(data) == data_hash)
  check('pack apply: data inside the zip never installed',
        not os.path.exists(os.path.join(root, 'game-files', 'data')))
  check('pack apply: bundled Windows Python untouched',
        tree_hash(os.path.join(root, 'server', 'python')) == python_hash)
  check('pack apply: server file changed -> restart needed',
        result['restartRequired'] is True and 'Start Class' in result['message'])
  ver = json.load(open(os.path.join(root, updater.VERSION_FILE)))
  web_ver = json.load(open(os.path.join(root, 'game-files', updater.VERSION_FILE)))
  check('pack apply: thinka-version.json written (install root and web root)',
        ver['commit'] == NEW and web_ver['commit'] == NEW and ver['label'].endswith('Week 9'))
  backups = os.listdir(os.path.join(root, '.update-backup'))
  check('pack apply: a backup of the old version is kept', len(backups) == 1 and
        open(os.path.join(root, '.update-backup', backups[0], 'game-files', 'index.html')).read() == 'OLD hub')
  check('pack apply: no staging left behind', not os.path.exists(os.path.join(root, '.update-staging')))
  check('pack apply: progress done', up.progress['phase'] == 'done' and up.progress['percent'] == 100)
  st = up.status('127.0.0.1')
  check('pack apply: status now says newest', st['updateAvailable'] is False and st['current']['commit'] == NEW)
  # Two more updates: only the last two backups stay.
  for sha in ('d' * 40, 'e' * 40):
    fake.latest = sha
    fake.zips[sha] = pack_zip_bytes(server_text='# new serve\n')
    time.sleep(1.1)
    up.apply(sha)
  check('backups: only the last two are kept', len(os.listdir(os.path.join(root, '.update-backup'))) == 2)
  check('backups: data still unchanged after three updates', tree_hash(data) == data_hash)
  fake.latest = NEW


def test_rollback(fake, base):
  for fault in ('swap-0', 'swap-2', 'version', 'stage'):
    root = make_pack_install(os.path.join(base, 'rollback-' + fault))
    up = make_updater(root)
    before = tree_hash(root)
    data_hash = tree_hash(os.path.join(root, 'data'))
    fake.latest = NEW
    fake.zips[NEW] = pack_zip_bytes()
    up.fault = fault
    try:
      up.apply(NEW)
      check('rollback (%s): apply fails' % fault, False)
    except updater.UpdateError:
      check('rollback (%s): apply fails' % fault, True)
    check('rollback (%s): install restored exactly' % fault, tree_hash(root) == before)
    check('rollback (%s): data unchanged' % fault, tree_hash(os.path.join(root, 'data')) == data_hash)
    check('rollback (%s): teacher told games are unchanged' % fault,
          up.progress['phase'] == 'error' and 'unchanged' in up.progress['message'])


def test_release_package(fake, base):
  """A GitHub release with the offline ZIP: class laptops install it in one click."""
  root = make_pack_install(os.path.join(base, 'release'))
  up = make_updater(root)
  data_hash = tree_hash(os.path.join(root, 'data'))
  fake.latest = NEW
  fake.release = {'tag': 'term1-week9', 'sha': NEW, 'zip': pack_zip_bytes()}
  try:
    st = up.status('127.0.0.1')
    check('release: offline ZIP for the newest commit -> installMode package',
          st['installMode'] == 'package' and st['canInstall'] is True and st['reason'] == '')
    fake.zips.pop(NEW, None)
    result = up.apply(NEW)
    check('release: installs from the release asset (not the source zip)',
          result['ok'] and fake.hits['asset'] == 1 and
          open(os.path.join(root, 'game-files', 'index.html')).read() == 'NEW hub')
    check('release: data unchanged', tree_hash(os.path.join(root, 'data')) == data_hash)
    # A release built from an older commit is not offered for the newest one.
    fake.latest = 'f' * 40
    fake.release = {'tag': 'term1-week9', 'sha': NEW, 'zip': pack_zip_bytes()}
    up.cache = None
    st = up.status('127.0.0.1')
    check('release: an older release does not match the newest commit',
          st['installMode'] == 'package-needed' and st['canInstall'] is False)
  finally:
    fake.release = None
    fake.latest = NEW


def test_needs_package(fake, base):
  root = make_pack_install(os.path.join(base, 'needs'))
  up = make_updater(root)
  before = tree_hash(root)
  fake.zips[NEW] = source_zip_bytes(NEW, prebuilt=False)
  try:
    up.apply(NEW)
    check('source zip without bundles on a pack: refused', False)
  except updater.UpdateError as err:
    check('source zip without bundles on a pack: refused', 'offline ZIP' in str(err))
  check('needs package: nothing changed', tree_hash(root) == before)


def git_init(root):
  env = dict(os.environ, GIT_AUTHOR_NAME='t', GIT_AUTHOR_EMAIL='t@example.invalid',
             GIT_COMMITTER_NAME='t', GIT_COMMITTER_EMAIL='t@example.invalid')
  for args in (['init', '-q'], ['add', '-A'], ['commit', '-q', '-m', 'old']):
    subprocess.run(['git', '-C', root] + args, check=True, env=env, capture_output=True)


def make_dev_install(base):
  root = os.path.join(base, 'checkout')
  write(os.path.join(root, 'appengine', 'index.html'), 'OLD hub')
  write(os.path.join(root, 'appengine', 'live.html'), 'OLD dashboard')
  for name in updater.SERVER_FILES:
    write(os.path.join(root, 'build', name), '# old ' + name)
  write(os.path.join(root, 'serve.py'), '# old wrapper')
  write(os.path.join(root, 'Makefile'), 'old:\n')
  write(os.path.join(root, '.gitignore'), '/data\n/build/third-party-downloads\n/.update-backup\n')
  write(os.path.join(root, 'build', 'third-party-downloads', 'closure-compiler.jar'), 'jar')
  updater.write_json_atomic(os.path.join(root, updater.VERSION_FILE), {'label': 'Term 1 2027 · Week 7'})
  seed_data(os.path.join(root, 'data'))
  git_init(root)
  return root


def test_dev_apply(fake, base):
  root = make_dev_install(os.path.join(base, 'dev'))
  up = make_updater(root)
  check('dev layout detected', up.install.layout == 'dev')
  cur = up.current()
  check('dev: current commit from git HEAD', cur and len(cur['commit']) == 40 and cur['label'].endswith('Week 7'))
  data_hash = tree_hash(os.path.join(root, 'data'))
  # Unsaved changes: refused, nothing touched.
  write(os.path.join(root, 'appengine', 'index.html'), 'Malcolm is editing this')
  st = up.status('127.0.0.1')
  check('dev: unsaved changes block the install', st['canInstall'] is False and 'unsaved' in st['reason'])
  fake.zips[NEW] = source_zip_bytes(NEW, prebuilt=True)
  try:
    up.apply(NEW)
    check('dev: apply refuses unsaved changes', False)
  except updater.UpdateError as err:
    check('dev: apply refuses unsaved changes', 'unsaved' in str(err))
  check('dev: the edit is still there', open(os.path.join(root, 'appengine', 'index.html')).read() ==
        'Malcolm is editing this')
  subprocess.run(['git', '-C', root, 'checkout', '-q', '--', '.'], check=True)
  subprocess.run(['git', '-C', root, 'status', '--porcelain'], check=True, capture_output=True)
  git_hash = tree_hash(os.path.join(root, '.git'))
  result = up.apply(NEW)
  check('dev apply: ok', result['ok'] and result['installMode'] == 'prebuilt')
  check('dev apply: new app files', open(os.path.join(root, 'appengine', 'index.html')).read() == 'NEW hub')
  check('dev apply: data unchanged', tree_hash(os.path.join(root, 'data')) == data_hash)
  check('dev apply: .git untouched', tree_hash(os.path.join(root, '.git')) == git_hash)
  check('dev apply: git-ignored downloads kept (Closure compiler)',
        os.path.isfile(os.path.join(root, 'build', 'third-party-downloads', 'closure-compiler.jar')))
  check('dev apply: build/ server files changed -> restart', result['restartRequired'] is True)
  check('dev apply: version stamped in root and web root',
        json.load(open(os.path.join(root, updater.VERSION_FILE)))['commit'] == NEW and
        json.load(open(os.path.join(root, 'appengine', updater.VERSION_FILE)))['commit'] == NEW)


def test_http(fake, base):
  """The real serve.py handler on loopback: status, progress, apply, guard."""
  root = make_pack_install(os.path.join(base, 'http'))
  import serve as serve_mod  # noqa: E402
  up = make_updater(root)
  updater.set_updater(up)
  fake.latest = NEW
  fake.zips[NEW] = pack_zip_bytes(server_text=open(os.path.join(root, 'server', 'serve.py')).read())
  handler = __import__('functools').partial(serve_mod.NoCacheHandler,
                                            directory=os.path.join(root, 'game-files'))
  server = ThreadingHTTPServer(('127.0.0.1', 0), handler)
  port = server.server_address[1]
  threading.Thread(target=server.serve_forever, daemon=True).start()

  def call(method, path, body=None, headers=None):
    req = urllib.request.Request('http://127.0.0.1:%d%s' % (port, path), method=method,
                                 data=None if body is None else json.dumps(body).encode('utf-8'),
                                 headers=headers or {})
    try:
      with urllib.request.urlopen(req, timeout=10) as resp:
        return resp.status, json.loads(resp.read().decode('utf-8'))
    except urllib.error.HTTPError as err:
      return err.code, json.loads(err.read().decode('utf-8'))

  try:
    status, st = call('GET', '/api/update/status')
    check('http: GET /api/update/status -> 200 JSON', status == 200 and st['updateAvailable'] is True)
    status, _ = call('POST', '/api/update/apply', {'commit': NEW}, {'X-Thinka-Teacher-Code': 'thinka'})
    check('http: apply without X-Thinka-Update -> 403', status == 403)
    status, _ = call('POST', '/api/update/apply', {'commit': NEW},
                     {'X-Thinka-Update': '1', 'X-Thinka-Teacher-Code': 'nope'})
    check('http: apply with a wrong code -> 403', status == 403)
    status, _ = call('POST', '/api/update/apply', {'commit': NEW},
                     {'X-Thinka-Update': '1', 'X-Thinka-Teacher-Code': 'thinka',
                      'Origin': 'http://evil.example'})
    check('http: apply from another site -> 403', status == 403)
    data_hash = tree_hash(os.path.join(root, 'data'))
    status, started = call('POST', '/api/update/apply', {'commit': NEW},
                           {'X-Thinka-Update': '1', 'X-Thinka-Teacher-Code': 'thinka',
                            'Origin': 'http://127.0.0.1:%d' % port})
    check('http: apply from the teacher laptop -> 202 started', status == 202 and started['started'])
    status2, again = call('POST', '/api/update/apply', {'commit': NEW},
                          {'X-Thinka-Update': '1', 'X-Thinka-Teacher-Code': 'thinka'})
    deadline = time.time() + 20
    prog = {}
    while time.time() < deadline:
      _, prog = call('GET', '/api/update/progress')
      if prog['phase'] in ('done', 'error'):
        break
      time.sleep(0.1)
    check('http: progress reaches done', prog.get('phase') == 'done' and prog['result']['ok'])
    check('http: same server files -> just reload the page',
          prog['result']['restartRequired'] is False and 'Reload' in prog['result']['message'])
    check('http: one update at a time (second start refused or already done)',
          status2 in (409, 202))
    check('http: data unchanged after an HTTP install', tree_hash(os.path.join(root, 'data')) == data_hash)
  finally:
    server.shutdown()
    server.server_close()
    updater.set_updater(None)


def test_one_at_a_time(fake, base):
  root = make_pack_install(os.path.join(base, 'lock'))
  up = make_updater(root)
  up.lock.acquire()
  try:
    try:
      up.start(NEW)
      check('lock: a second update is refused', False)
    except updater.UpdateError as err:
      check('lock: a second update is refused', 'already' in str(err))
  finally:
    up.lock.release()


def test_static():
  serve_src = open(os.path.join(HERE, 'serve.py'), encoding='utf-8').read()
  check('serve.py routes /api/update/*', '/api/update/' in serve_src and 'updater.handle' in serve_src)
  pack = open(os.path.join(HERE, 'pack_offline.sh'), encoding='utf-8').read()
  check('offline pack ships updater.py and writes thinka-version.json',
        'build/updater.py' in pack and 'write-version' in pack)
  ver = json.load(open(os.path.join(ROOT, updater.VERSION_FILE), encoding='utf-8'))
  check('repo thinka-version.json has a label and the repo', ver.get('label') and ver.get('repo') == updater.REPO)
  src = open(os.path.join(HERE, 'updater.py'), encoding='utf-8').read()
  check('updater uses the standard library only',
        'import requests' not in src and 'import git' not in src.replace('import gitignore', ''))


def make_fixture(base):
  """For test_phaser.js: a pack install that serves the real dashboard."""
  os.makedirs(base, exist_ok=True)
  root = make_pack_install(base, web_src=os.path.join(ROOT, 'appengine'))
  zpath = os.path.join(base, 'update.zip')
  with open(zpath, 'wb') as handle:
    handle.write(pack_zip_bytes())
  print(json.dumps({'root': root, 'data': os.path.join(root, 'data'), 'zip': zpath,
                    'old': OLD, 'new': NEW, 'repo': updater.REPO}))


def main():
  if len(sys.argv) >= 3 and sys.argv[1] == '--fixture':
    make_fixture(sys.argv[2])
    return 0
  base = tempfile.mkdtemp(prefix='thinka-update-test-')
  saved_data = os.environ.pop('THINKA_DATA_DIR', None)
  fake = FakeGitHub()
  fake.use()
  try:
    test_static()
    test_status(fake, base)
    test_offline(fake, base)
    test_guard(fake, base)
    test_unsafe_zips(fake, base)
    test_pack_apply(fake, base)
    test_rollback(fake, base)
    test_needs_package(fake, base)
    test_release_package(fake, base)
    test_dev_apply(fake, base)
    test_one_at_a_time(fake, base)
    test_http(fake, base)
  finally:
    fake.stop()
    shutil.rmtree(base, ignore_errors=True)
    if saved_data is not None:
      os.environ['THINKA_DATA_DIR'] = saved_data
  if FAILURES:
    print('\n%d update checks failed' % len(FAILURES))
    return 1
  print('\nupdate tests passed')
  return 0


if __name__ == '__main__':
  sys.exit(main())
