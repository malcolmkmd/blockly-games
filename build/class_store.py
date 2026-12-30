# Copyright 2026 Thinka
# SPDX-License-Identifier: Apache-2.0
"""Classroom roster and per-student progress on the teacher laptop.

The file lives in a data folder next to the Start Class launcher
(Thinka Coding Games/data/thinka-class.json). It survives restarts.
Python standard library only.
"""

import hashlib
import hmac
import json
import os
import re
import secrets
import threading
import time

ANIMALS = (
    'lion', 'elephant', 'zebra', 'giraffe', 'hippo', 'monkey',
    'penguin', 'frog', 'owl', 'butterfly', 'fish', 'bee',
)

PRIVATE_KEYS = (
    'thinkaTeacherPassword',
    'thinkaStudentSession',
    'thinkaSyncQueue',
    'thinkaDeviceId',
    'thinkaMigrated_t1',
    'thinkaOpenWeeks',
    'thinkaQuestSections',
    'thinkaStudentResetSeen',
)

LESSON_WEEKS = 8

_KEY_RE = re.compile(r'^[A-Za-z0-9_.:-]{1,80}$')
_MAX_VALUE = 200000
_MAX_KEYS = 4000
_MAX_STUDENTS = 80
_MAX_NAME = 24
_SESSION_FRESH = 75
_DAYS = (
    'Monday', 'Tuesday', 'Wednesday', 'Thursday',
    'Friday', 'Saturday', 'Sunday',
)


def default_data_file():
  """Path of the roster file. THINKA_DATA_DIR overrides the folder."""
  env = os.environ.get('THINKA_DATA_DIR')
  if env:
    root = env
  else:
    here = os.path.dirname(os.path.abspath(__file__))
    root = os.path.join(os.path.dirname(here), 'data')
  return os.path.join(root, 'thinka-class.json')


def empty_data():
  return {'version': 2, 'classes': {}, 'students': {}, 'tokens': {}, 'patterns': {}, 'bots': {}, 'mazes': {}}


def required_kind(record):
  """Tap-your-name is the default. Legacy picture/PIN stay readable."""
  sign = str((record or {}).get('signIn') or 'tap')
  if sign == 'picture':
    return 'picture'
  if sign == 'pin':
    return 'pin'
  return ''


def band_for_grade(grade):
  grade = int(grade or 0)
  if grade <= 3:
    return 'foundation'
  if grade <= 6:
    return 'intermediate'
  return 'senior'


def display_name(student):
  first = student.get('firstName') or ''
  initial = student.get('surnameInitial') or ''
  if initial:
    return first + ' ' + initial[:1].upper()
  return first


def _hash_secret(secret, salt):
  digest = hashlib.sha256((salt + '\n' + secret).encode('utf-8')).hexdigest()
  return digest


def canonical_picture(value):
  if not isinstance(value, list) or len(value) != 2:
    return None
  out = []
  for item in value:
    if not isinstance(item, str) or item not in ANIMALS:
      return None
    out.append(item)
  return '.'.join(out)


def canonical_pin(value):
  if isinstance(value, int):
    value = str(value)
  if not isinstance(value, str) or len(value) != 4 or not value.isdigit():
    return None
  return value


def clean_name(value):
  if not isinstance(value, str):
    return None
  text = ' '.join(value.replace('\u00a0', ' ').split())
  if not text or len(text) > _MAX_NAME:
    return None
  for ch in text:
    if ch.isalpha() or ch in " '-":
      continue
    return None
  return text


def clean_initial(value):
  if value is None:
    return ''
  if not isinstance(value, str):
    return None
  text = value.strip()
  if not text:
    return ''
  letter = text[0]
  if not letter.isalpha():
    return None
  return letter.upper()


def clean_grade(value):
  try:
    grade = int(value)
  except (TypeError, ValueError):
    return None
  if grade < 1 or grade > 9:
    return None
  return grade


def clean_open_weeks(value):
  """Lessons open to students: sorted unique weeks 1-8, Week 1 always open."""
  if not isinstance(value, (list, tuple)):
    return None
  weeks = {1}
  for item in value:
    if isinstance(item, bool):
      continue
    try:
      week = int(item)
    except (TypeError, ValueError):
      continue
    if 1 <= week <= LESSON_WEEKS:
      weeks.add(week)
  return sorted(weeks)


def open_weeks_of(record):
  return clean_open_weeks((record or {}).get('openWeeks')) or [1]


_SECTION_RE = re.compile(r'^[a-z][a-z0-9]{0,23}$')


def clean_quest_sections(value):
  """Thinka Quest sections open to a class: unique section ids, in order.

  None means the Teacher has not chosen (every section with levels is open).
  The pages drop ids they do not know (common/quest_gate.js).
  """
  if not isinstance(value, (list, tuple)):
    return None
  out = []
  for item in value:
    if isinstance(item, str) and _SECTION_RE.match(item) and item not in out:
      out.append(item)
  return out[:40]


def quest_sections_of(record):
  value = (record or {}).get('questSections')
  return clean_quest_sections(value) if value is not None else None


_MAZE_TILES = re.compile(r'^[#.0]+$')


def clean_maze(maze):
  """A shared Maze Maker maze: plain rows of # . 0, Thinka Bot, the flag, stars."""
  if not isinstance(maze, dict):
    return None, 'A maze needs a board.'
  rows = maze.get('rows')
  if (not isinstance(rows, list) or not 2 <= len(rows) <= 10 or
      not all(isinstance(r, str) and _MAZE_TILES.match(r) for r in rows)):
    return None, 'A maze needs rows of path, bush and water.'
  width = len(rows[0])
  if not 2 <= width <= 10 or any(len(r) != width for r in rows):
    return None, 'Every row needs the same width.'

  def cell(value, size):
    if not isinstance(value, list) or len(value) != size:
      return None
    if not all(isinstance(v, int) and not isinstance(v, bool) for v in value):
      return None
    if not (0 <= value[0] < width and 0 <= value[1] < len(rows)):
      return None
    if size == 3 and value[2] not in (0, 1, 2, 3):
      return None
    return [int(v) for v in value]

  start = cell(maze.get('start'), 3)
  goal = cell(maze.get('goal'), 2)
  if not start or not goal:
    return None, 'A maze needs Thinka Bot and a flag.'
  stars = []
  for item in maze.get('stars') or []:
    got = cell(item, 2)
    if got and got not in stars:
      stars.append(got)
  title = re.sub(r'[<>"&]', '', _clean_text(maze.get('title'), 24)).strip()
  return {'title': title or 'My maze', 'rows': list(rows),
          'start': start, 'goal': goal, 'stars': stars[:12]}, None


def clean_day(value):
  if value is None:
    return ''
  if not isinstance(value, str):
    return None
  text = ' '.join(value.split())
  if not text:
    return ''
  titled = text[:1].upper() + text[1:].lower()
  if titled in _DAYS:
    return titled
  return None


def clean_class_name(value):
  if not isinstance(value, str):
    return None
  text = ' '.join(value.split())
  if not text or len(text) > 40:
    return None
  if any(ord(ch) < 32 for ch in text):
    return None
  return text


def parse_csv(text):
  """Small CSV reader. Returns a list of rows of strings."""
  if text is None:
    return []
  if isinstance(text, bytes):
    text = text.decode('utf-8', 'replace')
  src = str(text).replace('\r\n', '\n').replace('\r', '\n')
  rows = []
  row = []
  cell = []
  quoted = False
  i = 0
  while i < len(src):
    ch = src[i]
    if quoted:
      if ch == '"':
        if i + 1 < len(src) and src[i + 1] == '"':
          cell.append('"')
          i += 2
          continue
        quoted = False
        i += 1
        continue
      cell.append(ch)
      i += 1
      continue
    if ch == '"':
      quoted = True
      i += 1
      continue
    if ch == ',':
      row.append(''.join(cell).strip())
      cell = []
      i += 1
      continue
    if ch == '\n':
      row.append(''.join(cell).strip())
      cell = []
      if any(part.strip() for part in row):
        rows.append(row)
      row = []
      i += 1
      continue
    cell.append(ch)
    i += 1
  if cell or row:
    row.append(''.join(cell).strip())
    if any(part.strip() for part in row):
      rows.append(row)
  return rows


def _looks_like_header(row):
  if not row:
    return False
  first = row[0].strip().lower().replace(' ', '')
  return first in ('firstname', 'first', 'name', 'learner', 'student')


def team_lanes():
  return [
      {'id': 'sky', 'name': 'Sky', 'members': []},
      {'id': 'fynbos', 'name': 'Fynbos', 'members': []},
      {'id': 'protea', 'name': 'Protea', 'members': []},
      {'id': 'sun', 'name': 'Sun', 'members': []},
  ]


# ---------------------------------------------------------------------------
# Week 8 class Arcade and Play-Swap (gr4-9-term1-plan.md §4 W8, §10.1).

_REPORT_CHIPS = ('fun', 'tricky', 'pretty', 'funny', 'fair', 'again')
_MAX_REPORTS = 40


def _stable(text):
  value = 0
  for ch in str(text or ''):
    value = (value * 31 + ord(ch)) % 1000003
  return value


def playswap_pairs(owners, players, round_no):
  """Pair every player with a classmate's cart. Nobody gets their own.

  owners: carts in a fixed order, [{'id': owner student id, 'easy': bool}].
  players: [{'id', 'grade', 'offset'}]; offset counts that child's Swaps.
  A cart owner with shift s gets owners[(j + s) % n] with 1 <= s <= n - 1,
  so it is never their own, and with equal offsets every cart is played by
  exactly one owner. Grades 1-3 (and anyone without a cart) get a cart
  marked easy when there is one. Returns {player id: owner id or None}.
  """
  ids = [row['id'] for row in owners]
  easy = [row['id'] for row in owners if row.get('easy')]
  n = len(ids)
  out = {}
  for player in players:
    pid = player['id']
    k = int(round_no or 0) + int(player.get('offset') or 0)
    if pid in ids:
      if n < 2:
        out[pid] = None
        continue
      j = ids.index(pid)
      out[pid] = ids[(j + 1 + (k % (n - 1))) % n]
      continue
    pool = easy if (int(player.get('grade') or 0) <= 3 and easy) else ids
    pool = [oid for oid in pool if oid != pid]
    out[pid] = pool[(_stable(pid) + k) % len(pool)] if pool else None
  return out


# Play-Swap only appears once at least this many children in the class have
# launched a game (docs: hide Play-Swap for Weeks 1-7 and Grade 1-3-only classes).
PLAYSWAP_MIN = 2


def class_code(class_id):
  """Short code a child can match on the sign-in screen (from the class id)."""
  raw = str(class_id or '')
  if raw.startswith('c_'):
    raw = raw[2:]
  return raw[:4].upper()


def cart_launched(cart):
  try:
    return isinstance(cart, dict) and int(cart.get('launchedAt') or 0) > 0
  except (TypeError, ValueError):
    return False


def _clean_text(value, limit):
  text = re.sub(r'[\x00-\x1f\x7f]', ' ', str(value or ''))
  return re.sub(r'\s+', ' ', text).strip()[:limit]


def showcase_cart(cart, hide_snapshot=False):
  """The cart fields the showcase page needs (never the code)."""
  if not isinstance(cart, dict):
    return None
  keep = {}
  for key in ('title', 'tagline', 'theme', 'palette', 'sprites', 'cast', 'story', 'soundPack', 'rules', 'machine',
              'versions', 'launchedAt', 'grade', 'polish', 'bugs'):
    if key in cart:
      keep[key] = cart[key]
  level = cart.get('level')
  if isinstance(level, dict):
    keep['level'] = {'from': level.get('from') or '', 'par': level.get('par') or 0, 'own': bool(level.get('tiles'))}
  code = cart.get('code')
  keep['hasCode'] = bool(isinstance(code, dict) and code.get('src'))
  snap = cart.get('snapshot')
  if isinstance(snap, dict) and snap.get('img') and not hide_snapshot:
    keep['snapshot'] = {'img': snap.get('img'), 'w': snap.get('w') or 240, 'h': snap.get('h') or 136, 'at': snap.get('at') or 0}
  return keep


def progress_key_ok(key):
  return isinstance(key, str) and bool(_KEY_RE.match(key)) and key not in PRIVATE_KEYS


def lesson_key_of(key, week):
  """True when a saved key belongs to Term 1 Week N (t1wN in its name)."""
  return bool(re.search(r'(^|_)t1w%d(_|$)' % int(week), str(key or '')))


def resume_of(progress, week):
  """Where a child left a week's lesson (lessons/player.js thinkaResume_t1wN)."""
  rec = parse_metric((progress or {}).get('thinkaResume_t1w%d' % int(week)))
  if not isinstance(rec, dict):
    return None
  try:
    index = int(rec.get('index') or 0)
    total = int(rec.get('total') or 0)
  except (TypeError, ValueError):
    return None
  return {'week': int(week), 'part': str(rec.get('part') or 'explainer'), 'step': index + 1,
          'total': total, 'label': str(rec.get('label') or '')[:60]}


# Thinka Quest progress (Cycle 17): which level numbers each section holds
# and the retired 2D maze keys each ported level replaces. Packed from
# quest/*.txt by build/pack_quest.js into appengine/common/quest_progress.json.
_QUEST = {'data': None}


def quest_progress_path():
  here = os.path.dirname(os.path.abspath(__file__))
  parent = os.path.dirname(here)
  for path in (os.path.join(parent, 'appengine', 'common', 'quest_progress.json'),
               os.path.join(parent, 'game-files', 'common', 'quest_progress.json')):
    if os.path.isfile(path):
      return path
  return ''


def quest_progress():
  """{'levels': N, 'sections': [{id, name, levels: [numbers]}], 'legacy': {n: [keys]}}."""
  if _QUEST['data'] is None:
    data = {'levels': 0, 'sections': [], 'legacy': {}}
    path = quest_progress_path()
    if path:
      try:
        with open(path, 'r', encoding='utf-8') as handle:
          data = json.load(handle)
      except (OSError, ValueError):
        pass
    _QUEST['data'] = data
  return _QUEST['data']


def _worlds_stars(progress):
  raw = parse_metric((progress or {}).get('thinka_maze_worlds_stars'))
  return raw if isinstance(raw, dict) else {}


def quest_level_done(progress, number, worlds=None):
  """A Quest level is done when maze3d<n> is set, or its 2D original was won."""
  progress = progress or {}
  if str(progress.get('maze3d%d' % int(number)) or '') == '1':
    return True
  for key in quest_progress().get('legacy', {}).get(str(int(number))) or []:
    if key.startswith('worlds:'):
      if worlds is None:
        worlds = _worlds_stars(progress)
      try:
        if int(worlds.get(key[7:]) or 0) > 0:
          return True
      except (TypeError, ValueError):
        pass
    elif progress.get(key):
      return True
  return False


def _int(value):
  try:
    return int(value or 0)
  except (TypeError, ValueError):
    return 0


def quest_level_stars(progress, number, best, worlds):
  """Best stars on a done level (1-3): Quest's own, or its 2D original's, never lower."""
  got = _int(best.get(str(int(number))))
  for key in quest_progress().get('legacy', {}).get(str(int(number))) or []:
    if key.startswith('worlds:'):
      got = max(got, _int(worlds.get(key[7:])))
    else:
      got = max(got, _int((progress or {}).get(key + '_stars')))
  return max(1, min(3, got))


def quest_summary(progress):
  """Thinka Quest for one child: levels done, stars, and each section's count."""
  progress = progress or {}
  info = quest_progress()
  worlds = _worlds_stars(progress)
  best = parse_metric(progress.get('thinkaBestStars_maze3d'))
  best = best if isinstance(best, dict) else {}
  sections = []
  done_all = 0
  stars = 0
  for sec in info.get('sections') or []:
    done = 0
    for number in sec.get('levels') or []:
      if quest_level_done(progress, number, worlds):
        done += 1
        stars += quest_level_stars(progress, number, best, worlds)
    done_all += done
    sections.append({'id': sec.get('id'), 'name': sec.get('name'), 'done': done,
                     'total': len(sec.get('levels') or [])})
  return {'done': done_all, 'total': int(info.get('levels') or 0), 'stars': stars, 'sections': sections}


def game_done(progress, game, legacy=True):
  done = 0
  total = 0
  progress = progress or {}
  if game.get('id') == 'quest' and legacy:
    # Thinka Quest: a level counts when it is done, or its 2D original was.
    worlds = _worlds_stars(progress)
    for track in game.get('tracks') or []:
      levels = int(track.get('levels') or 0)
      total += levels
      for level in range(1, levels + 1):
        if quest_level_done(progress, level, worlds):
          done += 1
    return done, total
  for track in game.get('tracks') or []:
    levels = int(track.get('levels') or 0)
    name = track.get('name') or ''
    total += levels
    for level in range(1, levels + 1):
      if progress.get(name + str(level)):
        done += 1
  return done, total


def lesson_flags(progress, lesson, grade):
  """Explainer flag, and exercise flag or the band's Maze levels."""
  progress = progress or {}
  parts = {}
  for part in lesson.get('parts') or []:
    key = part.get('key') or ''
    flag = bool(progress.get(key))
    if not flag and key.startswith('thinkaLesson_t1w'):
      flag = bool(progress.get(key.replace('thinkaLesson_t1w', 'thinkaLesson_w')))
    if not flag and (lesson.get('id') == 't1w5' or lesson.get('id') == 'w1'):
      flag = bool(progress.get('thinkaLesson_w1_' + part['id']))
    parts[part['id']] = flag
  if not parts.get('exercise'):
    band = band_for_grade(grade)
    need = int((lesson.get('exerciseLevels') or {}).get(band) or 0)
    track = lesson.get('exerciseTrack') or ''
    ids = lesson.get('exerciseIds') or []
    if need and track == 'maze3d' and ids:
      # Thinka Quest levels by number (their 2D originals count too).
      if all(quest_level_done(progress, number) for number in ids[:need]):
        parts['exercise'] = True
    elif need and track:
      finished = True
      for level in range(1, need + 1):
        if not progress.get(track + str(level)):
          finished = False
          break
      if finished:
        parts['exercise'] = True
  return parts


def parse_metric(raw):
  """Parse a compact telemetry JSON blob. Broken values are ignored."""
  if not raw or not isinstance(raw, str):
    return None
  try:
    data = json.loads(raw)
  except (TypeError, ValueError):
    return None
  if not isinstance(data, dict):
    return None
  return data


def metric_number(data, *names):
  if not data:
    return ''
  for name in names:
    if name in data and data[name] not in (None, ''):
      return data[name]
  return ''


def lesson_week_number(lesson_id):
  text = str(lesson_id or '')
  if text.startswith('t') and 'w' in text:
    try:
      return int(text.split('w', 1)[1])
    except ValueError:
      return 0
  if text.startswith('w'):
    try:
      return int(text[1:])
    except ValueError:
      return 0
  return 0


def metric_blob(progress, lesson_id, part):
  """Read a lesson metric, including the old wN keys."""
  progress = progress or {}
  week = lesson_week_number(lesson_id) or 1
  keys = [
      'thinkaMetric_%s_%s' % (lesson_id, part),
      'thinkaMetric_t1w%d_%s' % (week, part),
      'thinkaMetric_w%d_%s' % (week, part),
  ]
  if lesson_id == 'w1' or lesson_id == 't1w5':
    keys.append('thinkaMetric_w1_%s' % part)
    keys.append('thinkaMetric_t1w5_%s' % part)
  for key in keys:
    blob = parse_metric(progress.get(key))
    if blob:
      return blob
  return None


def lesson_metrics(progress, lesson):
  """Stars, accuracy, attempts, time, and help flag for one lesson."""
  progress = progress or {}
  lesson_id = lesson.get('id') or ''
  week = lesson_week_number(lesson_id) or 1
  explainer = metric_blob(progress, lesson_id, 'explainer')
  exercise = metric_blob(progress, lesson_id, 'exercise')
  live = parse_metric(progress.get('thinkaLive'))
  stars = metric_number(exercise, 'stars')
  if stars == '':
    stars = metric_number(explainer, 'stars')
  accuracy = metric_number(exercise, 'accuracyPct', 'accuracy')
  if accuracy == '':
    attempts = metric_number(explainer, 'attempts')
    wrong = metric_number(explainer, 'wrongAttempts')
    if attempts not in ('', 0, '0') and wrong != '':
      try:
        total = float(attempts)
        missed = float(wrong)
        if total > 0:
          accuracy = int(round(max(0.0, (total - missed) / total) * 100))
      except (TypeError, ValueError):
        accuracy = ''
  attempts = metric_number(exercise, 'attempts')
  if attempts == '':
    attempts = metric_number(explainer, 'attempts')
  time_sec = 0
  for blob in (explainer, exercise):
    try:
      time_sec += int(float(metric_number(blob, 'timeSec') or 0))
    except (TypeError, ValueError):
      pass
  needs_help = False
  if explainer and explainer.get('needsHelp'):
    needs_help = True
  if exercise and exercise.get('needsHelp'):
    needs_help = True
  if live and live.get('needsHelp') and int(live.get('week') or 0) in (0, week):
    needs_help = True
  return {
      'stars': stars if stars != '' else 0,
      'accuracy': accuracy,
      'attempts': attempts if attempts != '' else 0,
      'timeSec': time_sec,
      'needsHelp': bool(needs_help),
      'explainer': explainer or {},
      'exercise': exercise or {},
  }


def bonus_rounds(progress):
  """Count extra challenges across the term. Stars stay separate."""
  total = 0
  progress = progress or {}
  week = 1
  while week <= 8:
    blob = parse_metric(progress.get('thinkaBonus_t1w%d' % week)) or {}
    try:
      total += int(blob.get('rounds') or 0)
    except (TypeError, ValueError):
      pass
    week += 1
  return total


def reward_summary(progress):
  """Points and badges derived from synced progress. Never changes stars."""
  progress = progress or {}
  points = 0
  badges = []
  any_lesson = False
  perfect = False
  brave = False
  week = 1
  stars_by_week = {}
  while week <= 8:
    lesson = {'id': 't1w%d' % week}
    explainer = metric_blob(progress, lesson['id'], 'explainer') or {}
    exercise = metric_blob(progress, lesson['id'], 'exercise') or {}
    try:
      explainer_stars = int(explainer.get('stars') or 0)
    except (TypeError, ValueError):
      explainer_stars = 0
    try:
      exercise_stars = int(exercise.get('stars') or 0)
    except (TypeError, ValueError):
      exercise_stars = 0
    if explainer.get('completedAt') or explainer_stars:
      points += 10
    points += max(0, exercise_stars) * 5
    if explainer.get('completedAt') or exercise.get('completedAt') or exercise_stars or explainer_stars:
      any_lesson = True
    if exercise_stars >= 3:
      perfect = True
    try:
      attempts = int(exercise.get('attempts') or 0)
    except (TypeError, ValueError):
      attempts = 0
    if exercise_stars >= 1 and attempts > 1:
      brave = True
    stars_by_week[week] = exercise_stars or (1 if exercise.get('completedAt') else 0)
    week += 1
  bonus_xp = 0
  week = 1
  while week <= 8:
    blob = parse_metric(progress.get('thinkaBonus_t1w%d' % week)) or {}
    try:
      bonus_xp += int(blob.get('xp') or 0)
    except (TypeError, ValueError):
      pass
    week += 1
  points += bonus_xp
  keys = parse_metric(progress.get('thinkaMetric_keys')) or {}
  tower = parse_metric(progress.get('thinkaTower_t1')) or {}
  lamps = tower.get('lamps') or []
  saved = parse_metric(progress.get('thinkaRewards')) or {}
  if any_lesson:
    badges.append('first-lamp')
  if stars_by_week.get(1):
    badges.append('computer-care')
  if stars_by_week.get(2):
    badges.append('steady-mouse')
  if stars_by_week.get(3) or stars_by_week.get(4) or keys.get('wpm'):
    badges.append('typing-speed')
  if stars_by_week.get(5):
    badges.append('trail-maker')
  if stars_by_week.get(7):
    badges.append('loop-maker')
  if stars_by_week.get(8):
    badges.append('bug-fixer')
  if perfect:
    badges.append('perfect-week')
  if brave:
    badges.append('brave-try')
  rounds = bonus_rounds(progress)
  if rounds >= 5:
    badges.append('five-bonus')
  if rounds >= 10:
    badges.append('ten-bonus')
  if any(lamps):
    badges.append('signal-tower')
  bench = parse_metric(progress.get('thinkaMetric_t1w1_exercise')) or {}
  meta = bench.get('meta') or {}
  try:
    wrong = int(bench.get('wrongAttempts') or 0)
  except (TypeError, ValueError):
    wrong = 0
  if bench.get('game') == 'bench' and int(meta.get('tickets') or 0) >= 6 and wrong == 0:
    badges.append('bench-tech')
  if cart_launched(parse_metric(progress.get('thinkaCart_t1'))):
    badges.append('shipped')
  for badge in saved.get('badges') or []:
    if badge not in badges:
      badges.append(badge)
  try:
    saved_points = int(saved.get('points') or 0)
  except (TypeError, ValueError):
    saved_points = 0
  if saved_points > points:
    points = saved_points
  return {'points': points, 'badges': badges, 'bonusRounds': rounds}


# Extra games outside the weekly lesson. Same ids, names, tracks, tiers and
# points as EXTRA_GAMES in appengine/common/thinka_rewards.js (the browser
# keeps offline boards with the same maths). Tracks for the Blockly games
# come from progress_catalog.json; Race and Bonus count their own records.
EXTRA_GAMES = (
    ('quest', 'Thinka Quest', ('quest',)),
    ('bird', 'Bird', ('bird',)),
    ('turtle', 'Turtle', ('turtle',)),
    ('movie', 'Movie', ('movie',)),
    ('music', 'Music', ('music',)),
    ('pond', 'Pond', ('pond-tutor', 'pond-duck')),
    ('keys', 'Keys', ('keys',)),
    ('arcade', 'Arcade', ('arcade',)),
    ('race', 'Race', ()),
    ('reboot', 'Reboot', ('reboot',)),
    ('puzzle', 'Puzzle', ('puzzle',)),
    ('bonus', 'Bonus challenges', ()),
)
RACE_GOAL = 5
BONUS_GOAL = 10


def game_tier(done, total):
  """0–3 stars for one extra game: first level, half of the levels, all."""
  if done <= 0 or total <= 0:
    return 0
  if done >= total:
    return 3
  if done * 2 >= total:
    return 2
  return 1


def extra_games(progress, catalog):
  """Stars, trophies and points for each extra game. Never changes stars."""
  progress = progress or {}
  tracks = {}
  for game in (catalog or {}).get('games') or []:
    tracks[game.get('id')] = game
  out = []
  for game_id, name, sources in EXTRA_GAMES:
    done = 0
    total = 0
    if game_id == 'race':
      race = parse_metric(progress.get('thinkaGame_race')) or {}
      try:
        done = min(RACE_GOAL, int(race.get('races') or 0))
      except (TypeError, ValueError):
        done = 0
      total = RACE_GOAL
    elif game_id == 'bonus':
      done = min(BONUS_GOAL, bonus_rounds(progress))
      total = BONUS_GOAL
    else:
      for source in sources:
        # Points use the Quest levels' own keys, like the browser's
        # ThinkaRewards; the Quest pages copy old 2D progress onto them.
        got, size = game_done(progress, tracks.get(source) or {}, legacy=False)
        done += got
        total += size
    stars = game_tier(done, total)
    # Bonus challenges already score through bonus points (reward_summary).
    points = 0 if game_id == 'bonus' else done * 2 + stars * 5 + (10 if stars == 3 else 0)
    out.append({
        'id': game_id,
        'name': name,
        'done': done,
        'total': total,
        'stars': stars,
        'trophy': stars == 3,
        'points': points,
    })
  return out


def hub_pass_on(record, student, week):
  """True when the facilitator gave this child (or everyone) a games pass this week."""
  passes = (record or {}).get('passes') or {}
  if int(passes.get('week') or 0) != int(week or 1):
    return False
  if passes.get('all'):
    return True
  return (student or {}).get('id') in (passes.get('students') or [])


def hub_open_reason(progress, record, student, week):
  """Why the hub's other games are open: lesson, pass, code, or '' (locked)."""
  progress = progress or {}
  week = int(week or 1)
  if (progress.get('thinkaLesson_t1w%d_exercise' % week) == '1' or
      progress.get('thinkaLesson_w%d_exercise' % week) == '1'):
    return 'lesson'
  if hub_pass_on(record, student, week):
    return 'pass'
  if progress.get('thinkaHubPass_t1w%d' % week) == '1':
    return 'code'
  return ''


def board_name_ok(boards_mode, grade, show_name, hidden):
  """Names only in Teams + names mode, Grades 7–9, opted in, not hidden."""
  return boards_mode == 'names' and int(grade or 0) >= 7 and bool(show_name) and not hidden


def build_boards(rows):
  """Per-grade boards (Grade 1 … Grade 9). A row never leaves its grade."""
  boards = {}
  for grade in range(1, 10):
    boards[str(grade)] = []
  for row in rows or []:
    try:
      grade = int(row.get('grade') or 0)
    except (TypeError, ValueError):
      continue
    if grade < 1 or grade > 9 or int(row.get('points') or 0) <= 0:
      continue
    boards[str(grade)].append(dict(row))
  for grade in boards:
    lane = boards[grade]
    lane.sort(key=lambda r: (-int(r.get('points') or 0), -int(r.get('stars') or 0), str(r.get('id') or '')))
    for index, row in enumerate(lane):
      row['rank'] = index + 1
  return boards


def live_status(progress, now=None):
  """Facilitator colour: needs_help, working, bonus, done, away."""
  now = int(now if now is not None else time.time())
  live = parse_metric((progress or {}).get('thinkaLive'))
  empty = {
      'status': 'away',
      'label': 'Not signed in',
      'location': '',
      'stars': 0,
      'needsHelp': False,
      'stuckCount': 0,
      'week': 0,
      'part': '',
      'scene': '',
      'updatedAt': 0,
  }
  if not live:
    return empty
  updated = int(live.get('updatedAt') or 0)
  age = now - updated if updated else 10 ** 9
  stuck = int(live.get('stuckCount') or 0)
  needs = bool(live.get('needsHelp')) or stuck >= 3
  working = str(live.get('status') or '') == 'working'
  if working and age > 90:
    needs = True
  stars = int(live.get('stars') or 0)
  week = int(live.get('week') or 0)
  part = str(live.get('part') or '')
  scene = str(live.get('scene') or '')
  scene_index = int(live.get('sceneIndex') or 0)
  scene_total = int(live.get('sceneTotal') or 0)
  location = ''
  if week:
    location = 'W%d' % week
  if part == 'explainer' and scene_total:
    location = (location + ' · ' if location else '') + 'Scene %d/%d' % (
        scene_index or 1, scene_total)
  elif scene:
    location = (location + ' · ' if location else '') + scene
  if str(live.get('status') or '') == 'bonus' and age <= 300:
    return {
        'status': 'bonus',
        'label': 'Bonus',
        'location': location or 'Bonus',
        'stars': stars,
        'needsHelp': False,
        'stuckCount': stuck,
        'week': week,
        'part': 'bonus',
        'scene': scene,
        'updatedAt': updated,
    }
  if str(live.get('status') or '') == 'done' and age <= 300:
    return {
        'status': 'done',
        'label': 'Done',
        'location': location,
        'stars': stars,
        'needsHelp': False,
        'stuckCount': stuck,
        'week': week,
        'part': part,
        'scene': scene,
        'updatedAt': updated,
    }
  if needs and age <= 300:
    return {
        'status': 'needs_help',
        'label': 'Needs help',
        'location': location,
        'stars': stars,
        'needsHelp': True,
        'stuckCount': stuck,
        'week': week,
        'part': part,
        'scene': scene,
        'updatedAt': updated,
    }
  if age <= 300:
    return {
        'status': 'working',
        'label': 'Working',
        'location': location,
        'stars': stars,
        'needsHelp': False,
        'stuckCount': stuck,
        'week': week,
        'part': part,
        'scene': scene,
        'updatedAt': updated,
    }
  return empty


def migrate_progress(progress):
  """Copy old w1 keys onto t1w5 when the new keys are empty."""
  if not isinstance(progress, dict):
    return False
  changed = False
  pairs = [
      ('thinkaLesson_w1_explainer', 'thinkaLesson_t1w5_explainer'),
      ('thinkaLesson_w1_exercise', 'thinkaLesson_t1w5_exercise'),
      ('thinkaMetric_w1_explainer', 'thinkaMetric_t1w5_explainer'),
      ('thinkaMetric_w1_exercise', 'thinkaMetric_t1w5_exercise'),
  ]
  for old, new in pairs:
    if progress.get(old) and not progress.get(new):
      progress[new] = progress[old]
      changed = True
  return changed


def csv_cell(value):
  text = '' if value is None else str(value)
  if text[:1] in ('=', '+', '-', '@'):
    text = "'" + text
  if any(ch in text for ch in ',"\n'):
    return '"' + text.replace('"', '""') + '"'
  return text


class ClassStore(object):
  def __init__(self, path):
    self.path = path
    self.lock = threading.Lock()
    self._ensure()

  def _ensure(self):
    folder = os.path.dirname(self.path)
    if folder:
      os.makedirs(folder, exist_ok=True)
    if not os.path.exists(self.path):
      self._write(empty_data())

  def _upgrade(self, data):
    changed = False
    if int(data.get('version') or 1) < 2:
      backup = self.path.replace('thinka-class.json', 'thinka-class.v1.json')
      if self.path.endswith('thinka-class.json') and not os.path.exists(backup):
        try:
          with open(self.path, 'r', encoding='utf-8') as handle:
            raw = handle.read()
          with open(backup, 'w', encoding='utf-8') as handle:
            handle.write(raw)
        except OSError:
          pass
      data['version'] = 2
      changed = True
    for record in (data.get('classes') or {}).values():
      if not record.get('signIn'):
        record['signIn'] = 'tap'
        changed = True
      record.setdefault('today', None)
      record.setdefault('taught', {'t1': []})
    for student in (data.get('students') or {}).values():
      progress = student.get('progress') or {}
      migrated = migrate_progress(progress)
      if migrated:
        student['progress'] = progress
        changed = True
      if not student.get('grade'):
        record = (data.get('classes') or {}).get(student.get('classId')) or {}
        student['grade'] = int(record.get('grade') or 1)
        changed = True
    return changed

  def _read(self):
    with open(self.path, 'r', encoding='utf-8') as handle:
      data = json.load(handle)
    if not isinstance(data, dict) or int(data.get('version') or 0) not in (1, 2):
      raise ValueError('roster file is not a Thinka class file')
    data.setdefault('classes', {})
    data.setdefault('students', {})
    data.setdefault('tokens', {})
    data.setdefault('patterns', {})
    data.setdefault('bots', {})
    data.setdefault('mazes', {})
    if self._upgrade(data):
      self._write(data)
    return data

  def _write(self, data):
    folder = os.path.dirname(self.path)
    if folder:
      os.makedirs(folder, exist_ok=True)
    tmp = self.path + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as handle:
      json.dump(data, handle, ensure_ascii=False, indent=1, sort_keys=True)
      handle.write('\n')
    os.replace(tmp, self.path)

  def _mutate(self, fn):
    with self.lock:
      data = self._read()
      result = fn(data)
      self._write(data)
      return result

  def _view(self, fn):
    with self.lock:
      data = self._read()
      return fn(data)

  def list_classes(self):
    def read(data):
      rows = []
      for record in data['classes'].values():
        members = [student for student in data['students'].values()
                   if student.get('classId') == record['id']]
        grades = sorted({int(student.get('grade') or record.get('grade') or 1)
                         for student in members})
        rows.append({
            'id': record['id'],
            'name': record['name'],
            'grade': record['grade'],
            'grades': grades,
            'day': record.get('day') or '',
            'pinRequired': bool(record.get('pinRequired')),
            'signIn': record.get('signIn') or 'tap',
            'secretKind': required_kind(record),
            'today': record.get('today'),
            'openWeeks': open_weeks_of(record),
            'questSections': quest_sections_of(record),
            'studentCount': len(members),
            'code': class_code(record['id']),
            'launchedGames': sum(
                1 for student in members
                if cart_launched(parse_metric((student.get('progress') or {}).get('thinkaCart_t1')))),
        })
      rows.sort(key=lambda row: (row['name'].lower(), row['id']))
      return rows
    return self._view(read)

  def create_class(self, name, grade, pin_required=False, day=''):
    cleaned = clean_class_name(name)
    grade = clean_grade(grade)
    day = clean_day(day if day is not None else '')
    if not cleaned or grade is None:
      return None, 'Type a class name and a grade from 1 to 9.'
    if day is None:
      return None, 'Pick the day this class meets.'
    pin_required = bool(pin_required)

    def add(data):
      cid = 'c_' + secrets.token_hex(4)
      while cid in data['classes']:
        cid = 'c_' + secrets.token_hex(4)
      data['classes'][cid] = {
          'id': cid,
          'name': cleaned,
          'grade': grade,
          'day': day,
          'pinRequired': pin_required,
          'signIn': 'tap',
          'today': None,
          'openWeeks': [1],
          'taught': {'t1': []},
          'created': int(time.time()),
      }
      return data['classes'][cid]
    record = self._mutate(add)
    return self._public_class(record, 0), None

  def update_class(self, class_id, fields):
    def change(data):
      record = data['classes'].get(class_id)
      if not record:
        return None, 'That class is not on this laptop.'
      if 'name' in fields:
        cleaned = clean_class_name(fields.get('name'))
        if not cleaned:
          return None, 'Type a class name.'
        record['name'] = cleaned
      if 'grade' in fields:
        grade = clean_grade(fields.get('grade'))
        if grade is None:
          return None, 'Grade must be from 1 to 9.'
        record['grade'] = grade
      if 'day' in fields:
        day = clean_day(fields.get('day'))
        if day is None:
          return None, 'Pick the day this class meets.'
        record['day'] = day
      if 'pinRequired' in fields:
        record['pinRequired'] = bool(fields.get('pinRequired'))
      return dict(record), None
    return self._mutate(change)

  def _active_sessions(self, data, student_id):
    now = int(time.time())
    rows = []
    for token, info in (data.get('tokens') or {}).items():
      if info.get('studentId') != student_id:
        continue
      seen = int(info.get('lastSeen') or info.get('issued') or 0)
      if now - seen > _SESSION_FRESH:
        continue
      rows.append({
          'id': info.get('sid') or ('s' + token[:8]),
          'device': info.get('deviceId') or '',
          'issued': int(info.get('issued') or 0),
          'lastSeen': seen,
      })
    rows.sort(key=lambda row: (row['issued'], row['id']))
    return rows

  def list_students(self, class_id):
    def read(data):
      record = data['classes'].get(class_id)
      if not record:
        return None
      rows = []
      for student in data['students'].values():
        if student.get('classId') != class_id:
          continue
        row = self._public_student(student, record)
        sessions = self._active_sessions(data, student['id'])
        row['signedIn'] = bool(sessions)
        row['sessionCount'] = len(sessions)
        rows.append(row)
      rows.sort(key=lambda row: (row['firstName'].lower(), row['id']))
      return rows
    return self._view(read)

  def _public_class(self, record, count):
    return {
        'id': record['id'],
        'name': record['name'],
        'grade': record['grade'],
        'day': record.get('day') or '',
        'pinRequired': bool(record.get('pinRequired')),
        'signIn': record.get('signIn') or 'tap',
        'secretKind': required_kind(record),
        'today': record.get('today'),
        'openWeeks': open_weeks_of(record),
        'questSections': quest_sections_of(record),
        'taught': record.get('taught') or {'t1': []},
        'studentCount': count,
        'code': class_code(record['id']),
    }

  def _public_student(self, student, record):
    kind = required_kind(record)
    has_secret = bool(student.get('secretHash')) and student.get('secretKind') == kind
    return {
        'id': student['id'],
        'firstName': student['firstName'],
        'surnameInitial': student.get('surnameInitial') or '',
        'displayName': display_name(student),
        'grade': int(student.get('grade') or record.get('grade') or 1),
        'secretKind': kind,
        'hasSecret': has_secret,
        'signedIn': False,
    }

  def add_student(self, class_id, first_name, surname_initial='', grade=None):
    first = clean_name(first_name)
    initial = clean_initial(surname_initial)
    if not first or initial is None:
      return None, 'Type a first name. The surname initial is one letter.'
    wanted_grade = None if grade in (None, '') else clean_grade(grade)
    if grade not in (None, '') and wanted_grade is None:
      return None, 'Grade must be from 1 to 9.'

    def add(data):
      record = data['classes'].get(class_id)
      if not record:
        return None, 'That class is not on this laptop.'
      count = sum(1 for student in data['students'].values()
                  if student.get('classId') == class_id)
      if count >= _MAX_STUDENTS:
        return None, 'This class already has %d students.' % _MAX_STUDENTS
      sid = 's_' + secrets.token_hex(4)
      while sid in data['students']:
        sid = 's_' + secrets.token_hex(4)
      student = {
          'id': sid,
          'classId': class_id,
          'firstName': first,
          'surnameInitial': initial,
          'grade': int(wanted_grade or record.get('grade') or 1),
          'secretKind': '',
          'secretSalt': '',
          'secretHash': '',
          'progress': {},
          'created': int(time.time()),
      }
      data['students'][sid] = student
      return self._public_student(student, record), None
    return self._mutate(add)

  def import_csv(self, class_id, text):
    rows = parse_csv(text)
    if rows and _looks_like_header(rows[0]):
      rows = rows[1:]

    def add(data):
      record = data['classes'].get(class_id)
      if not record:
        return None, ['That class is not on this laptop.']
      added = []
      errors = []
      count = sum(1 for student in data['students'].values()
                  if student.get('classId') == class_id)
      for index, row in enumerate(rows, start=1):
        if count >= _MAX_STUDENTS:
          errors.append('Stopped at %d students.' % _MAX_STUDENTS)
          break
        first = clean_name(row[0] if row else '')
        initial_raw = row[1] if len(row) > 1 else ''
        grade_raw = row[2] if len(row) > 2 else ''
        if (not grade_raw) and str(initial_raw).strip().isdigit():
          grade_raw = initial_raw
          initial_raw = ''
        initial = clean_initial(initial_raw)
        grade = clean_grade(grade_raw) if str(grade_raw).strip() else int(record.get('grade') or 1)
        if not first or initial is None or grade is None:
          errors.append('Line %d skipped.' % index)
          continue
        sid = 's_' + secrets.token_hex(4)
        while sid in data['students']:
          sid = 's_' + secrets.token_hex(4)
        student = {
            'id': sid,
            'classId': class_id,
            'firstName': first,
            'surnameInitial': initial,
            'grade': int(grade),
            'secretKind': '',
            'secretSalt': '',
            'secretHash': '',
            'progress': {},
            'created': int(time.time()),
        }
        data['students'][sid] = student
        added.append(self._public_student(student, record))
        count += 1
      return {'added': added, 'errors': errors}, None
    return self._mutate(add)

  def edit_student(self, student_id, fields):
    """Fix a child's name, surname initial or grade from the Teacher Dashboard."""
    fields = fields or {}
    first = None
    initial = None
    grade = None
    if 'firstName' in fields:
      first = clean_name(fields.get('firstName'))
      if not first:
        return None, 'Type a first name.'
    if 'surnameInitial' in fields:
      initial = clean_initial(fields.get('surnameInitial'))
      if initial is None:
        return None, 'The surname initial is one letter.'
    if 'grade' in fields:
      grade = clean_grade(fields.get('grade'))
      if grade is None:
        return None, 'Grade must be from 1 to 9.'

    def change(data):
      student = data['students'].get(student_id)
      if not student:
        return None, 'That student is not on this laptop.'
      if first is not None:
        student['firstName'] = first
      if initial is not None:
        student['surnameInitial'] = initial
      if grade is not None:
        student['grade'] = int(grade)
      record = data['classes'].get(student.get('classId')) or {}
      return self._public_student(student, record), None
    return self._mutate(change)

  def move_student(self, student_id, class_id):
    def move(data):
      student = data['students'].get(student_id)
      record = data['classes'].get(class_id)
      if not student or not record:
        return None, 'Choose a student and a class on this laptop.'
      count = sum(1 for other in data['students'].values()
                  if other.get('classId') == class_id and other['id'] != student_id)
      if count >= _MAX_STUDENTS:
        return None, 'That class is full.'
      student['classId'] = class_id
      return self._public_student(student, record), None
    return self._mutate(move)

  def remove_student(self, student_id):
    def remove(data):
      student = data['students'].pop(student_id, None)
      if not student:
        return None, 'That student is not on this laptop.'
      stale = [token for token, info in data['tokens'].items()
               if info.get('studentId') == student_id]
      for token in stale:
        data['tokens'].pop(token, None)
      return {'id': student_id}, None
    return self._mutate(remove)

  def reset_secret(self, student_id):
    def reset(data):
      student = data['students'].get(student_id)
      if not student:
        return None, 'That student is not on this laptop.'
      student['secretKind'] = ''
      student['secretSalt'] = ''
      student['secretHash'] = ''
      record = data['classes'].get(student['classId']) or {'grade': 1}
      return self._public_student(student, record), None
    return self._mutate(reset)

  def _set_secret(self, student, kind, secret):
    salt = secrets.token_hex(16)
    student['secretKind'] = kind
    student['secretSalt'] = salt
    student['secretHash'] = _hash_secret(secret, salt)

  def _check_secret(self, student, secret):
    salt = student.get('secretSalt') or ''
    digest = student.get('secretHash') or ''
    if not salt or not digest:
      return False
    got = _hash_secret(secret, salt)
    return hmac.compare_digest(got, digest)

  def _issue(self, data, student, record, device_id=''):
    device_id = str(device_id or '')[:80]
    if device_id:
      stale = [token for token, info in data['tokens'].items()
               if info.get('studentId') == student['id'] and
               info.get('deviceId') == device_id]
      for token in stale:
        data['tokens'].pop(token, None)
    token = secrets.token_urlsafe(24)
    now = int(time.time())
    data['tokens'][token] = {
        'studentId': student['id'],
        'issued': now,
        'lastSeen': now,
        'deviceId': device_id,
        'sid': 'n_' + secrets.token_hex(4),
    }
    return {
        'ok': True,
        'token': token,
        'student': {
            'id': student['id'],
            'classId': record['id'],
            'className': record['name'],
            'grade': int(student.get('grade') or record.get('grade') or 1),
            'displayName': display_name(student),
            'firstName': student['firstName'],
            'surnameInitial': student.get('surnameInitial') or '',
        },
        'progress': dict(student.get('progress') or {}),
    }

  def sign_in(self, class_id, student_id, picture=None, pin=None, device_id=''):
    def attempt(data):
      record = data['classes'].get(class_id)
      student = data['students'].get(student_id)
      if not record or not student or student.get('classId') != class_id:
        return {'ok': False, 'error': 'missing'}, None
      kind = required_kind(record)
      if kind == '':
        return self._issue(data, student, record, device_id), None
      provided = canonical_picture(picture) if kind == 'picture' else canonical_pin(pin if pin is not None else '')
      has = bool(student.get('secretHash')) and student.get('secretKind') == kind
      if not has:
        if not provided:
          return {
              'ok': False,
              'needsSecret': True,
              'secretKind': kind,
          }, None
        self._set_secret(student, kind, provided)
        return self._issue(data, student, record, device_id), None
      if not provided or not self._check_secret(student, provided):
        return {'ok': False, 'error': 'again', 'secretKind': kind}, None
      return self._issue(data, student, record, device_id), None
    result, _err = self._mutate(attempt)
    return result

  def sign_out(self, token):
    def drop(data):
      data['tokens'].pop(token, None)
      return {'ok': True}
    if not token:
      return {'ok': True}
    return self._mutate(drop)

  def end_session(self, student_id, session_id):
    def drop(data):
      student = data['students'].get(student_id)
      if not student:
        return None, 'That student is not on this laptop.'
      found = None
      for token, info in list(data['tokens'].items()):
        if info.get('studentId') != student_id:
          continue
        sid = info.get('sid') or ('s' + token[:8])
        if sid == session_id:
          found = token
          break
      if not found:
        return None, 'That laptop is already signed out.'
      data['tokens'].pop(found, None)
      return {'ok': True, 'id': session_id}, None
    return self._mutate(drop)

  def _student_for_token(self, data, token):
    info = data['tokens'].get(token or '')
    if not info:
      return None
    return data['students'].get(info.get('studentId'))

  def list_patterns(self, class_id):
    def read(data):
      if class_id not in data['classes']:
        return None
      rows = list((data.get('patterns') or {}).get(class_id) or [])
      rows.sort(key=lambda row: int(row.get('createdAt') or 0), reverse=True)
      return rows
    return self._view(read)

  def list_patterns_for_token(self, token):
    def read(data):
      student = self._student_for_token(data, token)
      if not student:
        return None
      class_id = student.get('classId')
      rows = list((data.get('patterns') or {}).get(class_id) or [])
      rows.sort(key=lambda row: int(row.get('createdAt') or 0), reverse=True)
      return rows
    return self._view(read)

  def add_pattern(self, token, pattern):
    if not isinstance(pattern, dict):
      return None, 'Pattern needs a map.'
    notes = ((pattern.get('map') or {}).get('notes')
             if isinstance(pattern.get('map'), dict) else None)
    if not isinstance(notes, list) or not notes or len(notes) > 24:
      return None, 'A pattern needs 1 to 24 fireflies.'

    def write(data):
      student = self._student_for_token(data, token)
      if not student:
        return None, 'sign-in'
      class_id = student.get('classId')
      if class_id not in data['classes']:
        return None, 'That class is not on this laptop.'
      board = data.setdefault('patterns', {}).setdefault(class_id, [])
      ident = str(pattern.get('id') or '')[:40]
      if not ident:
        ident = 'p' + secrets.token_hex(6)
      row = {
          'id': ident,
          'classId': class_id,
          'studentId': student['id'],
          'displayName': display_name(student),
          'prompt': str(pattern.get('prompt') or 'Firefly pattern')[:48],
          'answer': str(pattern.get('answer') or 'play')[:48],
          'map': pattern.get('map'),
          'createdAt': int(time.time()),
      }
      board[:] = [item for item in board if item.get('id') != ident]
      board.append(row)
      if len(board) > 40:
        del board[0:len(board) - 40]
      return row, None
    return self._mutate(write)

  # Bot Arena class tournament (Cycle 12): each child's latest submitted bot,
  # one per child, visible to classmates in the same class only.
  def _bot_rows(self, data, class_id):
    rows = list((data.get('bots') or {}).get(class_id) or [])
    rows.sort(key=lambda row: int(row.get('submittedAt') or 0), reverse=True)
    return rows

  def list_bots(self, class_id):
    def read(data):
      if class_id not in data['classes']:
        return None
      return self._bot_rows(data, class_id)
    return self._view(read)

  def list_bots_for_token(self, token):
    def read(data):
      student = self._student_for_token(data, token)
      if not student:
        return None
      return self._bot_rows(data, student.get('classId'))
    return self._view(read)

  def add_bot(self, token, bot):
    if not isinstance(bot, dict):
      return None, 'A bot needs a map.'
    code = str(bot.get('code') or '')
    if not code.strip():
      return None, 'A bot needs some code.'

    def write(data):
      student = self._student_for_token(data, token)
      if not student:
        return None, 'sign-in'
      class_id = student.get('classId')
      if class_id not in data['classes']:
        return None, 'That class is not on this laptop.'
      board = data.setdefault('bots', {}).setdefault(class_id, [])
      row = {
          'id': 'b_' + student['id'],
          'classId': class_id,
          'studentId': student['id'],
          'name': str(bot.get('name') or display_name(student))[:22],
          'code': code[:2000],
          'submittedAt': int(time.time() * 1000),
      }
      board[:] = [item for item in board if item.get('studentId') != student['id']]
      board.append(row)
      if len(board) > 60:
        del board[0:len(board) - 60]
      return row, None
    return self._mutate(write)

  # Thinka Quest Maze Maker (Cycle 17): each child's latest shared maze, one
  # per child, visible to classmates in the same class only. The browser
  # shares a maze only after it passes the level checker's rules
  # (appengine/maze3d/maker.js) and checks it again before anyone plays it;
  # here the shape is kept small and plain.
  def _maze_rows(self, data, class_id):
    rows = list((data.get('mazes') or {}).get(class_id) or [])
    rows.sort(key=lambda row: int(row.get('at') or 0), reverse=True)
    return rows

  def list_mazes(self, class_id):
    def read(data):
      if class_id not in data['classes']:
        return None
      return self._maze_rows(data, class_id)
    return self._view(read)

  def list_mazes_for_token(self, token):
    def read(data):
      student = self._student_for_token(data, token)
      if not student:
        return None
      return self._maze_rows(data, student.get('classId'))
    return self._view(read)

  def add_maze(self, token, maze):
    clean, err = clean_maze(maze)
    if err:
      return None, err

    def write(data):
      student = self._student_for_token(data, token)
      if not student:
        return None, 'sign-in'
      class_id = student.get('classId')
      if class_id not in data['classes']:
        return None, 'That class is not on this laptop.'
      board = data.setdefault('mazes', {}).setdefault(class_id, [])
      row = dict(clean)
      row['id'] = 'mz_' + student['id']
      row['studentId'] = student['id']
      row['author'] = display_name(student)[:24]
      row['at'] = int(time.time() * 1000)
      board[:] = [item for item in board if item.get('studentId') != student['id']]
      board.append(row)
      if len(board) > 60:
        del board[0:len(board) - 60]
      return row, None
    return self._mutate(write)

  def _touch(self, data, token):
    info = data['tokens'].get(token or '')
    if info:
      info['lastSeen'] = int(time.time())
    return info

  def progress_reset_at(self, data=None):
    # Counter bumped each time a teacher resets all student progress.
    if data is None:
      return self._view(lambda d: self.progress_reset_at(d))
    try:
      return int(data.get('progressResetAt') or 0)
    except (TypeError, ValueError):
      return 0

  def reset_all_progress(self):
    # Teacher reset: clear every student's saved progress.

    # Clears stars, scores, lessons, unlocks, rewards, launched carts and the
    # frozen showcase on each student, plus class patterns and the Arcade
    # plays / reports children left. Keeps classes, student names, grades,
    # secrets, sign-in sessions and the teacher code. Bumps progressResetAt so
    # student laptops drop their old local copies instead of uploading them.

    def change(data):
      students = 0
      for student in (data.get('students') or {}).values():
        if student.get('progress') or student.get('showcase'):
          students += 1
        student['progress'] = {}
        student.pop('showcase', None)
      for record in (data.get('classes') or {}).values():
        record.pop('unlocks', None)
        arcade = record.get('arcade')
        if isinstance(arcade, dict):
          for key in ('plays', 'minis', 'players', 'reports'):
            arcade.pop(key, None)
      data['patterns'] = {}
      data['mazes'] = {}
      # Milliseconds, always increasing, so the marker stays newer than any
      # marker a laptop saw even if the roster is restored from a backup.
      now_ms = int(time.time() * 1000)
      reset_at = max(self.progress_reset_at(data) + 1, now_ms)
      data['progressResetAt'] = reset_at
      data['progressResetTime'] = int(time.time())
      return {'ok': True, 'progressResetAt': reset_at, 'students': students,
              'classes': len(data.get('classes') or {})}
    return self._mutate(change)

  def _student_reset_at(self, student):
    try:
      return int((student or {}).get('progressResetAt') or 0)
    except (TypeError, ValueError):
      return 0

  def student_reset_at_for_token(self, token):
    def read(data):
      return self._student_reset_at(self._student_for_token(data, token))
    return self._view(read)

  def reset_student_progress(self, student_id, lesson):
    """Teacher reset for ONE child: one lesson (t1wN) or everything ('all').

    One lesson clears every saved key for that week (lesson flags, metrics,
    resume point, bonus, teacher unlocks) and the live line if it was on
    that week. 'all' clears the child's whole progress and showcase. Names,
    class, grade, secret and sign-in stay. Bumps the child's own reset
    marker so that child's laptop drops its old local copy and unsent saves.
    """
    lesson = str(lesson or '')
    week = 0
    if lesson != 'all':
      matched = re.match(r'^t1w([1-9])$', lesson)
      if not matched:
        return None, 'Pick a lesson to reset.'
      week = int(matched.group(1))

    def change(data):
      student = data['students'].get(student_id)
      if not student:
        return None, 'That child is not on this laptop.'
      progress = student.setdefault('progress', {})
      cleared = 0
      if week:
        for key in list(progress.keys()):
          if lesson_key_of(key, week):
            progress.pop(key, None)
            cleared += 1
        live = parse_metric(progress.get('thinkaLive'))
        if isinstance(live, dict) and int(live.get('week') or 0) == week:
          progress.pop('thinkaLive', None)
          cleared += 1
      else:
        cleared = len(progress)
        student['progress'] = {}
        student.pop('showcase', None)
      now_ms = int(time.time() * 1000)
      marker = max(self._student_reset_at(student) + 1, now_ms)
      student['progressResetAt'] = marker
      student['updated'] = int(time.time())
      return {'ok': True, 'studentId': student_id, 'lesson': lesson, 'cleared': cleared,
              'studentResetAt': marker}, None
    return self._mutate(change)

  def _reset_pending(self, data, token):
    # True when a teacher reset happened since this session last loaded progress.
    info = data['tokens'].get(token or '')
    if not info:
      return False
    try:
      seen = int(info.get('progressResetSeen') or 0)
    except (TypeError, ValueError):
      seen = 0
    if seen < self.progress_reset_at(data):
      return True
    # The Teacher reset this one child (a lesson, or all) since this session
    # last loaded progress.
    student = data['students'].get(info.get('studentId') or '')
    try:
      seen_mine = int(info.get('studentResetSeen') or 0)
    except (TypeError, ValueError):
      seen_mine = 0
    return seen_mine < self._student_reset_at(student)

  def get_progress(self, token):
    def read(data):
      student = self._student_for_token(data, token)
      if not student:
        return None
      self._touch(data, token)
      data['tokens'][token]['progressResetSeen'] = self.progress_reset_at(data)
      data['tokens'][token]['studentResetSeen'] = self._student_reset_at(student)
      return dict(student.get('progress') or {})
    return self._mutate(read)

  def put_progress(self, token, changes):
    if not isinstance(changes, dict):
      return None, 'Progress needs a list of keys.'

    def write(data):
      student = self._student_for_token(data, token)
      if not student:
        return None, 'sign-in'
      if self._reset_pending(data, token):
        # A teacher reset all progress after this laptop last loaded it.
        # Old saves from that laptop must not come back.
        return {'ok': True, 'saved': 0, 'stale': True,
                'progressResetAt': self.progress_reset_at(data),
                'studentResetAt': self._student_reset_at(student)}, None
      progress = student.setdefault('progress', {})
      saved = 0
      for key, value in changes.items():
        if not progress_key_ok(key):
          continue
        if value is None:
          if key in progress:
            progress.pop(key, None)
            saved += 1
          continue
        if not isinstance(value, str):
          value = str(value)
        if len(value) > _MAX_VALUE:
          return None, 'One save is too big.'
        progress[key] = value
        saved += 1
        if len(progress) > _MAX_KEYS:
          return None, 'Too many saved keys.'
      student['updated'] = int(time.time())
      return {'ok': True, 'saved': saved}, None
    return self._mutate(write)

  def list_puzzles(self, token, lesson_id):
    lesson = str(lesson_id or 't1w1')
    if not lesson.replace('_', '').isalnum():
      lesson = 't1w1'
    key = 'thinkaBonusMake_' + lesson

    def read(data):
      student = self._student_for_token(data, token)
      if not student:
        return None
      class_id = student.get('classId')
      puzzles = []
      for other in data['students'].values():
        if other.get('classId') != class_id:
          continue
        raw = (other.get('progress') or {}).get(key)
        if not raw:
          continue
        try:
          items = json.loads(raw)
        except (TypeError, ValueError):
          continue
        if not isinstance(items, list):
          continue
        for item in items:
          if not isinstance(item, dict):
            continue
          prompt = str(item.get('prompt') or '')[:48]
          answer = str(item.get('answer') or '')[:48]
          if not prompt and not answer:
            continue
          puzzles.append({
              'prompt': prompt,
              'answer': answer,
              'from': str(other.get('firstName') or 'Friend')[:24],
              'mine': other.get('id') == student.get('id'),
          })
      return puzzles[-24:]
    return self._view(read)

  def report(self, class_id, catalog):
    def read(data):
      record = data['classes'].get(class_id)
      if not record:
        return None
      games = []
      for game in catalog.get('games') or []:
        _done, total = game_done({}, game)
        games.append({'id': game['id'], 'label': game['label'], 'total': total})
      lessons = []
      for lesson in catalog.get('lessons') or []:
        lessons.append({
            'id': lesson['id'],
            'label': lesson['label'],
            'parts': [part['id'] for part in lesson.get('parts') or []],
        })
      students = []
      week_now = int((record.get('today') or {}).get('week') or 1)
      for student in data['students'].values():
        if student.get('classId') != class_id:
          continue
        progress = student.get('progress') or {}
        extras = extra_games(progress, catalog)
        game_cells = {}
        for game in catalog.get('games') or []:
          done, _total = game_done(progress, game)
          game_cells[game['id']] = done
        lesson_cells = {}
        metrics = {}
        for lesson in catalog.get('lessons') or []:
          flags = lesson_flags(progress, lesson, record['grade'])
          for part_id, flag in flags.items():
            lesson_cells[lesson['id'] + '_' + part_id] = bool(flag)
          metrics[lesson['id']] = lesson_metrics(progress, lesson)
        live = dict(live_status(progress))
        raw_live = parse_metric(progress.get('thinkaLive'))
        if isinstance(raw_live, dict):
          # The exact step for the Teacher's student panel (lessons/player.js).
          live['stepLabel'] = str(raw_live.get('label') or '')[:60]
          live['answers'] = str(raw_live.get('answers') or '')[:240]
          live['sceneIndex'] = int(raw_live.get('sceneIndex') or 0)
          live['sceneTotal'] = int(raw_live.get('sceneTotal') or 0)
          live['level'] = str(raw_live.get('level') or '')[:60]
        resume = {}
        started = []
        for wk in range(1, LESSON_WEEKS + 1):
          spot = resume_of(progress, wk)
          if spot:
            resume[str(wk)] = spot
          if any(lesson_key_of(key, wk) for key in progress):
            started.append(wk)
        sessions = self._active_sessions(data, student['id'])
        if sessions and (live.get('status') or 'away') == 'away':
          live = dict(live)
          live['status'] = 'working'
          live['label'] = 'Signed in'
        keys = parse_metric(progress.get('thinkaMetric_keys')) or {}
        rewards = reward_summary(progress)
        cart = parse_metric(progress.get('thinkaCart_t1')) or {}
        cat = parse_metric(progress.get('thinkaCat_t1')) or {}
        best = parse_metric(progress.get('thinkaBest_bench')) or {}
        piece = parse_metric(progress.get('thinkaShowcase_t1')) or None
        tower = parse_metric(progress.get('thinkaTower_t1')) or {}
        arcade = record.get('arcade') or {}
        sid = student['id']
        students.append({
            'id': student['id'],
            'firstName': student['firstName'],
            'surnameInitial': student.get('surnameInitial') or '',
            'displayName': display_name(student),
            'grade': int(student.get('grade') or record.get('grade') or 1),
            'games': game_cells,
            'lessons': lesson_cells,
            'metrics': metrics,
            'live': live,
            'resume': resume,
            'lessonsStarted': started,
            'bonusRounds': rewards['bonusRounds'],
            'rewards': rewards,
            'sessions': sessions,
            'duplicate': len(sessions) > 1,
            'keys': {
                'wpm': keys.get('wpm') or '',
                'accuracy': keys.get('accuracyPct') or keys.get('accuracy') or '',
            },
            'cart': cart,
            'cat': cat,
            'bestScore': best.get('score') or 0,
            'showName': str(progress.get('thinkaPref_showName') or '') == '1',
            'boardsHidden': bool(student.get('boardsHidden')),
            'showcase': piece if isinstance(piece, dict) else None,
            'towerLamps': sum(1 for lamp in (tower.get('lamps') or []) if lamp),
            'extraGames': extras,
            'gamePoints': sum(row['points'] for row in extras),
            'quest': quest_summary(progress),
            'hubOpen': hub_open_reason(progress, record, student, week_now),
            'hubPass': hub_pass_on(record, student, week_now),
            'arcade': {
                'plays': int((arcade.get('plays') or {}).get(sid) or 0),
                'minis': int((arcade.get('minis') or {}).get(sid) or 0),
                'reports': len((arcade.get('reports') or {}).get(sid) or []),
                'hidden': sid in (arcade.get('hidden') or []),
            },
        })
      rank = {'needs_help': 0, 'working': 1, 'bonus': 2, 'done': 3, 'away': 4}
      students.sort(key=lambda row: (
          rank.get((row.get('live') or {}).get('status'), 9),
          row['firstName'].lower(),
          row['id']))
      summary = {'done': 0, 'working': 0, 'needsHelp': 0, 'away': 0, 'bonus': 0}
      for row in students:
        status = (row.get('live') or {}).get('status') or 'away'
        if status == 'needs_help':
          summary['needsHelp'] += 1
        elif status in summary:
          summary[status] += 1
        else:
          summary['away'] += 1
      passes = record.get('passes') or {}
      launched = self._launched_count(data, class_id)
      swap = record.get('playswap') or {}
      return {
          'class': self._public_class(record, len(students)),
          'launchedGames': launched,
          'playswapReady': launched >= PLAYSWAP_MIN or bool(swap.get('on')),
          'passAll': bool(passes.get('all')) and int(passes.get('week') or 0) == week_now,
          'games': games,
          'lessons': lessons,
          'students': students,
          'liveSummary': summary,
      }
    return self._view(read)

  def get_today(self, class_id):
    def read(data):
      record = data['classes'].get(class_id)
      if not record:
        return False
      return record.get('today')
    return self._view(read)

  def today_for_token(self, token):
    def read(data):
      student = self._student_for_token(data, token)
      if not student:
        return None
      self._touch(data, token)
      record = data['classes'].get(student.get('classId')) or {}
      swap = record.get('playswap') or {}
      week_now = int((record.get('today') or {}).get('week') or 1)
      return {
          'classId': record.get('id'),
          'grade': int(student.get('grade') or record.get('grade') or 1),
          'today': record.get('today'),
          'openWeeks': open_weeks_of(record),
          'questSections': quest_sections_of(record),
          'hubPass': hub_pass_on(record, student, week_now),
          'progressResetAt': self.progress_reset_at(data),
          'studentResetAt': self._student_reset_at(student),
          'playswap': {'on': bool(swap.get('on')), 'round': int(swap.get('round') or 0),
                       'ready': self._launched_count(data, record.get('id')) >= PLAYSWAP_MIN},
      }
    return self._mutate(read)

  def set_today(self, class_id, fields):
    def change(data):
      record = data['classes'].get(class_id)
      if not record:
        return None, 'That class is not on this laptop.'
      today = dict(record.get('today') or {})
      today.update(fields or {})
      today.setdefault('term', 1)
      today.setdefault('week', 1)
      today.setdefault('part', 'hook')
      today.setdefault('paused', False)
      today.setdefault('muted', False)
      today['startedAt'] = int(today.get('startedAt') or time.time())
      today['partStartedAt'] = int(time.time())
      record['today'] = today
      taught = record.setdefault('taught', {'t1': []})
      weeks = taught.setdefault('t1', [])
      week = int(today.get('week') or 1)
      if week not in weeks:
        weeks.append(week)
      # Starting a week's lesson opens that week to the class.
      record['openWeeks'] = clean_open_weeks(open_weeks_of(record) + [week]) or [1]
      return today, None
    return self._mutate(change)

  def get_open_weeks(self, class_id):
    def read(data):
      record = data['classes'].get(class_id)
      if not record:
        return None
      return open_weeks_of(record)
    return self._view(read)

  def set_open_weeks(self, class_id, weeks):
    cleaned = clean_open_weeks(weeks)
    if cleaned is None:
      return None, 'Send the open weeks as a list, like [1, 2].'

    def change(data):
      record = data['classes'].get(class_id)
      if not record:
        return None, 'That class is not on this laptop.'
      record['openWeeks'] = cleaned
      return list(cleaned), None
    return self._mutate(change)

  def get_quest_sections(self, class_id):
    def read(data):
      record = data['classes'].get(class_id)
      if not record:
        return False
      return quest_sections_of(record)
    return self._view(read)

  def set_quest_sections(self, class_id, sections):
    cleaned = clean_quest_sections(sections)
    if cleaned is None:
      return None, 'Send the open sections as a list, like ["karoo"].'

    def change(data):
      record = data['classes'].get(class_id)
      if not record:
        return None, 'That class is not on this laptop.'
      record['questSections'] = cleaned
      return list(cleaned), None
    return self._mutate(change)

  def open_weeks_for_token(self, token):
    def read(data):
      student = self._student_for_token(data, token)
      if not student:
        return None
      return open_weeks_of(data['classes'].get(student.get('classId')))
    return self._view(read)

  def control(self, class_id, action, extra=None):
    extra = extra or {}
    action = str(action or '')

    def change(data):
      record = data['classes'].get(class_id)
      if not record:
        return None, 'That class is not on this laptop.'
      today = dict(record.get('today') or {
          'term': 1, 'week': 1, 'part': 'hook', 'paused': True,
          'startedAt': int(time.time()),
      })
      if action == 'pause':
        today['paused'] = True
      elif action == 'resume':
        today['paused'] = False
      elif action == 'next':
        order = ['hook', 'explainer', 'exercise', 'share']
        part = today.get('part') or 'hook'
        if part in order and order.index(part) < len(order) - 1:
          today['part'] = order[order.index(part) + 1]
        today['partStartedAt'] = int(time.time())
        today['paused'] = today['part'] == 'hook'
      elif action == 'unlock':
        unlocks = record.setdefault('unlocks', {})
        key = extra.get('key') or 'lesson'
        unlocks[key] = extra.get('studentId') or 'all'
        sid = extra.get('studentId')
        students = data['students'].values()
        for student in students:
          if student.get('classId') != class_id:
            continue
          if sid and student.get('id') != sid:
            continue
          progress = student.setdefault('progress', {})
          progress[str(key) + '_teacherUnlock'] = '1'
      elif action == 'end':
        today = None
        stale = [token for token, info in data['tokens'].items()
                 if (data['students'].get(info.get('studentId')) or {}).get('classId') == class_id]
        for token in stale:
          data['tokens'].pop(token, None)
      else:
        return None, 'Unknown class control.'
      record['today'] = today
      return {'today': today, 'action': action}, None
    return self._mutate(change)

  def export_csv(self, catalog, class_id=None):
    def read(data):
      classes = []
      for record in data['classes'].values():
        if class_id and record['id'] != class_id:
          continue
        classes.append(record)
      classes.sort(key=lambda record: record['name'].lower())
      games = catalog.get('games') or []
      lessons = catalog.get('lessons') or []
      header = ['class', 'grade', 'firstName', 'surnameInitial']
      for game in games:
        header.append(game['id'])
      # Thinka Quest (Cycle 17): stars and each section's levels done.
      quest_sections = quest_progress().get('sections') or []
      header.append('quest_stars')
      for sec in quest_sections:
        header.append('quest_' + str(sec.get('id')))
      for lesson in lessons:
        for part in lesson.get('parts') or []:
          header.append(lesson['id'] + '_' + part['id'])
      for lesson in lessons:
        prefix = lesson['id']
        header.extend([
            prefix + '_stars',
            prefix + '_accuracy',
            prefix + '_attempts',
            prefix + '_timeSec',
            prefix + '_needsHelp',
        ])
      header.extend(['keys_wpm', 'keys_accuracy'])
      for lesson in lessons:
        header.append(lesson['id'] + '_bonusRounds')
        header.append(lesson['id'] + '_bonusXp')
      header.extend([
          'w1_explainer', 'w1_exercise', 'w1_stars', 'w1_accuracy',
          'w1_attempts', 'w1_timeSec', 'w1_needsHelp',
      ])
      header.append('t1w1_score_best')
      lines = [','.join(header)]
      for record in classes:
        students = [student for student in data['students'].values()
                    if student.get('classId') == record['id']]
        students.sort(key=lambda student: student['firstName'].lower())
        for student in students:
          progress = student.get('progress') or {}
          cells = [
              record['name'],
              record['grade'],
              student['firstName'],
              student.get('surnameInitial') or '',
          ]
          for game in games:
            done, total = game_done(progress, game)
            cells.append('%d/%d' % (done, total))
          quest = quest_summary(progress)
          cells.append(quest['stars'] if quest['stars'] else '')
          by_section = {row['id']: row for row in quest['sections']}
          for sec in quest_sections:
            row = by_section.get(sec.get('id')) or {'done': 0, 'total': len(sec.get('levels') or [])}
            cells.append('%d/%d' % (row['done'], row['total']))
          flags = {}
          for lesson in lessons:
            got = lesson_flags(progress, lesson, record['grade'])
            for part_id, flag in got.items():
              flags[lesson['id'] + '_' + part_id] = 'yes' if flag else ''
          for lesson in lessons:
            for part in lesson.get('parts') or []:
              cells.append(flags.get(lesson['id'] + '_' + part['id'], ''))
          for lesson in lessons:
            metric = lesson_metrics(progress, lesson)
            cells.append(metric['stars'] if metric['stars'] else '')
            cells.append(metric['accuracy'] if metric['accuracy'] != '' else '')
            cells.append(metric['attempts'] if metric['attempts'] else '')
            cells.append(metric['timeSec'] if metric['timeSec'] else '')
            cells.append('yes' if metric['needsHelp'] else '')
          keys = parse_metric(progress.get('thinkaMetric_keys')) or {}
          cells.append(keys.get('wpm') if keys.get('wpm') not in (None, '') else '')
          accuracy = keys.get('accuracyPct')
          if accuracy in (None, ''):
            accuracy = keys.get('accuracy')
          cells.append(accuracy if accuracy not in (None, '') else '')
          for lesson in lessons:
            bonus = parse_metric(progress.get('thinkaBonus_' + lesson['id'])) or {}
            if not bonus:
              week = lesson_week_number(lesson.get('id') or '')
              if week:
                bonus = parse_metric(progress.get('thinkaBonus_t1w%d' % week)) or {}
            cells.append(bonus.get('rounds') if bonus.get('rounds') not in (None, '', 0) else '')
            cells.append(bonus.get('xp') if bonus.get('xp') not in (None, '', 0) else '')
          legacy = {'id': 't1w5', 'parts': [
              {'id': 'explainer', 'key': 'thinkaLesson_t1w5_explainer'},
              {'id': 'exercise', 'key': 'thinkaLesson_t1w5_exercise'},
          ], 'exerciseTrack': 'maze3d', 'exerciseIds': [10, 11, 12],
              'exerciseLevels': {'foundation': 1, 'intermediate': 2, 'senior': 3}}
          flags = lesson_flags(progress, legacy, record['grade'])
          metric = lesson_metrics(progress, legacy)
          cells.append('yes' if flags.get('explainer') else '')
          cells.append('yes' if flags.get('exercise') else '')
          cells.append(metric['stars'] if metric['stars'] else '')
          cells.append(metric['accuracy'] if metric['accuracy'] != '' else '')
          cells.append(metric['attempts'] if metric['attempts'] else '')
          cells.append(metric['timeSec'] if metric['timeSec'] else '')
          cells.append('yes' if metric['needsHelp'] else '')
          best = parse_metric(progress.get('thinkaBest_bench')) or {}
          cells.append(best.get('score') if best.get('score') not in (None, '', 0) else '')
          lines.append(','.join(csv_cell(cell) for cell in cells))
      return '\ufeff' + '\n'.join(lines) + '\n'
    return self._view(read)


  def set_pass(self, class_id, fields):
    """Games pass from the live board: one child, or everyone, for this week."""
    fields = fields or {}

    def change(data):
      record = data['classes'].get(class_id)
      if not record:
        return None, 'That class is not on this laptop.'
      week = int((record.get('today') or {}).get('week') or 1)
      passes = record.get('passes') or {}
      if int(passes.get('week') or 0) != week:
        passes = {'week': week, 'all': False, 'students': []}
      passes = {'week': week, 'all': bool(passes.get('all')),
                'students': list(passes.get('students') or [])}
      on = fields.get('on') is not False
      sid = fields.get('studentId') or ''
      if sid:
        student = data['students'].get(sid)
        if not student or student.get('classId') != class_id:
          return None, 'That child is not in this class.'
        if on and sid not in passes['students']:
          passes['students'].append(sid)
        if not on:
          passes['students'] = [x for x in passes['students'] if x != sid]
      elif 'all' in fields:
        passes['all'] = bool(fields.get('all'))
        if not passes['all']:
          passes['students'] = []
      else:
        return None, 'Pick a child, or everyone.'
      record['passes'] = passes
      return passes, None
    return self._mutate(change)

  def leaderboard(self, catalog, class_id=None):
    """Per-grade boards from lesson points, bonus points and extra games."""
    def read(data):
      if class_id and class_id not in data['classes']:
        return None
      rows = []
      for student in data['students'].values():
        record = data['classes'].get(student.get('classId'))
        if not record or (class_id and record.get('id') != class_id):
          continue
        progress = student.get('progress') or {}
        rewards = reward_summary(progress)
        extras = extra_games(progress, catalog)
        grade = int(student.get('grade') or record.get('grade') or 1)
        named = board_name_ok((record.get('boards') or {}).get('mode') or 'teams', grade,
                              str(progress.get('thinkaPref_showName') or '') == '1',
                              bool(student.get('boardsHidden')))
        rows.append({
            'id': student['id'],
            'grade': grade,
            'points': int(rewards['points']) + sum(row['points'] for row in extras),
            'stars': sum(row['stars'] for row in extras),
            'trophies': sum(1 for row in extras if row['trophy']),
            'badges': len(rewards['badges']),
            'name': display_name(student) if named else '',
        })
      return {'grades': build_boards(rows)}
    return self._view(read)

  def get_teams(self, class_id):
    def read(data):
      record = data['classes'].get(class_id)
      if not record:
        return None
      teams = record.get('teams') or {'lanes': team_lanes(), 'raceOut': []}
      return teams
    return self._view(read)

  def set_teams(self, class_id, fields):
    def change(data):
      record = data['classes'].get(class_id)
      if not record:
        return None, 'That class is not on this laptop.'
      members = [student for student in data['students'].values()
                 if student.get('classId') == class_id]
      if fields.get('auto'):
        lanes = team_lanes()
        ordered = sorted(members, key=lambda row: (int(row.get('grade') or 1), row['firstName']))
        index = 0
        for student in ordered:
          lanes[index % 4]['members'].append(student['id'])
          index += 1
        record['teams'] = {'lanes': lanes, 'raceOut': list((record.get('teams') or {}).get('raceOut') or [])}
        return record['teams'], None
      lanes = fields.get('lanes') or (record.get('teams') or {}).get('lanes') or team_lanes()
      race_out = fields.get('raceOut')
      if race_out is None:
        race_out = list((record.get('teams') or {}).get('raceOut') or [])
      record['teams'] = {'lanes': lanes, 'raceOut': race_out}
      return record['teams'], None
    return self._mutate(change)

  def get_boards(self, class_id):
    def read(data):
      record = data['classes'].get(class_id)
      if not record:
        return None
      boards = record.get('boards') or {'mode': 'teams'}
      hidden = {}
      for student in data['students'].values():
        if student.get('classId') == class_id and student.get('boardsHidden'):
          hidden[student['id']] = True
      boards = dict(boards)
      boards['hidden'] = hidden
      return boards
    return self._view(read)

  def set_boards(self, class_id, fields):
    def change(data):
      record = data['classes'].get(class_id)
      if not record:
        return None, 'That class is not on this laptop.'
      mode = str(fields.get('mode') or 'teams')
      if mode not in ('off', 'teams', 'names'):
        return None, 'Pick Off, Teams, or Teams and names.'
      record['boards'] = {'mode': mode}
      hide_id = fields.get('hide')
      show_id = fields.get('show')
      if hide_id and hide_id in data['students']:
        data['students'][hide_id]['boardsHidden'] = True
      if show_id and show_id in data['students']:
        data['students'][show_id]['boardsHidden'] = False
      hidden = {}
      for student in data['students'].values():
        if student.get('classId') == class_id and student.get('boardsHidden'):
          hidden[student['id']] = True
      return {'mode': mode, 'hidden': hidden}, None
    return self._mutate(change)

  def projector(self, class_id):
    report = self.report(class_id, {'games': [], 'lessons': []})
    if report is None:
      return None
    teams = self.get_teams(class_id) or {'lanes': team_lanes()}
    boards = self.get_boards(class_id) or {'mode': 'teams'}
    students = {row['id']: row for row in report.get('students') or []}
    lanes = []
    tickets = 0
    machines = []
    for lane in teams.get('lanes') or []:
      total = 0
      names = []
      for sid in lane.get('members') or []:
        row = students.get(sid) or {}
        total += int(row.get('bestScore') or 0)
        exercise = ((row.get('metrics') or {}).get('t1w1') or {}).get('exercise') or {}
        meta = exercise.get('meta') or {}
        tickets += int(meta.get('tickets') or 0)
        machine = (row.get('cart') or {}).get('machine')
        if machine:
          machines.append({
              'kind': machine.get('kind') or '',
              'cost': machine.get('cost') or 0,
              'name': row.get('firstName') if (
                  boards.get('mode') == 'names' and row.get('showName') and
                  not row.get('boardsHidden') and int(row.get('grade') or 0) >= 7) else '',
          })
        if (boards.get('mode') == 'names' and row.get('showName') and
            not row.get('boardsHidden') and int(row.get('grade') or 0) >= 7):
          names.append(row.get('displayName') or row.get('firstName'))
      lanes.append({
          'id': lane.get('id'),
          'name': lane.get('name'),
          'score': total,
          'count': len(lane.get('members') or []),
          'names': names[:5],
      })
    return {
        'week': 1,
        'view': 'shift',
        'mode': boards.get('mode') or 'teams',
        'tickets': tickets,
        'lanes': lanes,
        'machines': machines,
        'className': (report.get('class') or {}).get('name') or '',
    }

  # -------------------------------------------------------------------------
  # Week 8: the class Arcade, Play-Swap and the frozen showcase.

  def _arcade_owners(self, data, class_id):
    record = data['classes'].get(class_id) or {}
    hidden = set((record.get('arcade') or {}).get('hidden') or [])
    owners = []
    for student in sorted(data['students'].values(), key=lambda row: row['id']):
      if student.get('classId') != class_id or student['id'] in hidden:
        continue
      cart = parse_metric((student.get('progress') or {}).get('thinkaCart_t1'))
      if cart_launched(cart):
        grade = int(student.get('grade') or record.get('grade') or 1)
        owners.append({'id': student['id'], 'grade': grade, 'easy': grade <= 6, 'cart': cart})
    return owners

  def _arcade_players(self, data, class_id):
    record = data['classes'].get(class_id) or {}
    offsets = ((record.get('playswap') or {}).get('offsets') or {})
    players = []
    for student in sorted(data['students'].values(), key=lambda row: row['id']):
      if student.get('classId') != class_id:
        continue
      players.append({'id': student['id'], 'grade': int(student.get('grade') or record.get('grade') or 1),
                      'offset': int(offsets.get(student['id']) or 0)})
    return players

  def _owner_label(self, student, record):
    grade = int(student.get('grade') or record.get('grade') or 1)
    progress = student.get('progress') or {}
    if str(progress.get('thinkaPref_showName') or '') == '1' and not student.get('boardsHidden'):
      return display_name(student)
    return 'A Studio Crew dev' if grade >= 7 else 'An Arcade Crew dev'

  def _launched_count(self, data, class_id):
    """Children in the class who launched a game (hidden carts count too)."""
    count = 0
    for student in data['students'].values():
      if student.get('classId') != class_id:
        continue
      if cart_launched(parse_metric((student.get('progress') or {}).get('thinkaCart_t1'))):
        count += 1
    return count

  def _pairs(self, data, class_id):
    record = data['classes'].get(class_id) or {}
    swap = record.get('playswap') or {}
    owners = self._arcade_owners(data, class_id)
    players = self._arcade_players(data, class_id)
    return owners, playswap_pairs(owners, players, int(swap.get('round') or 0))

  def playswap(self, class_id, action):
    action = str(action or '')

    def change(data):
      record = data['classes'].get(class_id)
      if not record:
        return None, 'That class is not on this laptop.'
      swap = dict(record.get('playswap') or {'on': False, 'round': 0, 'offsets': {}})
      if action == 'start':
        if len(self._arcade_owners(data, class_id)) < PLAYSWAP_MIN:
          return None, 'Play-Swap opens once %d children have launched a game.' % PLAYSWAP_MIN
        swap = {'on': True, 'round': 0, 'offsets': {}, 'startedAt': int(time.time())}
      elif action == 'next':
        if not swap.get('on'):
          return None, 'Start Play-Swap first.'
        swap['round'] = int(swap.get('round') or 0) + 1
        swap['offsets'] = {}
      elif action == 'stop':
        swap['on'] = False
      else:
        return None, 'Pick start, next or stop.'
      record['playswap'] = swap
      owners, pairs = self._pairs(data, class_id)
      return {'on': bool(swap.get('on')), 'round': int(swap.get('round') or 0), 'carts': len(owners),
              'pairs': pairs}, None
    return self._mutate(change)

  def arcade(self, class_id):
    def read(data):
      record = data['classes'].get(class_id)
      if not record:
        return None
      arcade = record.get('arcade') or {}
      swap = record.get('playswap') or {}
      owners, pairs = self._pairs(data, class_id)
      by_id = {row['id']: row for row in owners}
      students = {sid: st for sid, st in data['students'].items() if st.get('classId') == class_id}
      carts = []
      hidden = arcade.get('hidden') or []
      for student in sorted(students.values(), key=lambda row: row['firstName'].lower()):
        cart = parse_metric((student.get('progress') or {}).get('thinkaCart_t1')) or {}
        if not cart_launched(cart):
          continue
        sid = student['id']
        snap = cart.get('snapshot') if isinstance(cart.get('snapshot'), dict) else {}
        carts.append({
            'ownerId': sid,
            'displayName': display_name(student),
            'grade': int(student.get('grade') or record.get('grade') or 1),
            'title': str(cart.get('title') or 'My game')[:40],
            'theme': cart.get('theme') or 'karoo-dusk',
            'snapshot': snap.get('img') or '',
            'launchedAt': int(cart.get('launchedAt') or 0),
            'plays': int((arcade.get('plays') or {}).get(sid) or 0),
            'minis': int((arcade.get('minis') or {}).get(sid) or 0),
            'reports': list((arcade.get('reports') or {}).get(sid) or [])[-6:],
            'hidden': sid in hidden,
            'easy': sid in by_id and by_id[sid]['easy'],
        })
      rows = []
      for pid, oid in pairs.items():
        player = students.get(pid) or {}
        owner = students.get(oid) or {}
        cart = (by_id.get(oid) or {}).get('cart') or {}
        rows.append({'playerId': pid, 'player': display_name(player), 'ownerId': oid or '',
                     'owner': display_name(owner) if owner else '', 'title': str(cart.get('title') or '')[:40]})
      rows.sort(key=lambda row: row['player'].lower())
      waiting = [display_name(st) for st in students.values()
                 if not cart_launched(parse_metric((st.get('progress') or {}).get('thinkaCart_t1')))
                 and int(st.get('grade') or 1) >= 4]
      launched = len(carts)
      return {'playswap': {'on': bool(swap.get('on')), 'round': int(swap.get('round') or 0),
                           'ready': launched >= PLAYSWAP_MIN, 'min': PLAYSWAP_MIN},
              'launchedGames': launched,
              'carts': carts, 'pairs': rows, 'notLaunched': sorted(waiting)}
    return self._view(read)

  def set_arcade(self, class_id, fields):
    def change(data):
      record = data['classes'].get(class_id)
      if not record:
        return None, 'That class is not on this laptop.'
      arcade = record.setdefault('arcade', {})
      hidden = arcade.setdefault('hidden', [])
      hide_id = fields.get('hide')
      show_id = fields.get('show')
      if hide_id and hide_id not in hidden:
        hidden.append(hide_id)
      if show_id and show_id in hidden:
        hidden.remove(show_id)
      helpful = fields.get('helpful')
      if helpful:
        for rows in (arcade.get('reports') or {}).values():
          for row in rows:
            if row.get('id') == helpful:
              row['helpful'] = True
      return {'hidden': list(hidden)}, None
    return self._mutate(change)

  def playswap_for_token(self, token, swap_now=False):
    def change(data):
      student = self._student_for_token(data, token)
      if not student:
        return None, 'sign-in'
      self._touch(data, token)
      class_id = student.get('classId')
      record = data['classes'].get(class_id) or {}
      swap = record.get('playswap') or {}
      if swap_now and swap.get('on'):
        offsets = swap.setdefault('offsets', {})
        offsets[student['id']] = int(offsets.get(student['id']) or 0) + 1
        record['playswap'] = swap
      owners, pairs = self._pairs(data, class_id)
      oid = pairs.get(student['id'])
      out = {'on': bool(swap.get('on')), 'round': int(swap.get('round') or 0), 'carts': len(owners),
             'grade': int(student.get('grade') or record.get('grade') or 1), 'ownerId': '', 'cart': None}
      if oid and oid != student['id']:
        owner = data['students'].get(oid) or {}
        row = [o for o in owners if o['id'] == oid][0]
        cart = dict(row['cart'])
        cart.pop('docs', None)
        cart.pop('project', None)
        out.update({'ownerId': oid, 'owner': self._owner_label(owner, record), 'easy': row['easy'],
                    'ownerGrade': row['grade'], 'cart': cart})
      return out, None
    return self._mutate(change)

  def cart_play(self, token, owner_id):
    def change(data):
      student = self._student_for_token(data, token)
      if not student:
        return None, 'sign-in'
      owner = data['students'].get(owner_id or '')
      if not owner or owner.get('classId') != student.get('classId'):
        return None, 'That game is not in this class.'
      if owner_id == student['id']:
        return None, 'Play a classmate\'s game.'
      record = data['classes'].get(student.get('classId')) or {}
      arcade = record.setdefault('arcade', {})
      seen = arcade.setdefault('players', {}).setdefault(owner_id, [])
      if student['id'] not in seen:
        seen.append(student['id'])
        plays = arcade.setdefault('plays', {})
        plays[owner_id] = int(plays.get(owner_id) or 0) + 1
        if int(student.get('grade') or 0) <= 3:
          minis = arcade.setdefault('minis', {})
          minis[owner_id] = int(minis.get(owner_id) or 0) + 1
      return {'plays': int((arcade.get('plays') or {}).get(owner_id) or 0)}, None
    return self._mutate(change)

  def cart_report(self, token, owner_id, report):
    if not isinstance(report, dict):
      return None, 'A report needs a map.'
    kind = 'bug' if report.get('kind') == 'bug' else 'kind'
    chip = str(report.get('chip') or '')
    row = {'kind': kind, 'at': int(time.time())}
    if kind == 'kind':
      if chip not in _REPORT_CHIPS:
        return None, 'Pick a kind word.'
      row['chip'] = chip
    else:
      for field in ('did', 'expected', 'got'):
        row[field] = _clean_text(report.get(field), 120)
      if not row['did'] or not row['got']:
        return None, 'Say what you did and what happened.'

    def change(data):
      student = self._student_for_token(data, token)
      if not student:
        return None, 'sign-in'
      owner = data['students'].get(owner_id or '')
      if not owner or owner.get('classId') != student.get('classId'):
        return None, 'That game is not in this class.'
      if owner_id == student['id']:
        return None, 'Review a classmate\'s game.'
      record = data['classes'].get(student.get('classId')) or {}
      rows = record.setdefault('arcade', {}).setdefault('reports', {}).setdefault(owner_id, [])
      row['id'] = 'r' + secrets.token_hex(5)
      row['from'] = display_name(student)
      rows.append(row)
      if len(rows) > _MAX_REPORTS:
        del rows[0:len(rows) - _MAX_REPORTS]
      return row, None
    return self._mutate(change)

  def term_report(self, class_id, catalog, term=1):
    """The report, with each child's showcase frozen into students[sid].showcase.t<term>."""
    report = self.report(class_id, catalog)
    if report is None:
      return None
    key = 't' + str(int(term or 1))

    def freeze(data):
      record = data['classes'].get(class_id) or {}
      hidden = (record.get('arcade') or {}).get('hidden') or []
      frozen = {}
      for row in report['students']:
        student = data['students'].get(row['id'])
        if not student:
          continue
        progress = student.get('progress') or {}
        cart = parse_metric(progress.get('thinkaCart_' + key))
        piece = parse_metric(progress.get('thinkaShowcase_' + key))
        old = (student.get('showcase') or {}).get(key) or {}
        snap = {
            'cart': showcase_cart(cart, row['id'] in hidden) if cart else old.get('cart'),
            'piece': piece if isinstance(piece, dict) else old.get('piece'),
            'plays': (row.get('arcade') or {}).get('plays') or 0,
            'minis': (row.get('arcade') or {}).get('minis') or 0,
            'towerLamps': row.get('towerLamps') or 0,
            'frozenAt': int(time.time()),
        }
        student.setdefault('showcase', {})[key] = snap
        frozen[row['id']] = snap
      return frozen
    frozen = self._mutate(freeze)
    for row in report['students']:
      row['showcaseFrozen'] = frozen.get(row['id'])
    report['term'] = int(term or 1)
    return report

  def backup_bytes(self):
    def read(data):
      copy = {
          'version': 2,
          'classes': data.get('classes') or {},
          'students': data.get('students') or {},
      }
      return json.dumps(copy, ensure_ascii=False, indent=1, sort_keys=True).encode('utf-8') + b'\n'
    return self._view(read)

  def restore_bytes(self, raw):
    try:
      if isinstance(raw, bytes):
        incoming = json.loads(raw.decode('utf-8'))
      else:
        incoming = json.loads(raw)
    except (ValueError, UnicodeError):
      return None, 'That file is not a Thinka backup.'
    if not isinstance(incoming, dict) or int(incoming.get('version') or 0) not in (1, 2):
      return None, 'That file is not a Thinka backup.'
    classes = incoming.get('classes')
    students = incoming.get('students')
    if not isinstance(classes, dict) or not isinstance(students, dict):
      return None, 'That file is not a Thinka backup.'
    for record in classes.values():
      if not isinstance(record, dict) or not record.get('id') or not record.get('name'):
        return None, 'A class in that file is missing a name.'
    for student in students.values():
      if not isinstance(student, dict) or not student.get('id'):
        return None, 'A student in that file could not be read.'
      if not isinstance(student.get('progress') or {}, dict):
        return None, 'Saved progress in that file could not be read.'
      progress = {}
      for key, value in (student.get('progress') or {}).items():
        if progress_key_ok(key) and isinstance(value, str) and len(value) <= _MAX_VALUE:
          progress[key] = value
      student['progress'] = progress
    cleaned = {
        'version': 2,
        'classes': classes,
        'students': students,
        'tokens': {},
    }

    def replace(_data):
      keep_reset = {k: _data[k] for k in ('progressResetAt', 'progressResetTime') if k in _data}
      _data.clear()
      _data.update(cleaned)
      _data.update(keep_reset)
      return {
          'ok': True,
          'classes': len(classes),
          'students': len(students),
      }, None
    return self._mutate(replace)
