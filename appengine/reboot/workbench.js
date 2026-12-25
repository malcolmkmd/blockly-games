/**
 * Workbench sandbox and Make a job for a friend.
 */
(function(root) {
  function open(host) {
    host.innerHTML = '';
    var card = document.createElement('div');
    card.className = 'tk-card workbench-card';
    card.innerHTML =
        '<h2 class="tk-h1">Workbench</h2>' +
        '<p>Try keys, popups and the drive. Nothing here changes your stars.</p>' +
        '<div class="key-strip" id="wbKeys"></div>' +
        '<p id="wbKeyName">Press a key.</p>' +
        '<button type="button" class="tk-btn" id="wbPopup">Make a popup</button>' +
        '<div id="wbPops"></div>' +
        '<h3>Make a job for a friend</h3>' +
        '<label>Clue <input id="wbClue" maxlength="48"></label>' +
        '<button type="button" class="tk-btn tk-btn--go" id="wbSave">Save job</button>' +
        '<div id="wbFriends"></div>' +
        '<button type="button" class="tk-btn" id="wbBack">Back to the map</button>';
    host.appendChild(card);
    ['Ctrl', 'Shift', 'Enter', 'Tab', 'Esc'].forEach(function(name) {
      var cap = document.createElement('span');
      cap.className = 'key-cap';
      cap.textContent = name;
      card.querySelector('#wbKeys').appendChild(cap);
    });
    document.addEventListener('keydown', function(e) {
      var line = document.getElementById('wbKeyName');
      if (line) {
        line.textContent = e.key + ' · ' + (e.code || '');
      }
    });
    card.querySelector('#wbPopup').onclick = function() {
      var pop = document.createElement('div');
      pop.className = 'note';
      pop.textContent = 'Note';
      var x = document.createElement('button');
      x.textContent = 'X';
      x.onclick = function() { pop.remove(); };
      pop.appendChild(x);
      card.querySelector('#wbPops').appendChild(pop);
    };
    card.querySelector('#wbSave').onclick = function() {
      var clue = card.querySelector('#wbClue').value.trim() || 'Find the hidden file';
      var list = [];
      try {
        list = JSON.parse(localStorage.getItem('thinkaBonusMake_reboot') || '[]');
      } catch (err) {
        list = [];
      }
      list.push({clue: clue, at: Date.now()});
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
      list.forEach(function(item) {
        var row = document.createElement('p');
        row.textContent = 'Friend job: ' + item.clue;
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
