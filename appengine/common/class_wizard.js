/**
 * First-run class wizard. No terminal.
 * Name the class and day, add children, then show the address kids open.
 */
(function() {
  var DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  var step = 1;
  var classId = '';
  var editing = false;
  var kids = [];
  var joinUrl = '';
  var lastGrade = 4;
  var root = null;

  function request(method, url, body, done) {
    var xhr = new XMLHttpRequest();
    xhr.open(method, url, true);
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.onreadystatechange = function() {
      var data = null;
      if (xhr.readyState !== 4) {
        return;
      }
      try {
        data = JSON.parse(xhr.responseText);
      } catch (e) {
        data = null;
      }
      done(xhr.status, data);
    };
    xhr.onerror = function() { done(0, null); };
    xhr.send(body ? JSON.stringify(body) : null);
  }

  function ensureCss() {
    if (document.getElementById('thinkaWizardCss')) {
      return;
    }
    var link = document.createElement('link');
    link.id = 'thinkaWizardCss';
    link.rel = 'stylesheet';
    link.href = 'common/class_wizard.css?v=thinka-class';
    document.head.appendChild(link);
  }

  function ensureRoot() {
    root = document.getElementById('thinkaWizard');
    if (root) {
      return root;
    }
    root = document.createElement('div');
    root.id = 'thinkaWizard';
    root.hidden = true;
    document.body.appendChild(root);
    return root;
  }

  function parseList(text) {
    var rows = [];
    String(text || '').split(/\n/).forEach(function(line) {
      var raw = line.trim();
      if (!raw) {
        return;
      }
      var grade = 4;
      var initial = '';
      var name = raw;
      var match = raw.match(/^(.*?)(?:,|\s)+([1-9])\s*$/);
      if (match) {
        name = match[1].replace(/,+\s*$/, '').trim();
        grade = Number(match[2]);
      }
      var parts = name.split(/[,\s]+/).filter(Boolean);
      if (parts.length > 1 && parts[parts.length - 1].length <= 2) {
        initial = parts.pop();
      }
      name = parts.join(' ');
      if (name) {
        rows.push({firstName: name, surnameInitial: initial, grade: grade});
      }
    });
    return rows;
  }

  function paintKids() {
    if (!kids.length) {
      return '<p>No children yet. Add a name and grade, or paste a list.</p>';
    }
    return '<ul class="wizard-kids">' + kids.map(function(kid) {
      return '<li><span>' + kid.displayName + '</span><span>Grade ' + kid.grade + '</span></li>';
    }).join('') + '</ul>';
  }

  function dayOptions(selected) {
    return DAYS.map(function(day) {
      return '<option' + (day === selected ? ' selected' : '') + '>' + day + '</option>';
    }).join('');
  }

  function gradeOptions(selected) {
    var html = '';
    var n;
    for (n = 1; n <= 9; n++) {
      html += '<option' + (n === Number(selected) ? ' selected' : '') + '>' + n + '</option>';
    }
    return html;
  }

  function paint() {
    ensureRoot();
    var html = '<div class="wizard-card" role="dialog" aria-modal="true" aria-label="Set up the class">';
    if (document.body.classList.contains('thinka-live')) {
      html += '<button type="button" class="tk-btn tk-btn--ghost wizard-close" id="wizClose">Close</button>';
    }
    html += '<ol class="wizard-steps">' +
        '<li class="' + (step === 1 ? 'is-on' : '') + '">1. Class and day</li>' +
        '<li class="' + (step === 2 ? 'is-on' : '') + '">2. Children</li>' +
        '<li class="' + (step === 3 ? 'is-on' : '') + '">3. Start class</li></ol>';
    if (step === 1) {
      html += '<h1>' + (editing ? 'Edit the class' : 'Set up the class') + '</h1>' +
          '<p>Give the class a name and the day it meets.</p>' +
          '<label>Class name<input id="wizName" maxlength="40" value=""></label>' +
          '<label>Day<select id="wizDay">' + dayOptions('Tuesday') + '</select></label>' +
          '<p class="wizard-error" id="wizError"></p>' +
          '<div class="wizard-actions"><button type="button" class="tk-btn tk-btn--go" id="wizNext">Next</button></div>';
    } else if (step === 2) {
      html += '<h1>Add the children</h1>' +
          '<p>Each child needs a name and a grade. You can also paste a list.</p>' +
          '<div class="wizard-row">' +
            '<label>First name<input id="wizFirst" maxlength="24"></label>' +
            '<label>Surname letter<input id="wizInitial" maxlength="2"></label>' +
            '<label>Grade<select id="wizGrade">' + gradeOptions(lastGrade) + '</select></label>' +
            '<button type="button" class="tk-btn" id="wizAdd">Add child</button>' +
          '</div>' +
          '<label>Or paste a list<textarea id="wizPaste" placeholder="Amahle, 4&#10;Thabo K, 2"></textarea></label>' +
          '<button type="button" class="tk-btn" id="wizImport">Add the list</button>' +
          paintKids() +
          '<p class="wizard-error" id="wizError"></p>' +
          '<div class="wizard-actions">' +
            '<button type="button" class="tk-btn" id="wizBack">Back</button>' +
            '<button type="button" class="tk-btn tk-btn--go" id="wizNext">Next</button>' +
          '</div>';
    } else {
      html += '<h1>Start class</h1>' +
          '<p>Children on the same Wi-Fi open this address, then tap their name.</p>' +
          '<div class="wizard-join" id="wizJoin">' + (joinUrl || 'Looking up the address…') + '</div>' +
          '<div class="wizard-actions">' +
            '<button type="button" class="tk-btn" id="wizBack">Back</button>' +
            '<button type="button" class="tk-btn tk-btn--go" id="wizStart">Start class</button>' +
          '</div>';
    }
    html += '</div>';
    root.innerHTML = html;
    root.hidden = false;
    bind();
    if (step === 1 && classId) {
      fillClass();
    }
    if (step === 3) {
      loadJoin();
    }
  }

  function fillClass() {
    request('GET', '/class/api/classes', null, function(status, data) {
      var rows = (data && data.classes) || [];
      var i;
      for (i = 0; i < rows.length; i++) {
        if (!classId || rows[i].id === classId) {
          classId = rows[i].id;
          var name = document.getElementById('wizName');
          var day = document.getElementById('wizDay');
          if (name) name.value = rows[i].name || '';
          if (day && rows[i].day) day.value = rows[i].day;
          break;
        }
      }
    });
  }

  function loadKids(then) {
    if (!classId) {
      kids = [];
      if (then) then();
      return;
    }
    request('GET', '/class/api/classes/' + encodeURIComponent(classId) + '/students', null, function(status, data) {
      kids = (data && data.students) || [];
      if (then) then();
    });
  }

  function loadJoin() {
    request('GET', '/class/api/ping', null, function(status, data) {
      joinUrl = (data && data.join) || (location.origin + '/');
      var host = document.getElementById('wizJoin');
      if (host) {
        host.textContent = joinUrl;
      }
    });
  }

  function setError(text) {
    var el = document.getElementById('wizError');
    if (el) {
      el.textContent = text || '';
    }
  }

  function bind() {
    var next = document.getElementById('wizNext');
    var back = document.getElementById('wizBack');
    var add = document.getElementById('wizAdd');
    var imp = document.getElementById('wizImport');
    var start = document.getElementById('wizStart');
    var close = document.getElementById('wizClose');
    if (close) {
      close.onclick = function() {
        root.hidden = true;
        if (classId) {
          location.reload();
        }
      };
    }
    if (next) {
      next.onclick = function() {
        if (step === 1) {
          saveClass();
          return;
        }
        if (step === 2) {
          if (!kids.length) {
            setError('Add at least one child.');
            return;
          }
          step = 3;
          paint();
        }
      };
    }
    if (back) {
      back.onclick = function() {
        step = Math.max(1, step - 1);
        if (step === 2) {
          loadKids(paint);
        } else {
          paint();
        }
      };
    }
    if (add) {
      add.onclick = addChild;
    }
    if (imp) {
      imp.onclick = importList;
    }
    if (start) {
      start.onclick = function() {
        root.hidden = true;
        try {
          // The live board opens on the class that was just set up.
          sessionStorage.setItem('thinkaLiveClass', classId);
        } catch (e) {}
        if (location.pathname.indexOf('live.html') === -1) {
          location.href = 'live.html';
        } else {
          location.reload();
        }
      };
    }
  }

  function saveClass() {
    var name = (document.getElementById('wizName') || {}).value || '';
    var day = (document.getElementById('wizDay') || {}).value || 'Tuesday';
    if (!name.trim()) {
      setError('Type a class name.');
      return;
    }
    if (classId) {
      request('POST', '/class/api/classes/' + encodeURIComponent(classId), {
        name: name,
        day: day
      }, function(status, data) {
        if (!data || !data.ok) {
          setError((data && data.error) || 'Could not save the class.');
          return;
        }
        step = 2;
        loadKids(paint);
      });
      return;
    }
    request('POST', '/class/api/classes', {
      name: name,
      grade: 4,
      day: day
    }, function(status, data) {
      if (!data || !data.ok) {
        setError((data && data.error) || 'Could not save the class.');
        return;
      }
      classId = data['class'].id;
      step = 2;
      loadKids(paint);
    });
  }

  function addChild() {
    var first = (document.getElementById('wizFirst') || {}).value || '';
    var initial = (document.getElementById('wizInitial') || {}).value || '';
    var grade = (document.getElementById('wizGrade') || {}).value || String(lastGrade);
    lastGrade = Number(grade) || lastGrade;
    request('POST', '/class/api/classes/' + encodeURIComponent(classId) + '/students', {
      firstName: first,
      surnameInitial: initial,
      grade: grade
    }, function(status, data) {
      if (!data || !data.ok) {
        setError((data && data.error) || 'Could not add that child.');
        return;
      }
      loadKids(paint);
    });
  }

  function importList() {
    var text = (document.getElementById('wizPaste') || {}).value || '';
    var rows = parseList(text);
    var i = 0;
    function next() {
      if (i >= rows.length) {
        loadKids(paint);
        return;
      }
      var row = rows[i++];
      request('POST', '/class/api/classes/' + encodeURIComponent(classId) + '/students', row, function() {
        next();
      });
    }
    if (!rows.length) {
      setError('Paste one child on each line, with a grade.');
      return;
    }
    next();
  }

  function open(editId) {
    ensureCss();
    ensureRoot();
    editing = !!editId;
    classId = editId || '';
    step = 1;
    paint();
  }

  function maybeStart() {
    if (!window.ThinkaClass || !ThinkaClass.server) {
      request('GET', '/class/api/ping', null, function(status, data) {
        if (!data || !data.ok) {
          return;
        }
        checkClasses();
      });
      return;
    }
    checkClasses();
  }

  function checkClasses() {
    request('GET', '/class/api/classes', null, function(status, data) {
      var rows = (data && data.classes) || [];
      var edit = document.getElementById('editClass');
      if (edit) {
        edit.hidden = !rows.length;
        edit.onclick = function() {
          open(rows[0] && rows[0].id);
        };
      }
      // The live board guides to its own Step 1 instead of opening on top.
      if (!rows.length && document.body.classList.contains('thinka-hub')) {
        open('');
      }
    });
  }

  window.ThinkaWizard = {open: open, parseList: parseList};

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', maybeStart);
  } else {
    maybeStart();
  }
})();
