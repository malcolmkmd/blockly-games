/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Games page (games.html): four group pills, one group on screen at a time,
 * so the page never scrolls at 1366×768.
 *
 * Progress, the Start / Continue / Play again labels, the games lock and the
 * Teacher pass all come from index/hub.js (the same code as the home page).
 *
 * Which group opens first: ?cat=<id>, else the group picked last in this
 * tab, else the first group with a game the child is part way through,
 * else Clicks & Keys.
 */
(function() {
  'use strict';

  var CATS = ['clicks', 'logic', 'bots', 'create'];
  var KEY = 'thinkaGamesCat';

  function $(id) {
    return document.getElementById(id);
  }

  function fromUrl() {
    var m = String(location.search || '').match(/[?&]cat=([a-z]+)/);
    return m && CATS.indexOf(m[1]) !== -1 ? m[1] : '';
  }

  function remembered() {
    try {
      var cat = sessionStorage.getItem(KEY) || '';
      return CATS.indexOf(cat) !== -1 ? cat : '';
    } catch (e) {
      return '';
    }
  }

  function inProgress() {
    var card = document.querySelector('.gm-card[data-state="going"]');
    return card ? card.getAttribute('data-cat') : '';
  }

  function show(cat, remember) {
    var i;
    for (i = 0; i < CATS.length; i++) {
      var on = CATS[i] === cat;
      var pill = $('pill-' + CATS[i]);
      var panel = $('cat-' + CATS[i]);
      if (pill) {
        pill.setAttribute('aria-selected', on ? 'true' : 'false');
        pill.classList.toggle('is-on', on);
        pill.tabIndex = on ? 0 : -1;
      }
      if (panel) {
        panel.hidden = !on;
      }
    }
    document.body.setAttribute('data-cat', cat);
    if (remember) {
      try {
        sessionStorage.setItem(KEY, cat);
      } catch (e) {
        // The group still switches for this page.
      }
    }
  }

  function bind() {
    var pills = document.querySelectorAll('.gm-pill');
    Array.prototype.forEach.call(pills, function(pill) {
      pill.addEventListener('click', function() {
        show(pill.getAttribute('data-cat'), true);
      });
      // Arrow keys move along the pills (tab list pattern).
      pill.addEventListener('keydown', function(event) {
        var at = CATS.indexOf(pill.getAttribute('data-cat'));
        var next = -1;
        if (event.key === 'ArrowRight') {
          next = (at + 1) % CATS.length;
        } else if (event.key === 'ArrowLeft') {
          next = (at + CATS.length - 1) % CATS.length;
        }
        if (next !== -1) {
          event.preventDefault();
          show(CATS[next], true);
          $('pill-' + CATS[next]).focus();
        }
      });
    });
  }

  /** Thinka Bot points at "Go to this week's lesson" on the lock card. */
  function mountBot() {
    var host = $('gamesLockBot');
    var lock = $('hubLock');
    if (!host || !lock || !window.ThinkaBot) {
      return;
    }
    window.ThinkaBot.mount(host, {id: 'gamesBot', pose: 'point'});
    lock.classList.add('has-bot');
  }

  function init() {
    bind();
    mountBot();
    // hub.js paints progress on DOMContentLoaded before this runs, so the
    // cards already carry data-state.
    show(fromUrl() || remembered() || inProgress() || CATS[0], false);
  }

  window.ThinkaGames = {CATS: CATS, show: show};

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
