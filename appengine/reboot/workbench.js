/**
 * Workbench sandbox and Make a job for a friend.
 */
(function(root) {
  var KEY_HELP = {
    Tab: 'Tab: jump to the next box',
    Escape: 'Esc: close a stubborn note or stop a fan',
    Enter: 'Enter: say yes, or finish a line',
    Shift: 'Shift: capitals and symbols, or go back with Tab',
    Control: 'Ctrl: hold with another key for a shortcut',
    Backspace: 'Backspace: rub out the letter to the left',
    Delete: 'Delete: rub out the letter to the right',
    Home: 'Home: jump to the start of the line',
    End: 'End: jump to the end of the line'
  };

  function open(host) {
    host.innerHTML = '';
    var card = document.createElement('div');
    card.className = 'tk-card workbench-card';
    card.innerHTML =
        '<h2 class="tk-h1">Workbench</h2>' +
        '<p>Try keys, popups and the drive. Nothing here changes your stars.</p>' +
        '<div class="wb-grid">' +
          '<section><h3>Key tester</h3><div class="key-strip" id="wbKeys"></div>' +
          '<p id="wbKeyName">Press a key.</p></section>' +
          '<section><h3>Popup lab</h3>' +
          '<button type="button" class="tk-btn" id="wbPopup">Make a popup</button> ' +
          '<button type="button" class="tk-btn" id="wbStuck">Make a stubborn popup</button>' +
          '<div id="wbPops"></div></section>' +
        '</div>' +
        '<section><h3>Drive sandbox</h3>' +
        '<div class="drive-box" id="wbDrive"></div>' +
        '<button type="button" class="tk-btn" id="wbNew">New folder</button></section>' +
        '<h3 style="margin-top:28px">Make a job for a friend</h3>' +
        '<p>Hide three files and write a short clue.</p>' +
        '<label>Clue <input id="wbClue" maxlength="48"></label> ' +
        '<button type="button" class="tk-btn tk-btn--go" id="wbSave">Save job</button>' +
        '<h3>Try a friend\'s job</h3>' +
        '<div id="wbFriends"></div>' +
        '<p><button type="button" class="tk-btn" id="wbBack">Back to the map</button></p>';
    host.appendChild(card);
    ['Ctrl', 'Shift', 'Enter', 'Tab', 'Esc'].forEach(function(name) {
      var cap = document.createElement('span');
      cap.className = 'key-cap';
      cap.dataset.key = name;
      cap.textContent = name;
      card.querySelector('#wbKeys').appendChild(cap);
    });
    document.addEventListener('keydown', function onKey(e) {
      var line = document.getElementById('wbKeyName');
      if (!line) {
        document.removeEventListener('keydown', onKey);
        return;
      }
      line.textContent = e.key + ' · ' + (e.code || '') + ' · ' + (KEY_HELP[e.key] || 'A key on the board');
      card.querySelectorAll('.key-cap').forEach(function(cap) {
        var want = cap.dataset.key;
        var down = (want === 'Ctrl' && (e.key === 'Control' || e.key === 'Meta')) ||
            (want === 'Esc' && e.key === 'Escape') || cap.dataset.key === e.key;
        cap.classList.toggle('is-held', down);
      });
    });
    function addPop(stubborn) {
      var pop = document.createElement('div');
      pop.className = 'note' + (stubborn ? ' is-stubborn' : '');
      pop.textContent = stubborn ? 'Locked' : 'Note';
      var x = document.createElement('button');
      x.className = 'note-x';
      x.textContent = 'X';
      x.onclick = function() {
        if (stubborn) {
          return;
        }
        pop.remove();
      };
      pop.appendChild(x);
      card.querySelector('#wbPops').appendChild(pop);
    }
    card.querySelector('#wbPopup').onclick = function() { addPop(false); };
    card.querySelector('#wbStuck').onclick = function() { addPop(true); };
    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape') {
        var stuck = card.querySelector('.note.is-stubborn');
        if (stuck) {
          stuck.remove();
        }
      }
    });
    var drive = card.querySelector('#wbDrive');
    function paintDrive(items) {
      drive.innerHTML = '';
      items.forEach(function(name) {
        var row = document.createElement('button');
        row.className = 'file';
        row.textContent = name;
        drive.appendChild(row);
      });
    }
    var names = ['notes', 'braai_list.txt', 'karoo_map.png'];
    paintDrive(names);
    card.querySelector('#wbNew').onclick = function() {
      names.push('folder-' + (names.length + 1));
      paintDrive(names);
    };
    card.querySelector('#wbSave').onclick = function() {
      var clue = card.querySelector('#wbClue').value.trim() || 'Find the hidden file';
      var list = [];
      try {
        list = JSON.parse(localStorage.getItem('thinkaBonusMake_reboot') || '[]');
      } catch (err) {
        list = [];
      }
      list.push({
        clue: clue,
        files: ['soweto_trip.jpg', 'tuckshop.txt', 'netball.doc'],
        at: Date.now()
      });
      localStorage.setItem('thinkaBonusMake_reboot', JSON.stringify(list.slice(-12)));
      paintFriends();
    };
    function paintFriends() {
      var box = card.querySelector('#wbFriends');
      var list = [];
      try {
        list = JSON.parse(localStorage.getItem('thinkaBonusMake_reboot') || '[]');
      } catch (err) {
        list = [];
      }
      box.innerHTML = '';
      list.forEach(function(item, idx) {
        var row = document.createElement('p');
        var play = document.createElement('button');
        play.className = 'tk-btn';
        play.textContent = 'Play: ' + item.clue;
        play.onclick = function() {
          row.textContent = 'Found ' + ((item.files && item.files[0]) || 'the file') + '. Nice fix.';
        };
        row.appendChild(play);
        box.appendChild(row);
      });
    }
    paintFriends();
    card.querySelector('#wbBack').onclick = function() {
      if (root.RebootMain) {
        RebootMain.map();
      }
    };
  }

  root.RebootWorkbench = {open: open};
})(typeof window !== 'undefined' ? window : globalThis);
