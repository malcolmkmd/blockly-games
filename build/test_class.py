#!/usr/bin/env python3
# Copyright 2026 Thinka
# SPDX-License-Identifier: Apache-2.0
"""Class roster API. Run: python3 build/test_class.py"""

import json
import os
import shutil
import sys
import tempfile
import threading
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import class_api
import class_store
from class_store import ANIMALS, ClassStore
import serve as serve_mod


FAILURES = []


def check(name, cond):
  if cond:
    print('ok  ' + name)
  else:
    FAILURES.append(name)
    print('FAIL ' + name)


def api(port, method, path, body=None):
  data = None if body is None else json.dumps(body).encode('utf-8')
  req = urllib.request.Request(
      'http://127.0.0.1:%d%s' % (port, path), data=data, method=method)
  if data is not None:
    req.add_header('Content-Type', 'application/json')
  try:
    with urllib.request.urlopen(req, timeout=5) as resp:
      raw = resp.read()
      kind = resp.headers.get('Content-Type') or ''
      if kind.startswith('application/json'):
        return resp.status, json.loads(raw.decode('utf-8')), raw
      return resp.status, raw.decode('utf-8'), raw
  except urllib.error.HTTPError as err:
    raw = err.read()
    try:
      payload = json.loads(raw.decode('utf-8'))
    except ValueError:
      payload = raw
    return err.code, payload, raw


def test_store(path):
  store = ClassStore(path)
  again = ClassStore(path)
  check('roster file survives a new store', again.list_classes() == [])
  created, err = store.create_class('Tuesday', 2, pin_required=True)
  check('grade 2 is created', created and not err and created['grade'] == 2)
  check('classes sign in by tapping a name', created['secretKind'] == '' and created.get('signIn') == 'tap')
  older, err = store.create_class('Friday', 7, True)
  check('older class still signs in by tapping a name', older and older['secretKind'] == '')
  bad, err = store.create_class('', 3)
  check('empty class name is refused', bad is None and err)
  grade, err = store.create_class('Nope', 0)
  check('grade 0 is refused', grade is None)
  amahle, err = store.add_student(created['id'], '  Amahle ', 'k')
  check('name is trimmed and initial is a capital',
        amahle and amahle['displayName'] == 'Amahle K' and not err)
  thabo, err = store.add_student(created['id'], 'Thabo', '')
  check('surname initial is optional', thabo and thabo['displayName'] == 'Thabo')
  bad_name, err = store.add_student(created['id'], 'A1', '')
  check('digits in a name are refused', bad_name is None)
  imported, err = store.import_csv(created['id'], 'firstName,surnameInitial\nLerato,M\n"Pieter",\nbad name 9\n')
  check('csv import adds two and skips one',
        imported and len(imported['added']) == 2 and imported['errors'])
  names = [row['firstName'] for row in store.list_students(created['id'])]
  check('students are listed', names == ['Amahle', 'Lerato', 'Pieter', 'Thabo'])
  first = store.sign_in(created['id'], amahle['id'])
  check('tapping a name signs Amahle in', first.get('ok') and first.get('token') and first['student']['displayName'] == 'Amahle K')
  check('new student progress is empty', first['progress'] == {})
  check('tap sign-in does not ask for a picture', not first.get('needsSecret'))
  put, err = store.put_progress(first['token'], {
      'maze_g1_sequence1': '<xml id="a"/>',
      'maze_g1_sequence1_stars': '2',
      'thinkaTeacherPassword': 'nope',
      'thinkaLesson_t1w1_explainer': '1',
  })
  check('progress is saved and the teacher password is not',
        put and put['ok'] and err is None)
  saved = store.get_progress(first['token'])
  check('saved keys come back',
        saved.get('maze_g1_sequence1') == '<xml id="a"/>' and
        saved.get('thinkaLesson_t1w1_explainer') == '1' and
        'thinkaTeacherPassword' not in saved)
  thabo_in = store.sign_in(created['id'], thabo['id'])
  check('Thabo has his own empty progress',
        thabo_in.get('ok') and thabo_in['progress'] == {})
  store.put_progress(thabo_in['token'], {'maze_g1_sequence1': '<xml id="b"/>'})
  check('Amahle still has her own maze',
        store.get_progress(first['token']).get('maze_g1_sequence1') == '<xml id="a"/>')
  check('Thabo does not see Amahle',
        store.get_progress(thabo_in['token']).get('maze_g1_sequence1') == '<xml id="b"/>')
  store.put_progress(first['token'], {'maze_g1_sequence1': None})
  check('a null change deletes one key',
        'maze_g1_sequence1' not in store.get_progress(first['token']) and
        store.get_progress(first['token']).get('thinkaLesson_t1w1_explainer') == '1')
  changed = store.sign_in(created['id'], amahle['id'])
  check('Amahle can tap her name again', changed.get('ok'))
  check('progress is still there after signing in again',
        store.get_progress(changed['token']).get('thinkaLesson_t1w1_explainer') == '1')
  moved, err = store.move_student(thabo['id'], older['id'])
  check('Thabo can move to the older class', moved and moved['secretKind'] == '' and not err)
  pin_ok = store.sign_in(older['id'], thabo['id'])
  check('the older class also signs in by tapping a name', pin_ok.get('ok'))
  check('his maze came with him',
        store.get_progress(pin_ok['token']).get('maze_g1_sequence1') == '<xml id="b"/>')
  open_class, err = store.create_class('Club', 6, False)
  naledi, err = store.add_student(open_class['id'], 'Naledi', '')
  tap = store.sign_in(open_class['id'], naledi['id'])
  check('grade 6 without a PIN signs in on the name', tap.get('ok') and not tap.get('needsSecret'))
  gone, err = store.remove_student(naledi['id'])
  check('a student can be removed', gone and not err and store.list_students(open_class['id']) == [])
  check('a removed student cannot sign in',
        store.sign_in(open_class['id'], naledi['id']).get('error') == 'missing')
  catalog = class_api.load_catalog()
  report = store.report(created['id'], catalog)
  by_name = {row['displayName']: row for row in report['students']}
  check('report shows the explainer and not Thabo',
        by_name['Amahle K']['lessons'].get('t1w1_explainer') and
        'Thabo' not in by_name)
  # Cycle 17: the 2D maze is retired. Its old level 1 (maze_g1_sequence1)
  # still counts, as its Thinka Quest port (karoo-one-step, level 10): Week
  # 5's exercise even without the flag, and Thinka Quest progress.
  store.put_progress(changed['token'], {
      'maze_g1_sequence1': '<xml id="a"/>',
      'maze_g1_sequence1_stars': '3',
  })
  report = store.report(created['id'], catalog)
  by_name = {row['displayName']: row for row in report['students']}
  check('old 2D maze level 1 counts as the week 5 exercise for grade 2',
        by_name['Amahle K']['lessons'].get('t1w5_exercise'))
  quest = by_name['Amahle K']['quest']
  check('old 2D maze level 1 shows as Thinka Quest progress (levels and stars)',
        'maze' not in by_name['Amahle K']['games'] and by_name['Amahle K']['games']['quest'] == 1 and
        quest['done'] == 1 and quest['stars'] == 3 and quest['sections'][0]['id'] == 'karoo' and
        quest['sections'][0]['done'] == 1)
  store.put_progress(changed['token'], {'maze3d10': '1', 'maze3d1': '1', 'thinkaLesson_t1w5_exercise': '1'})
  report = store.report(created['id'], catalog)
  by_name = {row['displayName']: row for row in report['students']}
  check('a Quest level and its own 2D original count once',
        by_name['Amahle K']['games']['quest'] == 2 and by_name['Amahle K']['quest']['done'] == 2)
  csv_text = store.export_csv(catalog, created['id'])
  check('csv export names Amahle', 'Amahle' in csv_text and 't1w1_explainer' in csv_text.split('\n')[0])
  header = csv_text.split('\n')[0]
  check('csv export adds lesson performance columns',
        't1w1_stars' in header and 't1w1_accuracy' in header and
        't1w1_attempts' in header and 't1w1_timeSec' in header and
        't1w1_needsHelp' in header and 'keys_wpm' in header and
        'keys_accuracy' in header and 'w1_stars' in header)
  now = int(__import__('time').time())
  store.put_progress(changed['token'], {
      'thinkaMetric_t1w1_explainer': json.dumps({
          'attempts': 6, 'wrongAttempts': 1, 'hintsUsed': 1, 'replays': 0,
          'sceneIndex': 5, 'sceneTotal': 5, 'timeSec': 40, 'stars': 3,
          'needsHelp': False, 'completedAt': now, 'meta': {},
      }),
      'thinkaMetric_t1w1_exercise': json.dumps({
          'attempts': 2, 'timeSec': 55, 'stars': 2, 'accuracy': 100,
          'game': 'maze', 'level': 'Maze 1',
      }),
      'thinkaMetric_keys': json.dumps({
          'wpm': 18, 'accuracyPct': 94, 'errorCount': 2, 'timeSec': 30, 'stars': 2,
      }),
      'thinkaLive': json.dumps({
          'week': 1, 'part': 'exercise', 'scene': 'Maze 1', 'sceneIndex': 1,
          'sceneTotal': 1, 'stuckCount': 0, 'needsHelp': False,
          'status': 'done', 'stars': 3, 'updatedAt': now,
      }),
  })
  report = store.report(created['id'], catalog)
  amahle_row = {row['displayName']: row for row in report['students']}['Amahle K']
  check('report parses lesson stars and live done status',
        amahle_row['metrics']['t1w1']['stars'] == 2 and
        amahle_row['live']['status'] == 'done' and
        amahle_row['keys']['wpm'] == 18)
  pattern, err = store.add_pattern(first['token'], {
      'id': 'p-amahle',
      'prompt': 'Night trail',
      'answer': 'play',
      'map': {'notes': [{'n': 1, 'x': 0.4, 'y': 0.5}], 'moths': []},
  })
  check('a signed-in child can share a firefly pattern',
        pattern and not err and pattern['displayName'] == 'Amahle K')
  board = store.list_patterns(created['id'])
  check('the class pattern board lists the shared pattern',
        board and board[0]['id'] == 'p-amahle' and board[0]['map']['notes'])
  csv_text = store.export_csv(catalog, created['id'])
  check('csv export writes Amahle stars and keys wpm',
        ',2,' in csv_text and '18' in csv_text)
  lerato = None
  for row in store.list_students(created['id']):
    if row['firstName'] == 'Lerato':
      lerato = row
  lerato_in = store.sign_in(created['id'], lerato['id'])
  store.put_progress(lerato_in['token'], {
      'thinkaLive': json.dumps({
          'week': 1, 'part': 'explainer', 'scene': 'order', 'sceneIndex': 3,
          'sceneTotal': 5, 'stuckCount': 3, 'needsHelp': True,
          'status': 'working', 'stars': 0, 'updatedAt': now,
      }),
  })
  report = store.report(created['id'], catalog)
  check('needs help students sort to the top of the report',
        report['students'][0]['displayName'].startswith('Lerato') and
        report['students'][0]['live']['status'] == 'needs_help' and
        report['liveSummary']['needsHelp'] >= 1)
  store.put_progress(lerato_in['token'], {
      'thinkaLive': json.dumps({
          'week': 1, 'part': 'bonus', 'scene': 'challenge 2', 'sceneIndex': 0,
          'sceneTotal': 0, 'stuckCount': 0, 'needsHelp': False,
          'status': 'bonus', 'stars': 0, 'updatedAt': now,
      }),
      'thinkaBonus_t1w1': json.dumps({
          'rounds': 4, 'correct': 3, 'attempts': 4, 'xp': 14,
          'badges': ['bonus-spark'], 'creations': 1, 'plays': 0,
      }),
  })
  report = store.report(created['id'], catalog)
  bonus_row = {row['displayName']: row for row in report['students']}
  lerato_live = None
  for row in report['students']:
    if row['firstName'] == 'Lerato':
      lerato_live = row['live']
  check('bonus is its own live state, not Done',
        lerato_live and lerato_live['status'] == 'bonus' and
        lerato_live['label'] == 'Bonus' and
        report['liveSummary'].get('bonus') >= 1)
  csv_bonus = store.export_csv(catalog, created['id'])
  check('csv keeps mastery columns and adds bonus columns',
        'w1_stars' in csv_bonus.split('\n')[0] and
        't1w1_bonusRounds' in csv_bonus.split('\n')[0] and
        'keys_wpm' in csv_bonus.split('\n')[0])
  backup = store.backup_bytes()
  check('backup is the data file without live tokens',
        b'"students"' in backup and b'"tokens"' not in backup)
  other = path + '.other.json'
  fresh = ClassStore(other)
  restored, err = fresh.restore_bytes(backup)
  check('restore brings the classes back',
        restored and restored['students'] >= 3 and not err)
  signed = fresh.sign_in(created['id'], amahle['id'])
  check('restored tap sign-in still works', signed.get('ok'))
  check('restored progress is hers',
        fresh.get_progress(signed['token']).get('maze_g1_sequence1') == '<xml id="a"/>')
  bad_file, err = fresh.restore_bytes(b'{"version": 2}')
  check('a bad backup is refused', bad_file is None and err)
  check('refused restore leaves the good file',
        len(fresh.list_classes()) >= 2)
  check('animal list is the picture set', 'lion' in ANIMALS and len(ANIMALS) == 12)
  # Re-open from disk.
  disk = ClassStore(path)
  check('disk still has Tuesday after a restart',
        any(row['name'] == 'Tuesday' for row in disk.list_classes()))


def test_http(path):
  class_api.set_store(ClassStore(path))
  handler = serve_mod.NoCacheHandler
  httpd = ThreadingHTTPServer(('127.0.0.1', 0), handler)
  port = httpd.server_address[1]
  thread = threading.Thread(target=httpd.serve_forever, daemon=True)
  thread.start()
  try:
    status, body, _raw = api(port, 'GET', '/class/api/ping')
    check('ping lists animals', status == 200 and body.get('ok') and 'owl' in body.get('animals'))
    check('ping shows the address children open', status == 200 and str(body.get('join') or '').startswith('http'))
    status, body, _raw = api(port, 'POST', '/class/api/classes', {
        'name': 'Monday', 'grade': 3, 'day': 'Monday'})
    check('http create class', status == 200 and body['class']['name'] == 'Monday' and
          body['class'].get('day') == 'Monday')
    class_id = body['class']['id']
    status, body, _raw = api(port, 'POST', '/class/api/classes/%s/students' % class_id,
                             {'firstName': 'Siya', 'surnameInitial': 'D', 'grade': 5})
    check('http add student', status == 200 and body['student']['displayName'] == 'Siya D' and
          body['student'].get('grade') == 5)
    student_id = body['student']['id']
    status, body, _raw = api(port, 'POST', '/class/api/signin', {
        'classId': class_id, 'studentId': student_id, 'deviceId': 'laptop-a'})
    check('http sign-in', status == 200 and body.get('token'))
    token = body['token']
    status, body, _raw = api(port, 'POST', '/class/api/signin', {
        'classId': class_id, 'studentId': student_id, 'deviceId': 'laptop-b'})
    check('same child can sign in on a second laptop', status == 200 and body.get('token'))
    other = body['token']
    status, body, _raw = api(port, 'GET', '/class/api/classes/%s/report' % class_id)
    child = (body.get('students') or [{}])[0]
    check('live report flags two laptops',
          status == 200 and child.get('duplicate') and len(child.get('sessions') or []) == 2)
    session_id = child['sessions'][0]['id']
    status, body, _raw = api(port, 'POST', '/class/api/students/%s/end-session' % student_id, {
        'sessionId': session_id})
    check('teacher can end the other session', status == 200 and body.get('ok'))
    status, body, _raw = api(port, 'GET', '/class/api/classes/%s/report' % class_id)
    child = (body.get('students') or [{}])[0]
    check('ending one session leaves the other laptop',
          status == 200 and not child.get('duplicate') and len(child.get('sessions') or []) == 1)
    status, body, _raw = api(port, 'GET', '/class/api/progress?token=' + token)
    first_alive = status == 200
    status, body, _raw = api(port, 'GET', '/class/api/progress?token=' + other)
    second_alive = status == 200
    check('exactly one of the two laptop tokens still works', first_alive != second_alive)
    token = token if first_alive else other
    status, body, _raw = api(port, 'PUT', '/class/api/progress', {
        'token': token, 'changes': {'bird1': 'done'}})
    check('http put progress', status == 200 and body.get('saved') == 1)
    status, body, _raw = api(port, 'GET', '/class/api/progress?token=' + token)
    check('http get progress', status == 200 and body['progress'].get('bird1') == 'done')
    status, body, _raw = api(port, 'PUT', '/class/api/progress', {
        'token': token,
        'changes': {'thinkaBonusMake_t1w1': '[{"prompt":"Which part shows pictures?","answer":"Screen"}]'}})
    check('http put bonus puzzle', status == 200 and body.get('saved') == 1)
    status, body, _raw = api(port, 'GET', '/class/api/puzzles?token=' + token + '&lesson=t1w1')
    check('http list bonus puzzles', status == 200 and body.get('puzzles') and
          body['puzzles'][0]['answer'] == 'Screen')
    status, body, _raw = api(port, 'GET', '/class/api/progress?token=nope')
    check('bad token is refused', status == 401)
    status, body, _raw = api(port, 'POST', '/class/api/patterns', {
        'token': token,
        'pattern': {
            'id': 'p-siya',
            'prompt': 'Siya trail',
            'map': {'notes': [{'n': 1, 'x': 0.5, 'y': 0.4}], 'moths': []},
        },
    })
    check('http share pattern', status == 200 and body['pattern']['id'] == 'p-siya')
    status, body, _raw = api(port, 'GET', '/class/api/patterns?classId=' + class_id)
    check('http class pattern board', status == 200 and body['patterns'][0]['id'] == 'p-siya')
    status, body, _raw = api(port, 'PUT', '/class/api/progress', {
        'token': token,
        'changes': {
            'thinkaMetric_t1w1_exercise': '{"stars":3,"attempts":2,"completedAt":20}',
            'thinkaBonus_t1w1': '{"rounds":5,"xp":15}',
        }})
    check('http put lesson and bonus progress', status == 200 and body.get('saved') == 2)
    status, body, _raw = api(port, 'GET', '/class/api/classes/%s/report' % class_id)
    child = (body.get('students') or [{}])[0]
    check('report carries grade, bonus count, and badges',
          status == 200 and child.get('grade') == 5 and child.get('bonusRounds') == 5 and
          'perfect-week' in ((child.get('rewards') or {}).get('badges') or []) and
          'five-bonus' in ((child.get('rewards') or {}).get('badges') or []))
    status, body, _raw = api(port, 'POST', '/class/api/classes/%s/teams' % class_id, {'auto': True})
    check('teams auto-balance', status == 200 and len((body.get('teams') or {}).get('lanes') or []) == 4)
    status, body, _raw = api(port, 'POST', '/class/api/classes/%s/boards' % class_id, {'mode': 'teams'})
    check('boards default to teams', status == 200 and body['boards']['mode'] == 'teams')
    status, body, _raw = api(port, 'GET', '/class/api/classes/%s/projector' % class_id)
    check('projector shift report', status == 200 and body['projector']['view'] == 'shift')
    status, body, _raw = api(port, 'PUT', '/class/api/progress', {
        'token': token,
        'changes': {'thinkaCart_t1': '{"v":1,"machine":{"kind":"cabinet","cost":1200}}'}})
    check('cart progress follows the child', status == 200)
    status, body, _raw = api(port, 'GET', '/class/api/progress?token=' + token)
    check('cart comes back on the other laptop',
          status == 200 and 'cabinet' in str((body.get('progress') or {}).get('thinkaCart_t1') or ''))
    status, body, _raw = api(port, 'GET', '/class/api/export.csv?classId=' + class_id)
    check('csv download', status == 200 and 'Siya' in body)
    check('csv scores stay free of badge columns',
          'badges' not in body.splitlines()[0] and ',xp,' not in body.splitlines()[0])
    status, body, raw = api(port, 'GET', '/class/api/backup')
    check('backup download', status == 200 and b'"Monday"' in raw)
    status, body, _raw = api(port, 'POST', '/class/api/signout', {'token': token})
    check('sign-out', status == 200 and body.get('ok'))
    status, body, _raw = api(port, 'GET', '/class/api/progress?token=' + token)
    check('signed-out token stops working', status == 401)
  finally:
    httpd.shutdown()


def main():
  tmp = tempfile.mkdtemp(prefix='thinka-class-')
  try:
    test_store(os.path.join(tmp, 'thinka-class.json'))
    test_http(os.path.join(tmp, 'http.json'))
  finally:
    shutil.rmtree(tmp, ignore_errors=True)
    class_api.set_store(None)
  if FAILURES:
    print('\n%d failed' % len(FAILURES))
    sys.exit(1)
  print('\nclass tests passed')


if __name__ == '__main__':
  main()
