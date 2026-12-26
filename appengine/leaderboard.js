/**
 * Per-grade leaderboards. Grade 1 … Grade 9 each get their own board, and a
 * child only ever appears on their own grade's board.
 * With Start Class the boards come from the class hub (all children on
 * this laptop's roster). Offline they come from this laptop's own rows
 * (ThinkaRewards.localRows), so the page still works from the ZIP.
 */
'use strict';

(function() {
  var boards = null;
  var grade = 0;
  var source = '';

  function $(id) {
    return document.getElementById(id);
  }

  function param(name) {
    var m = new RegExp('[?&]' + name + '=([^&]*)').exec(location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
  }

  function session() {
    return window.ThinkaClass && ThinkaClass.session;
  }

  function mine() {
    var s = session();
    if (s && s.studentId) {
      return source === 'class' ? s.studentId : 'student:' + s.studentId;
    }
    return source === 'local' ? 'laptop' : '';
  }

  function request(url, done) {
    var xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.onreadystatechange = function() {
      if (xhr.readyState !== 4) return;
      var data = null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch (e) {
        data = null;
      }
      done(xhr.status, data);
    };
    xhr.onerror = function() { done(0, null); };
    xhr.send(null);
  }

  function plural(n, one, many) {
    return n + ' ' + (n === 1 ? one : many);
  }

  function firstGrade() {
    var g = Number(param('grade'));
    if (g >= 1 && g <= 9) return g;
    var s = session();
    if (s && Number(s.grade) >= 1) return Number(s.grade);
    var k;
    for (k = 1; k <= 9; k++) {
      if (boards && boards[String(k)] && boards[String(k)].length) return k;
    }
    return 1;
  }

  function paintTabs() {
    var host = $('boardTabs');
    host.innerHTML = '';
    var k;
    for (k = 1; k <= 9; k++) {
      var count = (boards && boards[String(k)] || []).length;
      var tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'board-tab' + (k === grade ? ' is-on' : '');
      tab.id = 'boardTab' + k;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', k === grade ? 'true' : 'false');
      tab.setAttribute('data-grade', String(k));
      tab.tabIndex = k === grade ? 0 : -1;
      tab.innerHTML = '<span>Grade ' + k + '</span><small>' + count + '</small>';
      tab.onclick = (function(g) {
        return function() { choose(g, true); };
      })(k);
      host.appendChild(tab);
    }
    host.onkeydown = function(event) {
      var step = event.key === 'ArrowRight' ? 1 : (event.key === 'ArrowLeft' ? -1 : 0);
      if (step) {
        event.preventDefault();
        choose(((grade - 1 + step + 9) % 9) + 1, true);
      }
    };
  }

  function paintBoard() {
    var rows = (boards && boards[String(grade)]) || [];
    var list = $('boardList');
    var me = mine();
    $('boardPanel').setAttribute('aria-labelledby', 'boardTab' + grade);
    $('boardPanel').setAttribute('data-grade', String(grade));
    $('boardGrade').textContent = 'Grade ' + grade;
    list.innerHTML = '';
    if (!rows.length) {
      var empty = document.createElement('li');
      empty.className = 'board-empty';
      empty.textContent = 'No points on the Grade ' + grade + ' board yet. Play a lesson or an extra game to join.';
      list.appendChild(empty);
    }
    rows.slice(0, 20).forEach(function(row) {
      var li = document.createElement('li');
      var you = me && row.id === me;
      li.className = 'board-row' + (you ? ' is-you' : '') + (row.rank <= 3 ? ' is-top' : '');
      li.setAttribute('data-id', row.id);
      li.setAttribute('data-grade', String(row.grade));
      li.innerHTML = '<span class="board-rank"></span><span class="board-name"></span>' +
          '<span class="board-stat board-stars"></span><span class="board-stat board-trophies"></span>' +
          '<span class="board-points"></span>';
      li.children[0].textContent = String(row.rank);
      li.children[1].textContent = you ? (row.name ? 'You · ' + row.name : 'You') : (row.name || 'Classmate');
      li.children[2].textContent = plural(Number(row.stars) || 0, 'star', 'stars');
      li.children[3].textContent = plural(Number(row.trophies) || 0, 'trophy', 'trophies');
      li.children[4].textContent = (Number(row.points) || 0) + ' points';
      list.appendChild(li);
    });
    $('boardSource').textContent = source === 'class' ? 'Everyone on this class laptop' :
        'This laptop only (Start Class is not running)';
    var pick = $('boardPick');
    var needGrade = source === 'local' && !session() && !(window.ThinkaRewards && localGradeKnown());
    pick.hidden = !needGrade;
  }

  function localGradeKnown() {
    try {
      return Number(localStorage.getItem('thinkaPref_grade') || localStorage.getItem('thinkaLessonGrade')) >= 1;
    } catch (e) {
      return false;
    }
  }

  function paintPick() {
    var row = $('boardPickRow');
    row.innerHTML = '';
    var k;
    for (k = 1; k <= 9; k++) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'tk-btn';
      b.textContent = 'Grade ' + k;
      b.onclick = (function(g) {
        return function() {
          try {
            localStorage.setItem('thinkaPref_grade', String(g));
          } catch (e) {}
          loadLocal();
          choose(g, false);
        };
      })(k);
      row.appendChild(b);
    }
  }

  function choose(g, focus) {
    grade = g;
    paintTabs();
    paintBoard();
    if (focus) {
      $('boardTab' + g).focus();
    }
  }

  function loadLocal() {
    source = 'local';
    if (window.ThinkaRewards) {
      ThinkaRewards.updateLocalBoard();
      boards = ThinkaRewards.buildBoards(ThinkaRewards.localRows());
    } else {
      boards = {};
    }
  }

  function done() {
    choose(grade || firstGrade(), false);
    document.body.setAttribute('data-board-source', source);
  }

  function load() {
    var from = param('from');
    if (from === 'live') {
      $('boardBack').href = 'live.html';
      $('boardBack').textContent = 'Back to the Teacher Dashboard';
    }
    paintPick();
    if (window.ThinkaClass && ThinkaClass.server) {
      var cls = param('class');
      request('/class/api/leaderboard' + (cls ? '?classId=' + encodeURIComponent(cls) : ''), function(status, data) {
        if (data && data.ok && data.grades) {
          source = 'class';
          boards = data.grades;
        } else {
          loadLocal();
        }
        done();
      });
      return;
    }
    loadLocal();
    done();
  }

  window.ThinkaBoardPage = {
    grade: function() { return grade; },
    source: function() { return source; },
    boards: function() { return boards; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', load);
  } else {
    load();
  }
})();
