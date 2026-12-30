#!/usr/bin/env python3
# Copyright 2026 Thinka
# SPDX-License-Identifier: Apache-2.0
"""One-click "Check for updates" for the class laptop. Standard library only.

The Teacher Dashboard (live.html) asks serve.py:

  GET  /api/update/status       Is a newer version on GitHub? Read-only, never
                                hangs (4 s timeout), offline-safe (HTTP 200
                                with "offline": true when there is no internet).
  POST /api/update/apply        Install it. Teacher laptop only (loopback),
                                server-checked teacher code, backup first,
                                automatic rollback on any failure.
  GET  /api/update/progress     Phase and percent while an update runs.
  POST /api/update/teacher-code Keep the server's copy of the teacher code in
                                step with the dashboard (loopback only).

What an update may replace: app code and assets only. It never touches the
data folder (class rosters, launched games, student progress, teacher
settings: THINKA_DATA_DIR or <install>/data), .git, offline/ or
node_modules/. Student browsers keep their own localStorage.

Version identity is the GitHub master commit (there are no releases or
tags). thinka-version.json at the install root and the web root records the
installed commit; build/pack_offline.sh writes it, and so does this updater
after every install. A dev checkout without the file uses git HEAD.

CLI:
  python3 build/updater.py write-version OUT.json [OUT2.json ...]
  python3 build/updater.py status
"""

import datetime
import hashlib
import hmac
import json
import os
import re
import secrets
import shutil
import stat
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
import zipfile

REPO = 'malcolmkmd/blockly-games'
BRANCH = 'master'
VERSION_FILE = 'thinka-version.json'
TEACHER_FILE = 'teacher-settings.json'
DEFAULT_CODE = 'thinka'
STATUS_TIMEOUT = 4
DOWNLOAD_TIMEOUT = 30
BUILD_TIMEOUT = 1200
MAX_ZIP_BYTES = 300 * 1024 * 1024
CACHE_SECONDS = 600
OFFLINE_CACHE_SECONDS = 30
KEEP_BACKUPS = 2
USER_AGENT = 'ThinkaUpdater'

LOOPBACK = ('127.0.0.1', '::1', '::ffff:127.0.0.1', 'localhost')
LOCAL_HOSTS = ('127.0.0.1', 'localhost', '[::1]', '::1')

# Never installed over, never deleted, wherever they appear in an update.
PROTECTED_NAMES = ('data', '.git', 'offline', 'node_modules', '.update-backup',
                   '.update-staging')
PROTECTED_FILES = ('thinka-class.json', 'thinka-class.v1.json', TEACHER_FILE)
PROTECTED_SUFFIXES = ('.sqlite', '.sqlite3', '.db')

SOURCE_REQUIRED = ('serve.py', 'build/serve.py', 'appengine/index.html',
                   'appengine/live.html', 'Makefile')
PACK_REQUIRED = ('game-files/index.html', 'game-files/live.html', 'server/serve.py')
# A compiled Blockly game bundle (the 2D maze's was used until Cycle 17 retired it).
PREBUILT_MARKER = 'appengine/bird/generated/compressed.js'
# A GitHub release may carry the ready-built offline ZIP (make offline). Class
# laptops without Java install that; GitHub's source zips have no bundles.
PACKAGE_ASSET = 'Thinka-Coding-Games-offline.zip'
SERVER_FILES = ('serve.py', 'class_api.py', 'class_store.py', 'race_hub.py',
                'race_ws.py', 'race_rules.py', 'updater.py')
PACK_TOP_FILES = ('Start Class (Mac).command', 'Start Class (Windows).bat',
                  'README.txt', 'START HERE - Thinka Games.html')

NEEDS_PACKAGE = ('This update needs the offline package. '
                 'Ask Thinka for the new offline ZIP.')


class UpdateError(Exception):
  """An update step failed. The message is safe to show a teacher."""


def api_base():
  return os.environ.get('THINKA_UPDATE_API', 'https://api.github.com').rstrip('/')


def codeload_base():
  return os.environ.get('THINKA_UPDATE_CODELOAD',
                        'https://codeload.github.com').rstrip('/')


def now_iso():
  return datetime.datetime.now(datetime.timezone.utc).replace(
      microsecond=0).isoformat().replace('+00:00', 'Z')


def is_loopback(addr):
  addr = (addr or '').strip().lower()
  return addr in LOOPBACK or addr.startswith('127.')


def host_is_local(host):
  host = (host or '').strip().lower()
  if not host:
    return False
  if host.startswith('['):
    name = host.split(']')[0] + ']'
  else:
    name = host.split(':')[0]
  return name in LOCAL_HOSTS


def origin_is_local(origin, port):
  if not origin:
    return True
  m = re.match(r'^http://(127\.0\.0\.1|localhost|\[::1\])(?::(\d+))?$', origin.strip().lower())
  if not m:
    return False
  return port is None or m.group(2) is None or int(m.group(2)) == int(port)


def short(sha):
  return (sha or '')[:7]


def read_json(path):
  try:
    with open(path, 'r', encoding='utf-8') as handle:
      data = json.load(handle)
    return data if isinstance(data, dict) else None
  except (OSError, ValueError):
    return None


def write_json_atomic(path, data):
  folder = os.path.dirname(path) or '.'
  os.makedirs(folder, exist_ok=True)
  fd, tmp = tempfile.mkstemp(prefix='.tmp-', dir=folder)
  try:
    with os.fdopen(fd, 'w', encoding='utf-8') as handle:
      json.dump(data, handle, indent=1, ensure_ascii=False)
      handle.write('\n')
    os.replace(tmp, path)
  except BaseException:
    try:
      os.unlink(tmp)
    except OSError:
      pass
    raise


def git(root, *args, timeout=5):
  try:
    # --no-optional-locks: a status check must not rewrite .git/index.
    out = subprocess.run(['git', '--no-optional-locks', '-C', root] + list(args), capture_output=True,
                         text=True, timeout=timeout, check=False)
  except (OSError, subprocess.SubprocessError):
    return None
  if out.returncode != 0:
    return None
  return out.stdout.strip()


def file_hash(path):
  h = hashlib.sha256()
  try:
    with open(path, 'rb') as handle:
      for chunk in iter(lambda: handle.read(65536), b''):
        h.update(chunk)
  except OSError:
    return None
  return h.hexdigest()


def remove_path(path):
  if os.path.islink(path) or os.path.isfile(path):
    os.unlink(path)
  elif os.path.isdir(path):
    shutil.rmtree(path)


# ---------------------------------------------------------------------------
# Install layout.


class Install(object):
  """Where things live on this laptop.

  dev   a git checkout: <root>/appengine, <root>/build/serve.py, <root>/data
  pack  the offline ZIP: <root>/game-files, <root>/server, <root>/data
  """

  def __init__(self, root, layout, web_root, server_dir, data_dir):
    self.root = os.path.abspath(root)
    self.layout = layout
    self.web_root = os.path.abspath(web_root) if web_root else None
    self.server_dir = os.path.abspath(server_dir)
    self.data_dir = os.path.abspath(data_dir)

  @classmethod
  def detect(cls, server_dir, web_root=None):
    server_dir = os.path.abspath(server_dir)
    root = os.path.dirname(server_dir)
    env = os.environ.get('THINKA_DATA_DIR')
    data_dir = env if env else os.path.join(root, 'data')
    if (os.path.isdir(os.path.join(root, 'appengine')) and
        os.path.isfile(os.path.join(root, 'build', 'serve.py'))):
      layout = 'dev'
      default_web = os.path.join(root, 'appengine')
    elif (os.path.isdir(os.path.join(root, 'game-files')) and
          os.path.isdir(os.path.join(root, 'server'))):
      layout = 'pack'
      default_web = os.path.join(root, 'game-files')
    else:
      layout = 'unknown'
      default_web = web_root
    return cls(root, layout, web_root or default_web, server_dir, data_dir)

  def inside_data(self, path):
    path = os.path.abspath(path)
    data = self.data_dir
    return path == data or path.startswith(data + os.sep)

  def holds_data(self, path):
    """True when the data folder is this path or inside it."""
    path = os.path.abspath(path)
    return self.data_dir == path or self.data_dir.startswith(path + os.sep)


# ---------------------------------------------------------------------------
# Teacher code (server copy). The browser keeps its own; the dashboard posts
# changes here so a teacher's new code also opens the updater.


class TeacherCode(object):

  def __init__(self, data_dir):
    self.path = os.path.join(data_dir, TEACHER_FILE)

  def _load(self):
    data = read_json(self.path) or {}
    return data.get('teacherCode')

  def is_off(self):
    return self._load() == 'off'

  def check(self, code):
    entry = self._load()
    if entry == 'off':
      return True
    code = code or ''
    if not isinstance(entry, dict) or not entry.get('salt') or not entry.get('sha256'):
      return hmac.compare_digest(code.encode('utf-8'), DEFAULT_CODE.encode('utf-8'))
    digest = hashlib.sha256((entry['salt'] + code).encode('utf-8')).hexdigest()
    return hmac.compare_digest(digest, entry['sha256'])

  def set(self, code=None, off=False):
    data = read_json(self.path) or {}
    if off:
      data['teacherCode'] = 'off'
    else:
      code = (code or '').strip()
      if not code or len(code) > 64:
        raise UpdateError('Type a teacher code.')
      if not data.get('teacherCode') and code == DEFAULT_CODE:
        return False
      if self.check(code) and not self.is_off() and isinstance(data.get('teacherCode'), dict):
        return False
      salt = secrets.token_hex(16)
      data['teacherCode'] = {
          'salt': salt,
          'sha256': hashlib.sha256((salt + code).encode('utf-8')).hexdigest(),
      }
    data['version'] = 1
    data['updatedAt'] = now_iso()
    write_json_atomic(self.path, data)
    return True


# ---------------------------------------------------------------------------
# The updater.


class Updater(object):

  def __init__(self, install, opener=None):
    self.install = install
    self.opener = opener or urllib.request.urlopen
    self.lock = threading.Lock()
    self.cache = None          # (time, latest dict, release package dict or None)
    self.offline_until = 0.0
    self.compare_cache = {}
    self.progress = {'phase': 'idle', 'percent': 0, 'message': '', 'result': None}
    self.fault = None          # tests: name of a step that should fail
    self.thread = None

  # ----- Version ---------------------------------------------------------

  def current(self):
    inst = self.install
    info = read_json(os.path.join(inst.root, VERSION_FILE))
    if not info and inst.web_root:
      info = read_json(os.path.join(inst.web_root, VERSION_FILE))
    info = dict(info or {})
    if not info.get('commit') and inst.layout == 'dev' and os.path.exists(
        os.path.join(inst.root, '.git')):
      sha = git(inst.root, 'rev-parse', 'HEAD', timeout=3)
      if sha and re.match(r'^[0-9a-f]{40}$', sha):
        info['commit'] = sha
        info['date'] = git(inst.root, 'log', '-1', '--format=%cI', timeout=3) or ''
        info['source'] = 'git'
    if not info.get('commit'):
      return None
    return {
        'commit': info.get('commit'),
        'short': short(info.get('commit')),
        'date': info.get('date') or '',
        'label': info.get('label') or '',
    }

  def _get_json(self, url, timeout):
    req = urllib.request.Request(url, headers={
        'User-Agent': USER_AGENT,
        'Accept': 'application/vnd.github+json',
    })
    with self.opener(req, timeout=timeout) as resp:
      raw = resp.read(2 * 1024 * 1024)
    return json.loads(raw.decode('utf-8'))

  def latest(self, force=False):
    """Latest master commit, or None when offline. Cached for 10 minutes."""
    now = time.time()
    # A forced check still reuses an answer under a minute old (GitHub allows
    # 60 unauthenticated requests an hour).
    fresh = 60 if force else CACHE_SECONDS
    if self.cache and now - self.cache[0] < fresh:
      return self.cache[1]
    if not force and now < self.offline_until:
      return None
    try:
      data = self._get_json('%s/repos/%s/commits/%s' % (api_base(), REPO, BRANCH),
                            STATUS_TIMEOUT)
      sha = data['sha']
      if not re.match(r'^[0-9a-f]{40}$', sha):
        raise ValueError('bad sha')
      commit = data.get('commit') or {}
      who = commit.get('committer') or commit.get('author') or {}
      message = (commit.get('message') or '').strip().split('\n')[0][:140]
      latest = {'commit': sha, 'short': short(sha), 'date': who.get('date') or '',
                'message': message}
    except Exception:  # noqa: BLE001  Offline, DNS, timeout, rate limit, bad JSON.
      self.offline_until = now + OFFLINE_CACHE_SECONDS
      return None
    self.cache = (now, latest, self._release_package())
    return latest

  def _release_package(self):
    """The offline ZIP on the latest GitHub release, with its commit, or None."""
    try:
      rel = self._get_json('%s/repos/%s/releases/latest' % (api_base(), REPO), STATUS_TIMEOUT)
      asset = None
      for item in rel.get('assets') or []:
        if item.get('name') == PACKAGE_ASSET and item.get('browser_download_url'):
          asset = item
          break
      if not asset:
        return None
      tag = rel.get('tag_name') or ''
      if not re.match(r'^[A-Za-z0-9._/-]{1,80}$', tag):
        return None
      sha = self._get_json('%s/repos/%s/commits/%s' % (api_base(), REPO, tag), STATUS_TIMEOUT)['sha']
      if not re.match(r'^[0-9a-f]{40}$', sha):
        return None
      return {'url': asset['browser_download_url'], 'commit': sha, 'tag': tag,
              'size': int(asset.get('size') or 0)}
    except Exception:  # noqa: BLE001  No releases (404), offline, odd JSON.
      return None

  def package_for(self, sha):
    """The release offline ZIP when it was built from this commit."""
    pkg = self.cache[2] if self.cache else None
    return pkg if pkg and pkg.get('commit') == sha else None

  def _newer(self, current, latest):
    """True when latest should replace current."""
    if not latest:
      return False
    if not current or not current.get('commit'):
      return True
    cur = current['commit']
    if latest['commit'] == cur or (len(cur) < 40 and latest['commit'].startswith(cur)):
      return False
    key = (cur, latest['commit'])
    if key in self.compare_cache:
      return self.compare_cache[key]
    # A git checkout may hold commits GitHub has never seen: ask git first.
    inst = self.install
    if inst.layout == 'dev' and os.path.exists(os.path.join(inst.root, '.git')):
      if git(inst.root, 'merge-base', '--is-ancestor', latest['commit'], cur, timeout=3) is not None:
        self.compare_cache[key] = False
        return False
    answer = True
    try:
      data = self._get_json('%s/repos/%s/compare/%s...%s' % (
          api_base(), REPO, latest['commit'], cur), STATUS_TIMEOUT)
      # "ahead": this copy already has everything on master.
      if data.get('status') in ('ahead', 'identical'):
        answer = False
    except Exception:  # noqa: BLE001  Unknown commit or offline: offer it.
      answer = True
    self.compare_cache[key] = answer
    return answer

  # ----- Status ----------------------------------------------------------

  def toolchain(self):
    inst = self.install
    if inst.layout != 'dev':
      return False
    jar = os.path.join(inst.root, 'build', 'third-party-downloads', 'closure-compiler.jar')
    return bool(shutil.which('make') and shutil.which('java') and os.path.isfile(jar))

  def dirty(self):
    inst = self.install
    if inst.layout != 'dev' or not os.path.exists(os.path.join(inst.root, '.git')):
      return False
    out = git(inst.root, 'status', '--porcelain', timeout=5)
    return bool(out)

  def writable(self):
    inst = self.install
    try:
      probe = tempfile.NamedTemporaryFile(prefix='.thinka-write-', dir=inst.root, delete=True)
      probe.close()
      return True
    except OSError:
      return False

  def install_mode(self, latest=None):
    """build (dev checkout with make + Java), package (release offline ZIP
    for this commit, offline-pack layout), or package-needed."""
    if self.toolchain():
      return 'build'
    if self.install.layout == 'pack' and latest and self.package_for(latest['commit']):
      return 'package'
    return 'package-needed'

  def blockers(self, client_ip):
    """First reason this laptop cannot install right now, or ''."""
    inst = self.install
    if not is_loopback(client_ip):
      return 'Install updates from the teacher laptop.'
    if inst.layout == 'unknown':
      return 'Thinka cannot find its game folders.'
    if not self.writable():
      return 'This folder is read-only. Copy Thinka Coding Games to the laptop first.'
    if self.dirty():
      return 'This copy has unsaved changes.'
    return ''

  def status(self, client_ip='127.0.0.1', force=False):
    try:
      current = self.current()
    except Exception:  # noqa: BLE001
      current = None
    latest = None
    try:
      latest = self.latest(force=force)
    except Exception:  # noqa: BLE001
      latest = None
    offline = latest is None
    available = False
    if not offline:
      try:
        available = self._newer(current, latest)
      except Exception:  # noqa: BLE001
        available = True
    reason = ''
    try:
      reason = self.blockers(client_ip)
      mode = self.install_mode(latest)
    except Exception:  # noqa: BLE001
      reason = reason or 'Thinka cannot check this folder.'
      mode = 'package-needed'
    if not reason and available and mode == 'package-needed':
      reason = NEEDS_PACKAGE
    return {
        'current': current,
        'latest': latest,
        'updateAvailable': bool(available),
        'offline': offline,
        'checkedAt': now_iso(),
        'canInstall': not reason,
        'reason': reason,
        'installMode': mode,
        'layout': self.install.layout,
        'busy': self.busy(),
    }

  def busy(self):
    return self.progress.get('phase') not in ('idle', 'done', 'error')

  # ----- Authorisation ---------------------------------------------------

  def authorize(self, client_ip, headers, port=None, need_code=True):
    """Return (status, error) — (200, '') when the request may proceed."""
    headers = headers or {}

    def h(name):
      for key in (name, name.lower()):
        try:
          value = headers.get(key)
        except AttributeError:
          value = None
        if value is not None:
          return value
      return None

    if not is_loopback(client_ip):
      return 403, 'Install updates from the teacher laptop.'
    if not host_is_local(h('Host')):
      return 403, 'Open the Teacher Dashboard on this laptop (127.0.0.1).'
    if (h('X-Thinka-Update') or '') != '1':
      return 403, 'Missing update header.'
    if not origin_is_local(h('Origin'), port):
      return 403, 'Updates can only start from this laptop.'
    if need_code and not TeacherCode(self.install.data_dir).check(h('X-Thinka-Teacher-Code') or ''):
      return 403, 'Not that code. Try again.'
    return 200, ''

  # ----- Apply -----------------------------------------------------------

  def set_progress(self, phase, percent, message='', result=None):
    self.progress = {'phase': phase, 'percent': int(max(0, min(100, percent))),
                     'message': message, 'result': result}

  def start(self, commit=None):
    """Run apply() on a worker thread. One update at a time."""
    if not self.lock.acquire(blocking=False):
      raise UpdateError('An update is already running.')
    self.set_progress('downloading', 0, 'Downloading the update…')

    def work():
      try:
        self.apply(commit, locked=True)
      except Exception:  # noqa: BLE001  apply() already recorded the error.
        pass
      finally:
        self.lock.release()

    self.thread = threading.Thread(target=work, name='thinka-update', daemon=True)
    self.thread.start()

  def apply(self, commit=None, locked=False):
    """Download, verify, stage, back up, swap, stamp. Rolls back on failure."""
    if not locked:
      if not self.lock.acquire(blocking=False):
        raise UpdateError('An update is already running.')
    tmp = None
    try:
      inst = self.install
      if inst.layout == 'unknown':
        raise UpdateError('Thinka cannot find its game folders.')
      if self.dirty():
        raise UpdateError('This copy has unsaved changes.')
      self.cache = None
      latest = self.latest(force=True)
      if latest is None:
        raise UpdateError('No internet right now. Connect to Wi-Fi and try again.')
      sha = (commit or latest['commit']).strip().lower()
      if not re.match(r'^[0-9a-f]{7,40}$', sha):
        raise UpdateError('That update name is not valid.')
      if len(sha) < 40:
        if not latest['commit'].startswith(sha):
          raise UpdateError('That update is no longer the newest. Check again.')
        sha = latest['commit']
      tmp = tempfile.mkdtemp(prefix='thinka-update-')
      if inst.inside_data(tmp) or os.path.abspath(tmp).startswith(inst.root + os.sep):
        raise UpdateError('The temporary folder is in the wrong place.')
      self.set_progress('downloading', 2, 'Downloading the update…')
      pkg = self.package_for(sha) if inst.layout == 'pack' else None
      if pkg:
        zpath = self.download(pkg['url'], tmp, pkg.get('size'))
      else:
        zpath = self.download('%s/%s/zip/%s' % (codeload_base(), REPO, sha), tmp)
      self.set_progress('checking', 45, 'Checking the update…')
      kind, top = self.verify(zpath)
      tree = self.extract(zpath, top, tmp)
      mode = 'prebuilt' if kind == 'pack' or os.path.isfile(
          os.path.join(tree, PREBUILT_MARKER)) else 'build'
      if mode == 'build':
        if not self.toolchain():
          raise UpdateError(NEEDS_PACKAGE)
        self.set_progress('building', 55, 'Building the games…')
        self.build(tree)
      self._fault('stage')
      self.set_progress('installing', 75, 'Installing…')
      label = ''
      for rel in (VERSION_FILE, os.path.join('game-files', VERSION_FILE)):
        label = label or (read_json(os.path.join(tree, rel)) or {}).get('label') or ''
      label = label or (self.current() or {}).get('label') or ''
      items = self.stage(tree, kind)
      result = self.swap(items, sha, latest, label)
      result['installMode'] = mode
      self.cache = None
      self.compare_cache = {}
      self.set_progress('done', 100, result['message'], result)
      return result
    except UpdateError as err:
      self.set_progress('error', 100, 'The update did not install. Your games are unchanged.',
                        {'ok': False, 'error': str(err)})
      raise
    except Exception as err:  # noqa: BLE001
      self.set_progress('error', 100, 'The update did not install. Your games are unchanged.',
                        {'ok': False, 'error': 'Unexpected problem: %s' % err.__class__.__name__})
      raise UpdateError('The update did not install. Your games are unchanged.') from err
    finally:
      if tmp:
        shutil.rmtree(tmp, ignore_errors=True)
      staging = os.path.join(self.install.root, '.update-staging')
      shutil.rmtree(staging, ignore_errors=True)
      if not locked:
        self.lock.release()

  def _fault(self, step):
    if self.fault == step:
      raise UpdateError('Test failure at %s.' % step)

  def download(self, url, tmp, size_hint=0):
    if not re.match(r'^https?://', url or ''):
      raise UpdateError('The download address is not valid.')
    path = os.path.join(tmp, 'update.zip')
    req = urllib.request.Request(url, headers={'User-Agent': USER_AGENT})
    try:
      with self.opener(req, timeout=DOWNLOAD_TIMEOUT) as resp, open(path, 'wb') as out:
        total = 0
        try:
          expect = int(resp.headers.get('Content-Length') or 0)
        except (TypeError, ValueError, AttributeError):
          expect = 0
        expect = expect or int(size_hint or 0)
        if expect > MAX_ZIP_BYTES:
          raise UpdateError('The update is too big.')
        while True:
          chunk = resp.read(256 * 1024)
          if not chunk:
            break
          total += len(chunk)
          if total > MAX_ZIP_BYTES:
            raise UpdateError('The update is too big.')
          out.write(chunk)
          if expect:
            self.set_progress('downloading', 2 + 40 * total / expect, 'Downloading the update…')
    except UpdateError:
      raise
    except Exception as err:  # noqa: BLE001
      raise UpdateError('The download stopped. Check the Wi-Fi and try again.') from err
    return path

  def verify(self, zpath):
    """Integrity checks. Returns (kind, top folder name)."""
    if not zipfile.is_zipfile(zpath):
      raise UpdateError('The download is not a valid update.')
    try:
      with zipfile.ZipFile(zpath) as zf:
        if zf.testzip() is not None:
          raise UpdateError('The download is damaged.')
        names = zf.namelist()
        tops = set()
        for info in zf.infolist():
          name = info.filename
          clean = name.replace('\\', '/')
          parts = [p for p in clean.split('/') if p]
          if (not parts or clean.startswith('/') or re.match(r'^[A-Za-z]:', clean) or
              '..' in parts or '\\' in name):
            raise UpdateError('The download has an unsafe file name.')
          mode = (info.external_attr >> 16) & 0o170000
          if mode == stat.S_IFLNK:
            raise UpdateError('The download has an unsafe link.')
          tops.add(parts[0])
    except zipfile.BadZipFile as err:
      raise UpdateError('The download is damaged.') from err
    if len(tops) != 1:
      raise UpdateError('The download does not look like Thinka.')
    top = tops.pop()
    have = set(n.rstrip('/') for n in names)
    if all((top + '/' + req) in have for req in SOURCE_REQUIRED):
      return 'source', top
    if all((top + '/' + req) in have for req in PACK_REQUIRED):
      return 'pack', top
    raise UpdateError('The download does not look like Thinka.')

  def extract(self, zpath, top, tmp):
    dest = os.path.join(tmp, 'tree')
    os.makedirs(dest)
    with zipfile.ZipFile(zpath) as zf:
      for info in zf.infolist():
        rel = info.filename.replace('\\', '/')
        rel = rel[len(top) + 1:] if rel.startswith(top + '/') else ''
        if not rel:
          continue
        target = os.path.abspath(os.path.join(dest, rel))
        if not target.startswith(dest + os.sep):
          raise UpdateError('The download has an unsafe file name.')
        if info.is_dir():
          os.makedirs(target, exist_ok=True)
          continue
        os.makedirs(os.path.dirname(target), exist_ok=True)
        with zf.open(info) as src, open(target, 'wb') as out:
          shutil.copyfileobj(src, out)
        perm = (info.external_attr >> 16) & 0o777
        if perm & 0o111:
          os.chmod(target, 0o755)
    return dest

  def build(self, tree):
    """Source zips have no generated bundles: build them with this laptop's tools."""
    inst = self.install
    old_tp = os.path.join(inst.root, 'appengine', 'third-party')
    new_tp = os.path.join(tree, 'appengine', 'third-party')
    if os.path.isdir(old_tp) and not os.path.isdir(new_tp):
      shutil.copytree(old_tp, new_tp, symlinks=False)
    old_dl = os.path.join(inst.root, 'build', 'third-party-downloads')
    new_dl = os.path.join(tree, 'build', 'third-party-downloads')
    if os.path.isdir(old_dl) and not os.path.isdir(new_dl):
      shutil.copytree(old_dl, new_dl, symlinks=False)
    targets = ['games']
    try:
      with open(os.path.join(tree, 'Makefile'), 'r', encoding='utf-8') as handle:
        if re.search(r'^phaser:', handle.read(), re.M):
          targets = ['phaser', 'games']
    except OSError:
      pass
    try:
      out = subprocess.run(['make'] + targets, cwd=tree, capture_output=True, text=True,
                           timeout=BUILD_TIMEOUT, check=False)
    except (OSError, subprocess.SubprocessError) as err:
      raise UpdateError('The games could not be built on this laptop.') from err
    if out.returncode != 0 or not os.path.isfile(os.path.join(tree, PREBUILT_MARKER)):
      raise UpdateError('The games could not be built on this laptop.')

  @staticmethod
  def _scrub(tree):
    """Remove anything data-like from a staged tree before it is installed."""
    for dirpath, dirnames, filenames in os.walk(tree, topdown=True):
      for name in list(dirnames):
        if name in PROTECTED_NAMES:
          shutil.rmtree(os.path.join(dirpath, name), ignore_errors=True)
          dirnames.remove(name)
      for name in filenames:
        if name in PROTECTED_FILES or name.lower().endswith(PROTECTED_SUFFIXES):
          os.unlink(os.path.join(dirpath, name))

  def stage(self, tree, kind):
    """Lay out the new app files in <install>/.update-staging.

    Returns [(name relative to the install root, staged path)].
    """
    inst = self.install
    staging = os.path.join(inst.root, '.update-staging')
    shutil.rmtree(staging, ignore_errors=True)
    os.makedirs(staging)
    items = []
    if inst.layout == 'dev':
      if kind != 'source':
        raise UpdateError('This copy needs a source update.')
      for name in sorted(os.listdir(tree)):
        if name in PROTECTED_NAMES or name.startswith('.'):
          continue
        src = os.path.join(tree, name)
        dst = os.path.join(staging, name)
        shutil.move(src, dst)
        items.append((name, dst))
      # Keep this laptop's git-ignored downloads (Closure, Windows Python).
      old_dl = os.path.join(inst.root, 'build', 'third-party-downloads')
      new_dl = os.path.join(staging, 'build', 'third-party-downloads')
      if os.path.isdir(old_dl) and os.path.isdir(os.path.join(staging, 'build')) and \
          not os.path.isdir(new_dl):
        shutil.copytree(old_dl, new_dl, symlinks=False)
    else:
      games = os.path.join(staging, 'game-files')
      if kind == 'pack':
        shutil.move(os.path.join(tree, 'game-files'), games)
        for name in SERVER_FILES:
          src = os.path.join(tree, 'server', name)
          if os.path.isfile(src):
            dst = os.path.join(staging, 'server', name)
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            shutil.copy2(src, dst)
            items.append((os.path.join('server', name), dst))
        for name in PACK_TOP_FILES:
          src = os.path.join(tree, name)
          if os.path.isfile(src):
            dst = os.path.join(staging, name)
            shutil.copy2(src, dst)
            items.append((name, dst))
      else:
        self._pack_from_source(tree, games)
        for name in SERVER_FILES:
          src = os.path.join(tree, 'build', name)
          if os.path.isfile(src):
            dst = os.path.join(staging, 'server', name)
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            shutil.copy2(src, dst)
            items.append((os.path.join('server', name), dst))
        for src_name, name in (('build/start_class_mac.command', 'Start Class (Mac).command'),
                               ('build/start_class_windows.bat', 'Start Class (Windows).bat'),
                               ('build/offline-readme.txt', 'README.txt'),
                               ('build/start_here.html', 'START HERE - Thinka Games.html')):
          src = os.path.join(tree, src_name)
          if os.path.isfile(src):
            dst = os.path.join(staging, name)
            shutil.copy2(src, dst)
            items.append((name, dst))
      items.insert(0, ('game-files', games))
    for name, path in items:
      if os.path.isdir(path):
        self._scrub(path)
      target = os.path.join(inst.root, name)
      if inst.holds_data(target) or inst.inside_data(target):
        raise UpdateError('The data folder is inside the game files. Update stopped.')
    return items

  @staticmethod
  def _pack_from_source(tree, games):
    """game-files/ from a built source tree (mirrors build/pack_offline.sh)."""
    app = os.path.join(tree, 'appengine')
    shutil.copytree(app, games, symlinks=False)
    for name in os.listdir(games):
      path = os.path.join(games, name)
      if os.path.isfile(path) and name.endswith(('.yaml', '.py', '.sh')):
        os.unlink(path)
    for name in ('admin.html', 'apple-touch-icon.png', 'favicon.ico', 'robots.txt'):
      path = os.path.join(games, name)
      if os.path.isfile(path):
        os.unlink(path)
    keep = {}
    for rel in ('src/thinka.config.js', 'arcade/src/pop-phaser.js'):
      path = os.path.join(games, rel)
      if os.path.isfile(path):
        with open(path, 'rb') as handle:
          keep[rel] = handle.read()
    for dirpath, dirnames, filenames in os.walk(games, topdown=True):
      for name in list(dirnames):
        if name == 'src':
          shutil.rmtree(os.path.join(dirpath, name))
          dirnames.remove(name)
      for name in filenames:
        if name in ('uncompressed.js', '.DS_Store') or name.startswith('test_'):
          os.unlink(os.path.join(dirpath, name))
    for rel, data in keep.items():
      path = os.path.join(games, rel)
      os.makedirs(os.path.dirname(path), exist_ok=True)
      with open(path, 'wb') as handle:
        handle.write(data)
    phaser = os.path.join(tree, 'third-party', 'phaser', 'phaser.min.js')
    dest = os.path.join(games, 'third-party', 'phaser', 'phaser.min.js')
    if os.path.isfile(phaser) and not os.path.isfile(dest):
      os.makedirs(os.path.dirname(dest), exist_ok=True)
      shutil.copy2(phaser, dest)

  def _server_hashes(self, base_for):
    out = {}
    for name in SERVER_FILES:
      out[name] = file_hash(base_for(name))
    return out

  def swap(self, items, sha, latest, label):
    """Back up and replace each item by rename. Any failure restores the backup."""
    inst = self.install
    old = self.current()
    old_sha = (old or {}).get('commit') or 'unknown'
    stamp = datetime.datetime.now().strftime('%Y%m%d-%H%M%S')
    backups = os.path.join(inst.root, '.update-backup')
    backup = os.path.join(backups, '%s-%s' % (stamp, short(old_sha)))
    n = 1
    while os.path.exists(backup):
      n += 1
      backup = os.path.join(backups, '%s-%s-%d' % (stamp, short(old_sha), n))
    os.makedirs(backup)
    server_rel = 'build' if inst.layout == 'dev' else 'server'
    before = self._server_hashes(lambda name: os.path.join(inst.root, server_rel, name))
    version_paths = [os.path.join(inst.root, VERSION_FILE)]
    if inst.layout == 'pack':
      version_paths.append(os.path.join(inst.root, 'game-files', VERSION_FILE))
    elif inst.web_root:
      version_paths.append(os.path.join(inst.web_root, VERSION_FILE))
    done = []  # (target, backup path or None)
    self.set_progress('backing-up', 80, 'Saving a backup…')
    try:
      # Version stamps are app files too: back them up so a rollback restores them.
      for path in version_paths:
        if os.path.isfile(path):
          rel = os.path.relpath(path, inst.root)
          dst = os.path.join(backup, '_version', rel)
          os.makedirs(os.path.dirname(dst), exist_ok=True)
          shutil.copy2(path, dst)
      for i, (name, staged) in enumerate(items):
        target = os.path.join(inst.root, name)
        if inst.inside_data(target) or inst.holds_data(target):
          raise UpdateError('The data folder is inside the game files. Update stopped.')
        saved = None
        if os.path.lexists(target):
          saved = os.path.join(backup, name)
          os.makedirs(os.path.dirname(saved), exist_ok=True)
          os.replace(target, saved)
        done.append((target, saved))
        self._fault('swap-%d' % i)
        os.makedirs(os.path.dirname(target), exist_ok=True)
        os.replace(staged, target)
        self.set_progress('installing', 82 + 14 * (i + 1) / max(1, len(items)), 'Installing…')
      self._fault('version')
      record = {'commit': sha, 'date': latest.get('date') or '', 'label': label,
                'updatedAt': now_iso(), 'from': old_sha}
      for path in version_paths:
        write_json_atomic(path, record)
    except BaseException as err:
      self._rollback(done, backup, version_paths)
      if isinstance(err, UpdateError):
        raise
      raise UpdateError('The update did not install. Your games are unchanged.') from err
    after = self._server_hashes(lambda name: os.path.join(inst.root, server_rel, name))
    restart = before != after
    self._prune_backups(backups)
    message = ('Update installed. Close the Start Class window and double-click Start Class '
               'again.' if restart else 'Update installed. Reload the page.')
    return {'ok': True, 'restartRequired': restart, 'from': old_sha, 'to': sha,
            'message': message, 'backup': os.path.relpath(backup, inst.root)}

  def _rollback(self, done, backup, version_paths):
    self.set_progress('rolling-back', 90, 'Putting your games back…')
    for target, saved in reversed(done):
      try:
        if os.path.lexists(target):
          remove_path(target)
        if saved and os.path.lexists(saved):
          os.replace(saved, target)
      except OSError:
        pass
    inst = self.install
    for path in version_paths:
      rel = os.path.relpath(path, inst.root)
      saved = os.path.join(backup, '_version', rel)
      try:
        if os.path.isfile(saved):
          shutil.copy2(saved, path)
        elif os.path.isfile(path):
          os.unlink(path)
      except OSError:
        pass
    shutil.rmtree(backup, ignore_errors=True)

  @staticmethod
  def _prune_backups(backups):
    try:
      names = sorted(n for n in os.listdir(backups) if not n.startswith('.'))
    except OSError:
      return
    for name in names[:-KEEP_BACKUPS]:
      shutil.rmtree(os.path.join(backups, name), ignore_errors=True)


# ---------------------------------------------------------------------------
# serve.py glue.

_UPDATER = None
_UPDATER_LOCK = threading.Lock()


def get_updater(server_dir, web_root=None):
  global _UPDATER
  with _UPDATER_LOCK:
    if _UPDATER is None:
      _UPDATER = Updater(Install.detect(server_dir, web_root))
    return _UPDATER


def set_updater(updater):
  global _UPDATER
  _UPDATER = updater


def handle(updater, method, path, client_ip, headers, body, port=None, query=''):
  """Route one /api/update/* request. Returns (status, payload dict)."""
  try:
    if path == '/api/update/status' and method == 'GET':
      force = 'force=1' in (query or '')
      return 200, updater.status(client_ip, force=force)
    if path == '/api/update/progress' and method == 'GET':
      return 200, dict(updater.progress)
    if path == '/api/update/apply' and method == 'POST':
      code, err = updater.authorize(client_ip, headers, port)
      if code != 200:
        return code, {'ok': False, 'error': err}
      try:
        data = json.loads(body.decode('utf-8')) if body else {}
      except (ValueError, UnicodeDecodeError):
        data = {}
      commit = data.get('commit') if isinstance(data, dict) else None
      if commit is not None and not isinstance(commit, str):
        return 400, {'ok': False, 'error': 'That update name is not valid.'}
      blocker = updater.blockers(client_ip)
      if blocker:
        return 409, {'ok': False, 'error': blocker}
      try:
        updater.start(commit)
      except UpdateError as exc:
        return 409, {'ok': False, 'error': str(exc)}
      return 202, {'ok': True, 'started': True}
    if path == '/api/update/teacher-code' and method == 'POST':
      code, err = updater.authorize(client_ip, headers, port, need_code=False)
      if code != 200:
        return code, {'ok': False, 'error': err}
      try:
        data = json.loads(body.decode('utf-8')) if body else {}
      except (ValueError, UnicodeDecodeError):
        return 400, {'ok': False, 'error': 'Bad request.'}
      if not isinstance(data, dict):
        return 400, {'ok': False, 'error': 'Bad request.'}
      try:
        changed = TeacherCode(updater.install.data_dir).set(
            code=data.get('code') if isinstance(data.get('code'), str) else None,
            off=bool(data.get('off')))
      except UpdateError as exc:
        return 400, {'ok': False, 'error': str(exc)}
      return 200, {'ok': True, 'changed': bool(changed)}
    return 404, {'ok': False, 'error': 'Not found.'}
  except Exception:  # noqa: BLE001  Never break the dashboard.
    if path == '/api/update/status':
      return 200, {'current': None, 'latest': None, 'updateAvailable': False, 'offline': True,
                   'checkedAt': now_iso(), 'canInstall': False,
                   'reason': 'Thinka cannot check for updates right now.',
                   'installMode': 'package-needed', 'layout': 'unknown', 'busy': False}
    return 500, {'ok': False, 'error': 'Something went wrong. Your games are unchanged.'}


# ---------------------------------------------------------------------------
# CLI.


def write_version(paths, root=None):
  root = root or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
  base = read_json(os.path.join(root, VERSION_FILE)) or {}
  record = {
      'commit': git(root, 'rev-parse', 'HEAD') or None,
      'date': git(root, 'log', '-1', '--format=%cI') or '',
      'label': base.get('label') or '',
      'builtAt': now_iso(),
  }
  for path in paths:
    write_json_atomic(path, record)
  return record


def main(argv):
  if len(argv) >= 2 and argv[1] == 'write-version' and len(argv) >= 3:
    record = write_version(argv[2:])
    print('Wrote version %s to %s' % (short(record['commit']) or 'unknown',
                                       ', '.join(argv[2:])))
    return 0
  if len(argv) >= 2 and argv[1] == 'status':
    here = os.path.dirname(os.path.abspath(__file__))
    print(json.dumps(Updater(Install.detect(here)).status(), indent=1))
    return 0
  print(__doc__)
  return 2


if __name__ == '__main__':
  sys.exit(main(sys.argv))
