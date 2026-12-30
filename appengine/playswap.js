/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 8 Arcade Launch · Play-Swap on a learner laptop
 * (gr4-9-term1-plan.md §4 W8 Share, §10.1). The live board pairs carts so
 * nobody plays their own; this page asks the class hub which classmate's
 * cart is ours, plays it through ThinkaCartPlayer (Studio Crew code runs
 * inside ThinkaSandbox, never on the page), and sends one kind word or a
 * structured bug report (I did… / I expected… / It did…). Swap asks for
 * the next cart. Nothing leaves the class hub on the teacher laptop.
 */
'use strict';

(function() {
  var CHIPS = [
    ['fun', 'So much fun'], ['tricky', 'Tricky in a good way'], ['pretty', 'Looks great'],
    ['funny', 'Made me laugh'], ['fair', 'Fair challenge'], ['again', 'Want to play again']
  ];
  var THEME = {'karoo-dusk': 'Karoo Dusk', 'fynbos-neon': 'Fynbos Neon', 'tidepool-coral': 'Tidepool Coral',
    'rooftop-rain': 'Rooftop Rain', 'space-veld': 'Space Veld', custom: 'Own colours'};
  var state = {ownerId: '', round: -1, on: false, player: null, sent: {}};

  function $(id) {
    return document.getElementById(id);
  }

  function esc(text) {
    return String(text == null ? '' : text).replace(/[&<>"]/g, function(ch) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[ch];
    });
  }

  function token() {
    var s = window.ThinkaClass && ThinkaClass.session;
    return (s && s.token) || '';
  }

  function request(method, url, body, done) {
    var xhr = new XMLHttpRequest();
    xhr.open(method, url, true);
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.onreadystatechange = function() {
      if (xhr.readyState !== 4) {
        return;
      }
      var data = null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch (err) {
        data = null;
      }
      done(xhr.status, data);
    };
    xhr.onerror = function() { done(0, null); };
    xhr.send(body ? JSON.stringify(body) : null);
  }

  function wait(head, text) {
    if (state.player) {
      state.player.stop();
      state.player = null;
    }
    $('psApp').setAttribute('data-state', 'wait');
    $('psWait').hidden = false;
    $('psWaitH').textContent = head;
    $('psWaitP').textContent = text;
    $('psGame').textContent = 'No game yet';
    $('psTagline').textContent = '';
    $('psBy').textContent = '';
    $('psTheme').innerHTML = '';
    $('psStory').textContent = '';
  }

  function thanks(text) {
    $('psThanks').textContent = text;
  }

  function paintChips() {
    $('psChips').innerHTML = CHIPS.map(function(c) {
      return '<button type="button" class="ps-chipbtn' + (state.sent[state.ownerId + ':' + c[0]] ? ' is-on' : '') + '" data-chip="' + c[0] + '" data-critical>' +
        esc(c[1]) + '</button>';
    }).join('');
    document.querySelectorAll('[data-chip]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        send({kind: 'kind', chip: btn.getAttribute('data-chip')}, function(ok) {
          if (ok) {
            state.sent[state.ownerId + ':' + btn.getAttribute('data-chip')] = true;
            btn.classList.add('is-on');
            thanks('Sent. Kind words make developers happy.');
          }
        });
      });
    });
  }

  function send(report, done) {
    if (!state.ownerId) {
      return;
    }
    request('POST', '/class/api/carts/' + encodeURIComponent(state.ownerId) + '/report', {token: token(), report: report}, function(status, data) {
      if (!data || !data.ok) {
        thanks((data && data.error) || 'Could not send. Try again.');
        done(false);
        return;
      }
      done(true);
    });
  }

  function show(data) {
    var cart = data.cart;
    state.ownerId = data.ownerId;
    $('psApp').setAttribute('data-state', 'play');
    $('psApp').setAttribute('data-owner', data.ownerId);
    $('psWait').hidden = true;
    var f = ThinkaCartPlayer.facts(cart);
    $('psGame').textContent = f.title;
    $('psTagline').textContent = f.tagline;
    $('psBy').textContent = 'by ' + (data.owner || 'a classmate') + (data.easy && data.grade <= 3 ? ' · made for Grades 1–3 too' : '');
    $('psTheme').innerHTML = '<span>' + esc(THEME[cart.theme] || f.themeLabel) + '</span>' + f.colours.map(function(c) {
      return '<i style="background:' + c + '"></i>';
    }).join('');
    $('psStory').textContent = f.story ? f.story.slice(0, 140) : '';
    if (state.player) {
      state.player.stop();
    }
    var canvas = $('psCanvas');
    state.player = ThinkaCartPlayer.mount(canvas, cart, {seed: 11, onEvent: function(name, st) {
      $('psState').textContent = st.mode === 'play' ? 'Score ' + st.score + (st.lives !== undefined ? ' · lives ' + st.lives : '') + (st.over ? ' · ' + st.over : '') : 'Title screen';
    }, onCrash: function(why) {
      $('psState').textContent = why;
    }});
    state.player.start();
    $('psDid').value = '';
    $('psExpected').value = '';
    $('psGot').value = '';
    thanks('');
    paintChips();
    request('POST', '/class/api/carts/' + encodeURIComponent(data.ownerId) + '/play', {token: token()}, function() {});
  }

  function apply(data) {
    if (!data || !data.ok) {
      wait('Sign in first', 'Play-Swap needs you signed in to your class.');
      return;
    }
    $('psRound').textContent = 'Round ' + (Number(data.round) + 1);
    state.on = !!data.on;
    if (!data.on) {
      state.round = -1;
      wait('Play-Swap is not on', 'Your teacher starts it. Well played!');
      return;
    }
    if (!data.cart) {
      state.round = data.round;
      wait('Waiting for games', data.carts ? 'Only your own game is in the Arcade so far. Classmates are still launching.' :
        'Nobody has launched a game yet. They are on the way.');
      return;
    }
    if (data.ownerId !== state.ownerId || data.round !== state.round) {
      state.round = data.round;
      show(data);
    }
  }

  function poll() {
    if (!token()) {
      wait('Sign in first', 'Play-Swap needs you signed in to your class.');
      return;
    }
    request('GET', '/class/api/playswap?token=' + encodeURIComponent(token()), null, function(status, data) {
      apply(data);
    });
  }

  $('psRestart').addEventListener('click', function() {
    if (state.player) {
      state.player.restart();
    }
    $('psCanvas').focus();
  });
  $('psSend').addEventListener('click', function() {
    var did = $('psDid').value.trim();
    var got = $('psGot').value.trim();
    if (!did || !got) {
      thanks('Fill in "I did" and "It did" so the developer can find it.');
      return;
    }
    send({kind: 'bug', did: did, expected: $('psExpected').value.trim(), got: got}, function(ok) {
      if (ok) {
        thanks('Bug report sent. Thank you, tester!');
        $('psDid').value = '';
        $('psExpected').value = '';
        $('psGot').value = '';
      }
    });
  });
  $('psSwap').addEventListener('click', function() {
    request('POST', '/class/api/playswap/swap', {token: token()}, function(status, data) {
      apply(data);
    });
  });
  poll();
  setInterval(poll, 4000);
  // Mazes children made in the Thinka Quest Maze Maker on this laptop
  // (Cycle 17; it replaced Maze Worlds' Maze Maker, whose old Play-Swap
  // mazes still show and open in Thinka Quest).
  function loadLocalMazes() {
    var out = [];
    ['thinkaQuestMade', 'thinka_playswap_mazes'].forEach(function(key) {
      try {
        var raw = window.localStorage && localStorage.getItem(key);
        var arr = raw ? JSON.parse(raw) : [];
        if (Array.isArray(arr)) {
          arr.forEach(function(m) {
            if (m && m.id) out.push({id: key === 'thinka_playswap_mazes' ? 'old-' + String(m.id).replace(/[^a-z0-9-]/gi, '').toLowerCase().slice(0, 36) : m.id,
              title: m.title, author: m.author});
          });
        }
      } catch (e) {}
    });
    return out;
  }

  function renderPublishedMazes() {
    var shelf = $('psMazesShelf');
    if (!shelf) return;
    var list = loadLocalMazes();
    if (!list.length) {
      shelf.innerHTML = '';
      return;
    }
    var items = list.slice(0, 4).map(function(m) {
      return '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 12px;margin-top:6px;background:#FFFFFF;border:2px solid #E6DBC6;border-radius:10px;">' +
        '<div><strong style="color:#241C35;font-size:14px;">' + esc(m.title || 'A maze') + '</strong><div style="font-size:12px;color:#5B5170;">By ' + esc(m.author || 'a classmate') + '</div></div>' +
        '<a class="ps-btn" href="maze3d.html?custom=' + encodeURIComponent(m.id) + '" style="text-decoration:none;white-space:nowrap;">Play maze →</a>' +
      '</div>';
    }).join('');
    shelf.innerHTML = '<div style="font-size:12px;font-weight:800;color:#FF5A1F;letter-spacing:0.04em;text-transform:uppercase;">Thinka Quest mazes (' + list.length + ')' +
      ' · <a href="quest-maker.html" style="color:#FF5A1F;">Maze Maker</a></div>' + items;
  }

  renderPublishedMazes();
  window.ThinkaPlaySwap = {state: function() { return state; }, poll: poll, loadLocalMazes: loadLocalMazes, renderPublishedMazes: renderPublishedMazes};
})();
