# Copyright 2026 Thinka
# SPDX-License-Identifier: Apache-2.0
"""JSON HTTP API for the class roster. Standard library only."""

import json
import os
import re
from urllib.parse import parse_qs

from class_store import ANIMALS, ClassStore, default_data_file

_STORE = None

_CLASS = re.compile(r'^/class/api/classes/([A-Za-z0-9_]+)$')
_STUDENTS = re.compile(r'^/class/api/classes/([A-Za-z0-9_]+)/students$')
_IMPORT = re.compile(r'^/class/api/classes/([A-Za-z0-9_]+)/students/import$')
_REPORT = re.compile(r'^/class/api/classes/([A-Za-z0-9_]+)/report$')
_TODAY = re.compile(r'^/class/api/classes/([A-Za-z0-9_]+)/today$')
_WEEKS = re.compile(r'^/class/api/classes/([A-Za-z0-9_]+)/weeks$')
_QUEST = re.compile(r'^/class/api/classes/([A-Za-z0-9_]+)/quest$')
_CONTROL = re.compile(r'^/class/api/classes/([A-Za-z0-9_]+)/control$')
_TEAMS = re.compile(r'^/class/api/classes/([A-Za-z0-9_]+)/teams$')
_BOARDS = re.compile(r'^/class/api/classes/([A-Za-z0-9_]+)/boards$')
_PROJECTOR = re.compile(r'^/class/api/classes/([A-Za-z0-9_]+)/projector$')
_PLAYSWAP = re.compile(r'^/class/api/classes/([A-Za-z0-9_]+)/playswap$')
_ARCADE = re.compile(r'^/class/api/classes/([A-Za-z0-9_]+)/arcade$')
_PASS = re.compile(r'^/class/api/classes/([A-Za-z0-9_]+)/pass$')
_TERM_REPORT = re.compile(r'^/class/api/classes/([A-Za-z0-9_]+)/term-report$')
_CART_ACTION = re.compile(r'^/class/api/carts/([A-Za-z0-9_]+)/(play|report)$')
_STUDENT_RESET = re.compile(r'^/class/api/students/([A-Za-z0-9_]+)/reset-progress$')
_ACTION = re.compile(r'^/class/api/students/([A-Za-z0-9_]+)/(move|remove|reset-secret|end-session|edit)$')


def get_store():
  global _STORE
  if _STORE is None:
    _STORE = ClassStore(default_data_file())
  return _STORE


def set_store(store):
  global _STORE
  _STORE = store


def catalog_path():
  here = os.path.dirname(os.path.abspath(__file__))
  parent = os.path.dirname(here)
  candidates = [
      os.path.join(parent, 'appengine', 'common', 'progress_catalog.json'),
      os.path.join(parent, 'game-files', 'common', 'progress_catalog.json'),
  ]
  for path in candidates:
    if os.path.isfile(path):
      return path
  return candidates[0]


def load_catalog():
  with open(catalog_path(), 'r', encoding='utf-8') as handle:
    return json.load(handle)


def _json(status, payload, headers=None):
  body = json.dumps(payload, ensure_ascii=False).encode('utf-8')
  return status, 'application/json; charset=utf-8', body, headers or []


def _error(status, message):
  return _json(status, {'ok': False, 'error': message})


def _read_json(raw):
  if not raw:
    return {}
  if isinstance(raw, bytes):
    text = raw.decode('utf-8')
  else:
    text = str(raw)
  if not text.strip():
    return {}
  data = json.loads(text)
  if not isinstance(data, dict):
    raise ValueError('expected an object')
  return data


def _first(query, name, default=''):
  got = query.get(name)
  if isinstance(got, list):
    return got[0] if got else default
  if isinstance(got, str):
    return got
  return default


def _teacher_code_ok(store, headers):
  # Check the teacher code the dashboard sends (same server copy as updates).
  try:
    import updater  # noqa: WPS433  Local import keeps the roster API standalone.
  except ImportError:
    return False
  code = ''
  for name in ('X-Thinka-Teacher-Code', 'x-thinka-teacher-code'):
    try:
      value = headers.get(name) if headers is not None else None
    except AttributeError:
      value = None
    if value is not None:
      code = value
      break
  data_dir = os.path.dirname(os.path.abspath(store.path))
  return bool(updater.TeacherCode(data_dir).check(code or ''))


def handle(method, path, query, raw, store=None, headers=None):
  """Return (status, content_type, body, extra_headers)."""
  store = store or get_store()
  query = query or {}
  method = (method or 'GET').upper()
  try:
    if path == '/class/api/ping' and method == 'GET':
      return _json(200, {'ok': True, 'version': 1, 'animals': list(ANIMALS),
                         'progressResetAt': store.progress_reset_at()})
    if path == '/class/api/progress/reset' and method == 'POST':
      if not _teacher_code_ok(store, headers):
        return _error(403, 'Not that code. Nothing was reset.')
      return _json(200, store.reset_all_progress())
    if path == '/class/api/classes' and method == 'GET':
      return _json(200, {'ok': True, 'classes': store.list_classes()})
    if path == '/class/api/classes' and method == 'POST':
      body = _read_json(raw)
      record, err = store.create_class(
          body.get('name'), body.get('grade'), body.get('pinRequired'),
          body.get('day') or '')
      if err:
        return _error(400, err)
      return _json(200, {'ok': True, 'class': record})
    matched = _CLASS.match(path or '')
    if matched and method == 'POST':
      body = _read_json(raw)
      record, err = store.update_class(matched.group(1), body)
      if err:
        status = 404 if 'not on this laptop' in err else 400
        return _error(status, err)
      return _json(200, {'ok': True, 'class': record})
    matched = _STUDENTS.match(path or '')
    if matched and method == 'GET':
      rows = store.list_students(matched.group(1))
      if rows is None:
        return _error(404, 'That class is not on this laptop.')
      return _json(200, {'ok': True, 'students': rows})
    if matched and method == 'POST':
      body = _read_json(raw)
      student, err = store.add_student(
          matched.group(1), body.get('firstName'), body.get('surnameInitial'),
          body.get('grade'))
      if err:
        status = 404 if 'not on this laptop' in err else 400
        return _error(status, err)
      return _json(200, {'ok': True, 'student': student})
    matched = _IMPORT.match(path or '')
    if matched and method == 'POST':
      body = _read_json(raw)
      result, err = store.import_csv(matched.group(1), body.get('csv') or '')
      if err:
        return _error(404, err[0] if isinstance(err, list) else err)
      return _json(200, {'ok': True, 'added': result['added'], 'errors': result['errors']})
    matched = _REPORT.match(path or '')
    if matched and method == 'GET':
      report = store.report(matched.group(1), load_catalog())
      if report is None:
        return _error(404, 'That class is not on this laptop.')
      return _json(200, report)
    matched = _STUDENT_RESET.match(path or '')
    if matched and method == 'POST':
      # Teacher Dashboard student panel: reset one lesson, or everything, for
      # one child. Behind the teacher code like Reset all student progress.
      if not _teacher_code_ok(store, headers):
        return _error(403, 'Not that code. Nothing was reset.')
      body = _read_json(raw)
      result, err = store.reset_student_progress(matched.group(1), body.get('lesson') or '')
      if err:
        return _error(404 if 'not on this laptop' in err else 400, err)
      return _json(200, result)
    matched = _ACTION.match(path or '')
    if matched and method == 'POST':
      student_id, action = matched.group(1), matched.group(2)
      body = _read_json(raw)
      if action == 'move':
        student, err = store.move_student(student_id, body.get('classId') or '')
      elif action == 'remove':
        student, err = store.remove_student(student_id)
      elif action == 'end-session':
        student, err = store.end_session(student_id, body.get('sessionId') or '')
      elif action == 'edit':
        student, err = store.edit_student(student_id, body)
      else:
        student, err = store.reset_secret(student_id)
      if err:
        return _error(404 if 'not on this laptop' in err else 400, err)
      return _json(200, {'ok': True, 'student': student})
    if path == '/class/api/signin' and method == 'POST':
      body = _read_json(raw)
      result = store.sign_in(
          body.get('classId') or '',
          body.get('studentId') or '',
          picture=body.get('picture'),
          pin=body.get('pin'),
          device_id=body.get('deviceId') or '')
      status = 200 if result.get('ok') or result.get('needsSecret') or result.get('error') == 'again' else 404
      if result.get('error') == 'missing':
        status = 404
      return _json(status, result)
    if path == '/class/api/signout' and method == 'POST':
      body = _read_json(raw)
      return _json(200, store.sign_out(body.get('token') or ''))
    matched = _TODAY.match(path or '')
    if matched and method == 'GET':
      today = store.get_today(matched.group(1))
      if today is False:
        return _error(404, 'That class is not on this laptop.')
      return _json(200, {'ok': True, 'today': today})
    if matched and method == 'POST':
      body = _read_json(raw)
      today, err = store.set_today(matched.group(1), body)
      if err:
        return _error(404, err)
      return _json(200, {'ok': True, 'today': today})
    matched = _WEEKS.match(path or '')
    if matched and method == 'GET':
      weeks = store.get_open_weeks(matched.group(1))
      if weeks is None:
        return _error(404, 'That class is not on this laptop.')
      return _json(200, {'ok': True, 'openWeeks': weeks})
    if matched and method == 'POST':
      body = _read_json(raw)
      weeks, err = store.set_open_weeks(matched.group(1), body.get('openWeeks'))
      if err:
        status = 404 if 'not on this laptop' in err else 400
        return _error(status, err)
      return _json(200, {'ok': True, 'openWeeks': weeks})
    matched = _QUEST.match(path or '')
    if matched and method == 'GET':
      sections = store.get_quest_sections(matched.group(1))
      if sections is False:
        return _error(404, 'That class is not on this laptop.')
      return _json(200, {'ok': True, 'questSections': sections})
    if matched and method == 'POST':
      body = _read_json(raw)
      sections, err = store.set_quest_sections(matched.group(1), body.get('questSections'))
      if err:
        status = 404 if 'not on this laptop' in err else 400
        return _error(status, err)
      return _json(200, {'ok': True, 'questSections': sections})
    matched = _CONTROL.match(path or '')
    if matched and method == 'POST':
      body = _read_json(raw)
      result, err = store.control(matched.group(1), body.get('action'), body)
      if err:
        status = 404 if 'not on this laptop' in err else 400
        return _error(status, err)
      return _json(200, {'ok': True, 'result': result})
    matched = _TEAMS.match(path or '')
    if matched and method == 'GET':
      teams = store.get_teams(matched.group(1))
      if teams is None:
        return _error(404, 'That class is not on this laptop.')
      return _json(200, {'ok': True, 'teams': teams})
    if matched and method == 'POST':
      body = _read_json(raw)
      teams, err = store.set_teams(matched.group(1), body)
      if err:
        return _error(404, err)
      return _json(200, {'ok': True, 'teams': teams})
    matched = _BOARDS.match(path or '')
    if matched and method == 'GET':
      boards = store.get_boards(matched.group(1))
      if boards is None:
        return _error(404, 'That class is not on this laptop.')
      return _json(200, {'ok': True, 'boards': boards})
    if matched and method == 'POST':
      body = _read_json(raw)
      boards, err = store.set_boards(matched.group(1), body)
      if err:
        status = 404 if 'not on this laptop' in err else 400
        return _error(status, err)
      return _json(200, {'ok': True, 'boards': boards})
    matched = _PROJECTOR.match(path or '')
    if matched and method == 'GET':
      view = store.projector(matched.group(1))
      if view is None:
        return _error(404, 'That class is not on this laptop.')
      return _json(200, {'ok': True, 'projector': view})
    matched = _TERM_REPORT.match(path or '')
    if matched and method == 'GET':
      try:
        term = int(_first(query, 'term', '1') or 1)
      except ValueError:
        term = 1
      report = store.term_report(matched.group(1), load_catalog(), term)
      if report is None:
        return _error(404, 'That class is not on this laptop.')
      return _json(200, report)
    matched = _PLAYSWAP.match(path or '')
    if matched and method == 'POST':
      body = _read_json(raw)
      result, err = store.playswap(matched.group(1), body.get('action'))
      if err:
        status = 404 if 'not on this laptop' in err else 400
        return _error(status, err)
      return _json(200, {'ok': True, 'playswap': result})
    matched = _PASS.match(path or '')
    if matched and method == 'POST':
      body = _read_json(raw)
      passes, err = store.set_pass(matched.group(1), body)
      if err:
        status = 404 if 'not on this laptop' in err else 400
        return _error(status, err)
      return _json(200, {'ok': True, 'passes': passes})
    if path == '/class/api/leaderboard' and method == 'GET':
      board = store.leaderboard(load_catalog(), _first(query, 'classId') or None)
      if board is None:
        return _error(404, 'That class is not on this laptop.')
      return _json(200, dict({'ok': True}, **board))
    matched = _ARCADE.match(path or '')
    if matched and method == 'GET':
      view = store.arcade(matched.group(1))
      if view is None:
        return _error(404, 'That class is not on this laptop.')
      return _json(200, dict({'ok': True}, **view))
    if matched and method == 'POST':
      body = _read_json(raw)
      result, err = store.set_arcade(matched.group(1), body)
      if err:
        return _error(404, err)
      return _json(200, {'ok': True, 'arcade': result})
    if path == '/class/api/playswap' and method == 'GET':
      result, err = store.playswap_for_token(_first(query, 'token'))
      if err:
        return _error(401, err)
      return _json(200, dict({'ok': True}, **result))
    if path == '/class/api/playswap/swap' and method == 'POST':
      body = _read_json(raw)
      result, err = store.playswap_for_token(body.get('token') or '', swap_now=True)
      if err:
        return _error(401, err)
      return _json(200, dict({'ok': True}, **result))
    matched = _CART_ACTION.match(path or '')
    if matched and method == 'POST':
      body = _read_json(raw)
      if matched.group(2) == 'play':
        result, err = store.cart_play(body.get('token') or '', matched.group(1))
      else:
        result, err = store.cart_report(body.get('token') or '', matched.group(1), body.get('report') or {})
      if err == 'sign-in':
        return _error(401, err)
      if err:
        return _error(400, err)
      return _json(200, {'ok': True, 'result': result})
    if path == '/class/api/today' and method == 'GET':
      token = ''
      got = query.get('token')
      if isinstance(got, list):
        token = got[0] if got else ''
      elif isinstance(got, str):
        token = got
      info = store.today_for_token(token)
      if info is None:
        return _error(401, 'sign-in')
      return _json(200, {'ok': True, 'today': info.get('today'), 'grade': info.get('grade'),
                         'openWeeks': info.get('openWeeks') or [1],
                         'questSections': info.get('questSections'),
                         'playswap': info.get('playswap'), 'hubPass': bool(info.get('hubPass')),
                         'progressResetAt': info.get('progressResetAt') or 0,
                         'studentResetAt': info.get('studentResetAt') or 0})
    if path == '/class/api/puzzles' and method == 'GET':
      token = ''
      lesson = 't1w1'
      got = query.get('token')
      if isinstance(got, list):
        token = got[0] if got else ''
      elif isinstance(got, str):
        token = got
      got_lesson = query.get('lesson')
      if isinstance(got_lesson, list):
        lesson = got_lesson[0] if got_lesson else 't1w1'
      elif isinstance(got_lesson, str) and got_lesson:
        lesson = got_lesson
      puzzles = store.list_puzzles(token, lesson)
      if puzzles is None:
        return _error(401, 'sign-in')
      return _json(200, {'ok': True, 'puzzles': puzzles})
    if path == '/class/api/bots' and method == 'GET':
      token = _first(query, 'token')
      if token:
        rows = store.list_bots_for_token(token)
        if rows is None:
          return _error(401, 'sign-in')
        return _json(200, {'ok': True, 'bots': rows})
      rows = store.list_bots(_first(query, 'classId'))
      if rows is None:
        return _error(404, 'That class is not on this laptop.')
      return _json(200, {'ok': True, 'bots': rows})
    if path == '/class/api/bots' and method == 'POST':
      body = _read_json(raw)
      row, err = store.add_bot(body.get('token') or '', body.get('bot') or {})
      if err == 'sign-in':
        return _error(401, err)
      if err:
        return _error(400, err)
      return _json(200, {'ok': True, 'bot': row})
    if path == '/class/api/mazes' and method == 'GET':
      token = _first(query, 'token')
      if token:
        rows = store.list_mazes_for_token(token)
        if rows is None:
          return _error(401, 'sign-in')
        return _json(200, {'ok': True, 'mazes': rows})
      rows = store.list_mazes(_first(query, 'classId'))
      if rows is None:
        return _error(404, 'That class is not on this laptop.')
      return _json(200, {'ok': True, 'mazes': rows})
    if path == '/class/api/mazes' and method == 'POST':
      body = _read_json(raw)
      row, err = store.add_maze(body.get('token') or '', body.get('maze') or {})
      if err == 'sign-in':
        return _error(401, err)
      if err:
        return _error(400, err)
      return _json(200, {'ok': True, 'maze': row})
    if path == '/class/api/patterns' and method == 'GET':
      token = ''
      class_id = ''
      got = query.get('token')
      if isinstance(got, list):
        token = got[0] if got else ''
      elif isinstance(got, str):
        token = got
      got = query.get('classId')
      if isinstance(got, list):
        class_id = got[0] if got else ''
      elif isinstance(got, str):
        class_id = got
      if token:
        rows = store.list_patterns_for_token(token)
        if rows is None:
          return _error(401, 'sign-in')
        return _json(200, {'ok': True, 'patterns': rows})
      rows = store.list_patterns(class_id)
      if rows is None:
        return _error(404, 'That class is not on this laptop.')
      return _json(200, {'ok': True, 'patterns': rows})
    if path == '/class/api/patterns' and method == 'POST':
      body = _read_json(raw)
      row, err = store.add_pattern(body.get('token') or '', body.get('pattern') or {})
      if err == 'sign-in':
        return _error(401, err)
      if err:
        return _error(400, err)
      return _json(200, {'ok': True, 'pattern': row})
    if path == '/class/api/progress' and method == 'GET':
      token = ''
      got = query.get('token')
      if isinstance(got, list):
        token = got[0] if got else ''
      elif isinstance(got, str):
        token = got
      progress = store.get_progress(token)
      if progress is None:
        return _error(401, 'sign-in')
      return _json(200, {'ok': True, 'progress': progress,
                         'openWeeks': store.open_weeks_for_token(token) or [1],
                         'progressResetAt': store.progress_reset_at(),
                         'studentResetAt': store.student_reset_at_for_token(token)})
    if path == '/class/api/progress' and method == 'PUT':
      body = _read_json(raw)
      result, err = store.put_progress(body.get('token') or '', body.get('changes') or {})
      if err == 'sign-in':
        return _error(401, err)
      if err:
        return _error(400, err)
      return _json(200, result)
    if path == '/class/api/export.csv' and method == 'GET':
      class_id = ''
      got = query.get('classId')
      if isinstance(got, list):
        class_id = got[0] if got else ''
      elif isinstance(got, str):
        class_id = got
      text = store.export_csv(load_catalog(), class_id or None)
      body = text.encode('utf-8')
      headers = [('Content-Disposition', 'attachment; filename="thinka-progress.csv"')]
      return 200, 'text/csv; charset=utf-8', body, headers
    if path == '/class/api/backup' and method == 'GET':
      body = store.backup_bytes()
      headers = [('Content-Disposition', 'attachment; filename="thinka-class-backup.json"')]
      return 200, 'application/json; charset=utf-8', body, headers
    if path == '/class/api/restore' and method == 'POST':
      result, err = store.restore_bytes(raw or b'')
      if err:
        return _error(400, err)
      return _json(200, result)
  except ValueError:
    return _error(400, 'That was not valid.')
  return _error(404, 'Not found.')


def query_from_path(raw_path):
  if '?' not in (raw_path or ''):
    return {}
  return parse_qs(raw_path.split('?', 1)[1], keep_blank_values=False)
