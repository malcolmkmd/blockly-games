/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @fileoverview Arcade: five mouse and keyboard skill games with scores.
 *
 * Screens are chosen from the URL: no parameters is the home screen,
 * `?champions=1` is the leaderboard, and `?zone=pop&level=2` plays a level.
 *
 * Every zone shares one engine, one HUD, and one animation frame loop.
 * The loop only runs while a round is live, so the menus cost nothing.
 */
'use strict';

goog.provide('Arcade');

goog.require('Arcade.Beatmap');
goog.require('Arcade.Board');
goog.require('Arcade.Engine');
goog.require('Arcade.Levels');
goog.require('Arcade.Scoring');
goog.require('Arcade.html');
goog.require('BlocklyDialogs');
goog.require('BlocklyGames');
goog.require('ThinkaConfig');


/**
 * Zone being played, or null on a menu screen.
 * @type {Object}
 */
Arcade.zone = null;

/**
 * Level record being played, or null.
 * @type {Object}
 */
Arcade.level = null;

/**
 * Round bookkeeping, or null.
 * @type {Arcade.Engine}
 */
Arcade.engine = null;

/**
 * The live zone controller: {setup, update, onKey, teardown}.
 * @type {Object}
 * @private
 */
Arcade.play_ = null;

/**
 * requestAnimationFrame handle, 0 when idle.
 * @type {number}
 * @private
 */
Arcade.raf_ = 0;

/**
 * Overlay button callbacks.
 * @type {Function}
 * @private
 */
Arcade.overlayPrimary_ = null;

/**
 * @type {Function}
 * @private
 */
Arcade.overlaySecondary_ = null;


/**
 * Route to the right screen.
 */
function init() {
  // Same sequential locks as the other games. Level dots and a direct
  // URL go through BlocklyGames.initLevelLocks_ (the shared teacher
  // dialog). Zone tiles on this hub use that same dialog. A removed
  // password opens every level with no prompt. Each zone grew from four
  // levels to six, with the two new ones in front, so older saves are
  // shifted before any screen reads them.
  Arcade.Levels.migrateStorage(storage());
  if (BlocklyGames.getIntegerParamFromUrl('lesson', 0, 52)) {
    BlocklyGames.isLevelPlayable = function() {
      return true;
    };
  }

  if (BlocklyGames.getStringParamFromUrl('champions', '')) {
    initChampions();
    return;
  }
  const zone = Arcade.Levels.getZone(
      BlocklyGames.getStringParamFromUrl('zone', ''));
  if (!zone) {
    initHome();
    return;
  }
  initPlay(zone);
}

/**
 * Home screen: player name and the five zones.
 */
function initHome() {
  BlocklyGames.storageName = 'arcade';
  document.body.innerHTML = Arcade.html.home(
      {lang: BlocklyGames.LANG, html: BlocklyGames.IS_HTML},
      gameTitle(true),
      `<a class="arcade-link" id="arcadeChampionsLink" href="${arcadeUrl({champions: 1})}">Champions</a>`);
  document.body.classList.add('arcade-app');
  BlocklyGames.init(gameTitle(false));
  wireChrome();
  wireHelp(null);
  paintPlayerChip();
  paintZones();
}

/**
 * Champions board.
 */
function initChampions() {
  BlocklyGames.storageName = 'arcade';
  document.body.innerHTML = Arcade.html.champions(
      {lang: BlocklyGames.LANG, html: BlocklyGames.IS_HTML},
      gameTitle(true),
      `<a class="arcade-link" id="arcadeBackLink" href="${arcadeUrl({})}">Games</a>`);
  document.body.classList.add('arcade-app');
  BlocklyGames.init(gameTitle(false));
  wireChrome();
  wireHelp(null);
  paintChampions();
}

/**
 * One playable level.
 * @param {!Object} zone Zone record.
 */
function initPlay(zone) {
  Arcade.zone = zone;
  BlocklyGames.storageName = zone.storage;
  BlocklyGames.setMaxLevel(zone.levels.length);

  const level = Arcade.Levels.getLevel(zone, BlocklyGames.LEVEL);
  if (!level) {
    window.location = arcadeUrl({});
    return;
  }
  Arcade.level = level;

  document.body.innerHTML = Arcade.html.play(
      {
        lang: BlocklyGames.LANG,
        html: BlocklyGames.IS_HTML,
        level: BlocklyGames.LEVEL,
        maxLevel: BlocklyGames.MAX_LEVEL,
      },
      gameTitle(true),
      zone,
      `<a class="arcade-link" id="arcadeBackLink" href="${arcadeUrl({})}">Games</a>`);
  document.body.classList.add('arcade-app', 'arcade-app--' + zone.id);
  BlocklyGames.init(gameTitle(false));
  wireChrome();
  wireHelp(zone);

  text('arcadeKicker', zone.title + ' \u00b7 Level ' + BlocklyGames.LEVEL);
  text('arcadeLevelTitle', level.title);
  text('arcadeHint', level.hint);
  text('arcadeFoot', zone.input === 'mouse' ? 'Mouse game' :
      (zone.input === 'keys' ? 'Keyboard game' : 'Mouse and keyboard game'));
  if (window['ThinkaMetrics']) {
    window['ThinkaMetrics']['exerciseOpen']({
      'week': window['ThinkaMetrics']['lessonWeek']() || 1,
      'scene': zone.title + ' ' + BlocklyGames.LEVEL,
      'sceneIndex': BlocklyGames.LEVEL,
      'sceneTotal': zone.levels.length
    });
  }

  const top = Arcade.Board.top(Arcade.Board.load(storage()), levelId());
  text('arcadeBest', top.length ? String(top[0]['score']) : '-');

  Arcade.engine = new Arcade.Engine(level);
  paintHud();
  if (zone.id === 'pop') {
    attachPopFx_();
  }
  // A locked URL is already prompting via the shared lock pass. Wait for
  // that dialog before the how-to card or the Start key can cover it.
  // Level 1 of a locked zone is playable by the per-level rule, so that
  // case prompts here.
  settleLevelLock_();
}

/**
 * Game title from the language pack, with an English fallback.
 * @param {boolean} escape Escape HTML.
 * @returns {string} Title.
 */
function gameTitle(escape) {
  const pack = window['BlocklyGamesMsg'];
  if (pack && pack['Games.arcade']) {
    return BlocklyGames.getMsg('Games.arcade', escape);
  }
  return 'Arcade';
}

/**
 * Build an Arcade URL.
 * @param {!Object} opts Any of zone, level, champions.
 * @returns {string} URL.
 */
function arcadeUrl(opts) {
  const file = BlocklyGames.IS_HTML ? 'arcade.html' : 'arcade';
  let url = file + '?lang=' + BlocklyGames.LANG;
  if (opts.zone) {
    url += '&zone=' + encodeURIComponent(opts.zone);
    url += '&level=' + (opts.level || 1);
  }
  if (opts.champions) {
    url += '&champions=1';
  }
  const keep = ['lesson', 'band', 'lessonLevels', 'bonus', 'pattern', 'seed'];
  for (let i = 0; i < keep.length; i++) {
    const value = BlocklyGames.getStringParamFromUrl(keep[i], '');
    if (value) {
      url += '&' + keep[i] + '=' + encodeURIComponent(value);
    }
  }
  return url;
}

/**
 * Leaderboard key for the level on screen.
 * @returns {string} Level id.
 */
function levelId() {
  return Arcade.Levels.levelId(Arcade.zone.id, BlocklyGames.LEVEL);
}

/**
 * localStorage, or null when the browser refuses it.
 * @returns {Object} Storage.
 */
function storage() {
  try {
    return window.localStorage || null;
  } catch (e) {
    return null;
  }
}

/**
 * Set an element's text by id.
 * @param {string} id Element id.
 * @param {string} value Text.
 */
function text(id, value) {
  const el = BlocklyGames.getElementById(id);
  if (el) {
    el.textContent = value;
  }
}

/**
 * Language menu plus the tablet-friendly viewport.
 */
function wireChrome() {
  const languageMenu = BlocklyGames.getElementById('languageMenu');
  if (languageMenu) {
    languageMenu.addEventListener('change', BlocklyGames.changeLanguage, true);
  }
  // Classroom tablets should be able to zoom, not lock to Blockly's 725px.
  const viewport = document.querySelector('meta[name="viewport"]');
  if (viewport) {
    viewport.setAttribute('content',
        'width=device-width, initial-scale=1.0, user-scalable=yes');
  }
}

/**
 * Help button for the current screen.
 * @param {Object} zone Zone record, or null on a menu.
 */
function wireHelp(zone) {
  const help = BlocklyGames.getElementById('helpButton');
  if (!help) {
    return;
  }
  BlocklyGames.bindClick(help, function() {
    showOverlay({
      title: zone ? zone.title : 'How Arcade works',
      copy: zone ? zone.help :
          'Five games train your mouse and keyboard. Every level gives you ' +
          'a score: hits and streaks add points, misses take them away, and ' +
          'finishing early pays a time bonus. Add your name and your best ' +
          'score goes on the Champions board.',
      primary: 'OK',
    });
  });
}

/**
 * The signed-in child's name (class hub sign-in), or ''.
 * A signed-in child is never asked "Who is playing?".
 * @return {string}
 */
function signedInName_() {
  const cls = window['ThinkaClass'];
  const session = cls && cls['session'];
  if (!session) {
    return '';
  }
  return String(session['firstName'] || session['displayName'] || '').trim()
      .slice(0, 24);
}

/**
 * Who is playing: the signed-in child first, else the name typed here.
 * @return {string}
 */
function playerName_() {
  return signedInName_() || Arcade.Board.getPlayer(storage());
}

/**
 * Show who is playing, and let a tap change it (only when nobody is
 * signed in).
 */
function paintPlayerChip() {
  const button = BlocklyGames.getElementById('arcadePlayerName');
  if (!button) {
    return;
  }
  const signed = signedInName_();
  const name = playerName_();
  button.textContent = name || 'Tap to add your name';
  button.classList.toggle('is-empty', !name);
  button.classList.toggle('is-signed-in', !!signed);
  if (signed) {
    button.disabled = true;
    button.setAttribute('aria-label', 'Playing as ' + signed);
    return;
  }
  BlocklyGames.bindClick(button, function() {
    askName(name, function(saved) {
      paintPlayerChip();
      if (saved) {
        paintZones();
      }
    });
  });
}

/**
 * Fill the home screen with one card per zone.
 */
function paintZones() {
  const host = BlocklyGames.getElementById('arcadeZones');
  if (!host) {
    return;
  }
  host.textContent = '';
  const board = Arcade.Board.load(storage());
  for (let i = 0; i < Arcade.Levels.ZONE_IDS.length; i++) {
    const zone = Arcade.Levels.ZONES[Arcade.Levels.ZONE_IDS[i]];
    host.appendChild(zoneCard_(zone, board));
  }
}

/**
 * One hub tile: the zone, its six levels, and Play or Locked.
 * @param {!Object} zone Zone record.
 * @param {!Object} board Leaderboard data.
 * @returns {!Element} Card.
 * @private
 */
function zoneCard_(zone, board) {
  let done = 0;
  let stars = 0;
  let best = 0;
  for (let lv = 1; lv <= zone.levels.length; lv++) {
    if (BlocklyGames.loadFromLocalStorage(zone.storage, lv)) {
      done++;
    }
    stars += BlocklyGames.loadStars(zone.storage, lv);
    const top = Arcade.Board.top(board, Arcade.Levels.levelId(zone.id, lv));
    if (top.length) {
      best = Math.max(best, top[0]['score']);
    }
  }
  const open = zoneOpen_(zone);
  const card = document.createElement('div');
  card.className = 'arcade-zone-card arcade-zone-card--' + zone.id +
      (open ? '' : ' arcade-zone-card--locked');
  card.setAttribute('data-zone', zone.id);
  card.setAttribute('role', 'link');
  card.setAttribute('tabindex', '0');
  card.innerHTML =
      Arcade.html.zoneIcon(zone.id) +
      '<span class="arcade-zone-kicker">' + BlocklyGames.esc(zone.kicker) +
      '</span>' +
      '<span class="arcade-zone-title">' + BlocklyGames.esc(zone.title) +
      '</span>' +
      '<span class="arcade-zone-blurb">' + BlocklyGames.esc(zone.blurb) +
      '</span>' +
      '<span class="arcade-zone-meta">' +
      '<span class="arcade-zone-progress">' + done + ' / ' +
      zone.levels.length + '</span>' +
      '<span class="arcade-zone-stars">' + stars + ' \u2605</span>' +
      '</span>' +
      '<span class="arcade-zone-best">' +
      (best ? 'Top score ' + best : 'No scores yet') + '</span>' +
      '<span class="arcade-zone-go">' + (open ? 'Play' : 'Locked') + '</span>';
  const go = card.querySelector('.arcade-zone-go');
  const levels = document.createElement('div');
  levels.className = 'arcade-zone-levels';
  for (let lv = 1; lv <= zone.levels.length; lv++) {
    levels.appendChild(zoneLevelLink_(zone, lv));
  }
  card.insertBefore(levels, go);
  card.addEventListener('click', function(e) {
    if (eventInZoneLevels_(e.target)) {
      return;
    }
    openZone_(zone, card);
  });
  card.addEventListener('keydown', function(e) {
    if (eventInZoneLevels_(e.target)) {
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openZone_(zone, card);
    }
  });
  return card;
}

/**
 * True if the event started on a zone's level numbers.
 * parentNode walk so ADVANCED compile does not rename Element.closest.
 * @param {EventTarget} node Event target.
 * @returns {boolean} True if the target is inside the level row.
 * @private
 */
function eventInZoneLevels_(node) {
  while (node && node !== document.body) {
    if (node.classList && node.classList.contains('arcade-zone-levels')) {
      return true;
    }
    node = node.parentNode;
  }
  return false;
}

/**
 * Level number on a hub zone tile. A locked one asks for the password
 * instead of navigating.
 * @param {!Object} zone Zone record.
 * @param {number} level Level number.
 * @returns {!Element} Link.
 * @private
 */
function zoneLevelLink_(zone, level) {
  const link = document.createElement('a');
  link.className = 'level_number';
  link.href = arcadeUrl({zone: zone.id, level: level});
  link.textContent = String(level);
  link.setAttribute('data-level', String(level));
  if (BlocklyGames.loadFromLocalStorage(zone.storage, level)) {
    link.classList.add('level_done');
  }
  const stars = BlocklyGames.loadStars(zone.storage, level);
  if (stars) {
    link.classList.add('level_stars' + stars);
  }
  if (levelMayOpen_(zone, level)) {
    return link;
  }
  link.classList.add('level_locked');
  link.setAttribute('aria-label', 'Level ' + level + ', locked');
  const onLocked = function(e) {
    e.preventDefault();
    e.stopPropagation();
    if (BlocklyGames.awaitingTeacherUnlock) {
      return;
    }
    promptForLevel_(zone, level, link, function(ok) {
      if (ok) {
        window.location = link.href;
      }
    });
  };
  link.addEventListener('click', onLocked, true);
  link.addEventListener('touchend', onLocked, true);
  return link;
}

/**
 * Play the zone, or ask for the teacher password when it is locked.
 * @param {!Object} zone Zone record.
 * @param {!Element} origin Clicked card.
 * @private
 */
function openZone_(zone, origin) {
  if (zoneOpen_(zone)) {
    window.location = arcadeUrl({zone: zone.id, level: nextLevel(zone)});
    return;
  }
  if (BlocklyGames.awaitingTeacherUnlock) {
    return;
  }
  // Opening the zone unlocks its first level only, same as a Maze topic.
  promptForLevel_(zone, 1, origin, function(ok) {
    if (ok) {
      window.location = arcadeUrl({zone: zone.id, level: 1});
    }
  });
}

/**
 * Shared teacher-password dialog for one Arcade level.
 * The dialog records the unlock flag and nothing else, so a skipped
 * level stays unfinished on the hub.
 * @param {!Object} zone Zone record.
 * @param {number} level Level number.
 * @param {Element} origin Animation origin, or null.
 * @param {function(boolean)} callback Called with true if the level opened.
 * @private
 */
function promptForLevel_(zone, level, origin, callback) {
  const previous = BlocklyGames.storageName;
  BlocklyGames.storageName = zone.storage;
  BlocklyGames.promptTeacherUnlock_(level, origin, function(ok) {
    BlocklyGames.storageName = previous;
    callback(!!ok);
  });
}

/**
 * True if this zone may be entered without a password prompt.
 * @param {!Object} zone Zone record.
 * @returns {boolean} True if the zone is open.
 * @private
 */
function zoneOpen_(zone) {
  const index = Arcade.Levels.ZONE_IDS.indexOf(zone.id);
  return Arcade.Levels.isZoneOpen(
      index, storageSummary_, zoneLevel1Unlocked_,
      ThinkaConfig.isTeacherPasswordOn());
}

/**
 * True if this level may be played without a new password prompt.
 * @param {!Object} zone Zone record.
 * @param {number} level Level number.
 * @returns {boolean} True if the level is open.
 * @private
 */
function levelMayOpen_(zone, level) {
  if (BlocklyGames.getIntegerParamFromUrl('lesson', 0, 52)) {
    return true;
  }
  return Arcade.Levels.levelMayOpen(
      level, zoneOpen_(zone), ThinkaConfig.isTeacherPasswordOn(),
      function(lvl) {
        return !!BlocklyGames.loadFromLocalStorage(zone.storage, lvl);
      },
      function(lvl) {
        return BlocklyGames.hasTeacherUnlock(zone.storage, lvl);
      });
}

/**
 * Saved-progress summary for one zone storage name.
 * @param {string} storageName Zone storage name.
 * @returns {{total: number, done: number}} Summary.
 * @private
 */
function storageSummary_(storageName) {
  for (let i = 0; i < Arcade.Levels.ZONE_IDS.length; i++) {
    const zone = Arcade.Levels.ZONES[Arcade.Levels.ZONE_IDS[i]];
    if (zone.storage !== storageName) {
      continue;
    }
    let done = 0;
    for (let lv = 1; lv <= zone.levels.length; lv++) {
      if (BlocklyGames.loadFromLocalStorage(zone.storage, lv)) {
        done++;
      }
    }
    return {total: zone.levels.length, done: done};
  }
  return {total: 0, done: 0};
}

/**
 * True if a teacher unlocked level 1 of this zone.
 * @param {string} storageName Zone storage name.
 * @returns {boolean} True if unlocked.
 * @private
 */
function zoneLevel1Unlocked_(storageName) {
  return BlocklyGames.hasTeacherUnlock(storageName, 1);
}

/**
 * Bind Start, help, and keys once the level is actually open.
 * @private
 */
function wireRoundControls_() {
  const startButton = BlocklyGames.getElementById('arcadeStartButton');
  if (startButton) {
    BlocklyGames.bindClick(startButton, startRound);
  }
  const how = BlocklyGames.getElementById('arcadeHow');
  if (how) {
    BlocklyGames.bindClick(how, function() {
      showExplainer(false);
    });
  }
  const letsGo = BlocklyGames.getElementById('arcadeExplainGo');
  if (letsGo) {
    BlocklyGames.bindClick(letsGo, onExplainGo);
  }
  paintPopChrome_();
  const music = BlocklyGames.getElementById('arcadeMusic');
  if (music) {
    BlocklyGames.bindClick(music, function() {
      const sfx = window['ThinkaSfx'];
      if (sfx && sfx['toggle']) {
        sfx['toggle']();
      }
      paintPopChrome_();
    });
  }
  const relax = BlocklyGames.getElementById('arcadeRelax');
  if (relax) {
    BlocklyGames.bindClick(relax, function() {
      const store = storage();
      const next = arcadeRelaxOn_() ? 'off' : 'on';
      try {
        if (store) {
          store['arcade_pop_relax'] = next;
        }
      } catch (e) {
        // Ignore.
      }
      paintPopChrome_();
    });
  }
  document.addEventListener('keydown', onDocumentKey, true);
  window.addEventListener('blur', pauseOnBlur);
  if (Arcade.zone && !hasSeenExplainer(Arcade.zone)) {
    showExplainer(true);
  }
}

/**
 * Hold the round until a locked level is opened or the visit is cancelled.
 * @private
 */
function settleLevelLock_() {
  if (!Arcade.zone || levelMayOpen_(Arcade.zone, BlocklyGames.LEVEL)) {
    wireRoundControls_();
    return;
  }
  // initLevelLocks_ already opened the shared dialog for a locked level
  // number. Level 1 of a locked zone is not caught by that pass.
  if (!BlocklyGames.isLevelPlayable(Arcade.zone.storage, BlocklyGames.LEVEL)) {
    waitUntilPlayable_(function(ok) {
      if (ok) {
        wireRoundControls_();
      }
    });
    return;
  }
  const currentLocked = BlocklyGames.getElementById(
      'level' + BlocklyGames.LEVEL);
  if (currentLocked) {
    currentLocked.classList.add('level_locked');
  }
  promptForLevel_(Arcade.zone, BlocklyGames.LEVEL, null, function(ok) {
    if (!ok) {
      window.location = arcadeUrl({});
      return;
    }
    const current = BlocklyGames.getElementById('level' + BlocklyGames.LEVEL);
    if (current) {
      current.classList.remove('level_locked');
    }
    wireRoundControls_();
  });
}

/**
 * Poll until the shared password dialog closes.
 * @param {function(boolean)} callback Called with true if the level is open.
 * @private
 */
function waitUntilPlayable_(callback) {
  const wait = function() {
    if (BlocklyGames.awaitingTeacherUnlock) {
      window.setTimeout(wait, 40);
      return;
    }
    callback(!!(Arcade.zone &&
        levelMayOpen_(Arcade.zone, BlocklyGames.LEVEL)));
  };
  wait();
}

/**
 * First unfinished level that is actually playable, or 1.
 * @param {!Object} zone Zone record.
 * @returns {number} Level number.
 */
function nextLevel(zone) {
  for (let lv = 1; lv <= zone.levels.length; lv++) {
    if (!BlocklyGames.loadFromLocalStorage(zone.storage, lv) &&
        BlocklyGames.isLevelPlayable(zone.storage, lv)) {
      return lv;
    }
  }
  return 1;
}


// ---------------------------------------------------------------------------
// Round lifecycle
// ---------------------------------------------------------------------------

/**
 * Clear the stage and begin play.
 */
function startRound() {
  if (BlocklyGames.awaitingTeacherUnlock) {
    return;
  }
  const stage = BlocklyGames.getElementById('arcadeStage');
  if (!stage) {
    return;
  }
  // The Phaser layer (Pop) lives for the whole page; keep it across rounds.
  const phaserLayer = stage.querySelector('.pop-phaser-layer');
  stage.textContent = '';
  if (phaserLayer) {
    stage.appendChild(phaserLayer);
  }
  stage.classList.add('is-live');
  const comboHud = document.createElement('div');
  comboHud.className = 'arcade-combo-count';
  comboHud.id = 'arcadeComboCount';
  comboHud.hidden = !(Arcade.zone && Arcade.zone.id === 'pop');
  comboHud.textContent = '0x';
  stage.appendChild(comboHud);
  const botHud = document.createElement('div');
  botHud.className = 'veld-bot';
  botHud.id = 'veldBot';
  stage.appendChild(botHud);
  Arcade.engine = new Arcade.Engine(Arcade.level);
  Arcade.play_ = makeController(Arcade.zone.id);
  Arcade.engine.start(Date.now());
  Arcade.play_.setup();
  if (Arcade.zone && (Arcade.zone.id === 'pop' || Arcade.zone.id === 'drag' ||
      Arcade.zone.id === 'combo')) {
    paintVeldScene_();
    paintVeldBot_('idle');
  }
  stage.focus();
  paintHud();
  loop();
}

/**
 * Animation frame pump.  Runs only while a round is live.
 */
function loop() {
  Arcade.raf_ = window.requestAnimationFrame(function() {
    if (!Arcade.engine || Arcade.engine.ended) {
      return;
    }
    const now = Date.now();
    Arcade.play_.update(now);
    paintHud(now);
    if (Arcade.engine.isComplete() || Arcade.engine.isTimeUp(now)) {
      endRound();
      return;
    }
    loop();
  });
}

/**
 * Stop the pump.
 */
function stopLoop() {
  if (Arcade.raf_) {
    window.cancelAnimationFrame(Arcade.raf_);
    Arcade.raf_ = 0;
  }
}

/**
 * Leaving the tab mid-round would rack up misses, so end it cleanly.
 */
function pauseOnBlur() {
  if (Arcade.engine && Arcade.engine.started && !Arcade.engine.ended) {
    endRound();
  }
}

/**
 * Refresh the HUD.
 * @param {number=} nowMs Clock override.
 */
function paintHud(nowMs) {
  if (!Arcade.engine) {
    return;
  }
  const stats = Arcade.engine.stats(nowMs);
  text('arcadeScore', String(stats.score));
  text('arcadeStreak', String(stats.streak));
  text('arcadeLeft', String(Math.max(0, stats.rounds - stats.resolved)));
  const clock = BlocklyGames.getElementById('arcadeClock');
  if (clock) {
    const pct = stats.budgetMs ?
        Math.max(0, Math.min(100, (stats.msLeft / stats.budgetMs) * 100)) : 100;
    clock.style.width = pct + '%';
    clock.classList.toggle('is-low', pct < 25);
  }
}

/**
 * Finish the round: stop everything, save, and show the result.
 */
function endRound() {
  stopLoop();
  if (!Arcade.engine) {
    return;
  }
  Arcade.engine.finish(Date.now());
  if (Arcade.play_) {
    Arcade.play_.teardown();
  }
  const stage = BlocklyGames.getElementById('arcadeStage');
  if (stage) {
    stage.classList.remove('is-live');
  }
  const stats = Arcade.engine.stats();
  paintHud();
  saveProgress(stats);

  const player = playerName_();
  if (stats.score > 0 && !player) {
    askName('', function(saved) {
      if (saved) {
        recordScore(saved, stats.score);
      }
      showResult(stats);
    });
    return;
  }
  if (stats.score > 0 && player) {
    recordScore(player, stats.score);
  }
  showResult(stats);
}

/**
 * Record Arcade hits, misses, and stars for the class dashboard.
 * @param {!Object} stats Final stats.
 */
function noteArcadeMetric_(stats) {
  if (!window['ThinkaMetrics'] || !stats) {
    return;
  }
  const week = window['ThinkaMetrics']['lessonWeek']() || 1;
  const accuracy = Math.round(stats.accuracy || 0);
  const timeSec = stats.budgetMs ?
      Math.max(0, Math.round(((stats.budgetMs - (stats.msLeft || 0)) / 1000))) : 0;
  const scene = (Arcade.zone && Arcade.zone.title ? Arcade.zone.title : 'Arcade') +
      ' ' + BlocklyGames.LEVEL;
  if (!stats.stars) {
    window['ThinkaMetrics']['exerciseWrong']({
      'week': week,
      'scene': scene,
      'sceneIndex': BlocklyGames.LEVEL,
      'sceneTotal': Arcade.zone ? Arcade.zone.levels.length : 0
    });
  }
  window['ThinkaMetrics']['exerciseDone']({
    'week': week,
    'attempts': (stats.hits || 0) + (stats.misses || 0),
    'hits': stats.hits || 0,
    'misses': stats.misses || 0,
    'accuracyPct': accuracy,
    'accuracy': accuracy,
    'timeSec': timeSec,
    'stars': stats.stars || 0,
    'game': 'arcade',
    'level': scene,
    'scene': scene,
    'sceneIndex': BlocklyGames.LEVEL,
    'sceneTotal': Arcade.zone ? Arcade.zone.levels.length : 0,
    'finishedLesson': !!stats.stars
  });
}

/**
 * Mark the level complete and bank the stars.  A round worth no stars
 * leaves the level open, so the hub keeps showing it as unfinished.
 * @param {!Object} stats Final stats.
 */
function saveProgress(stats) {
  if (arcadeBonus_()) {
    if (window['ThinkaBonus'] && window['ThinkaBonus']['recordRound']) {
      window['ThinkaBonus']['recordRound']('t1w2', !!stats.stars);
    }
    return;
  }
  noteArcadeMetric_(stats);
  if (!stats.stars) {
    return;
  }
  const store = storage();
  if (store) {
    try {
      // setItem (not a property write) so class sync carries the finished
      // level to the class laptop: leaderboards and the parent report read it.
      store.setItem(BlocklyGames.storageName + BlocklyGames.LEVEL, JSON.stringify({
        'score': stats.score,
        'stars': stats.stars,
        'hits': stats.hits,
      }));
    } catch (e) {
      // Ignore quota / SecurityError; the stars below still try.
    }
  }
  BlocklyGames.saveStars(BlocklyGames.storageName, BlocklyGames.LEVEL,
      stats.stars);
}

/**
 * File a score on the class board.
 * @param {string} name Player name.
 * @param {number} score Final score.
 */
function recordScore(name, score) {
  const store = storage();
  const data = Arcade.Board.load(store);
  Arcade.Board.record(data, levelId(), name, score, Date.now());
  Arcade.Board.save(store, data);
}

/**
 * Ask for a name in the overlay.
 * @param {string} current Name to pre-fill.
 * @param {function(string)} callback Called with the saved name, or ''.
 */
function askName(current, callback) {
  showOverlay({
    title: 'Who is playing?',
    copy: 'Type your name so your scores land on the Champions board.',
    form: true,
    formValue: current || '',
    primary: 'Save',
    secondary: 'Not now',
    onPrimary: function() {
      const input = BlocklyGames.getElementById('arcadeNameInput');
      const saved = Arcade.Board.setPlayer(storage(), input ? input.value : '');
      callback(saved);
    },
    onSecondary: function() {
      callback('');
    },
  });
}

/**
 * Result card: stars, score, and the level's top five.
 * @param {!Object} stats Final stats.
 */
function showResult(stats) {
  const nextInZone = BlocklyGames.LEVEL + 1;
  const hasNext = nextInZone <= Arcade.zone.levels.length;
  const mastered = stats.stars >= 3;
  // Three stars opens the next level, or the next zone after the last one.
  const next = mastered ?
      Arcade.Levels.nextGame(Arcade.zone.id, BlocklyGames.LEVEL) : null;
  const again = arcadeUrl({zone: Arcade.zone.id, level: BlocklyGames.LEVEL});
  const home = arcadeUrl({});
  let title;
  if (!stats.done) {
    title = 'Out of time!';
  } else if (mastered) {
    title = 'Perfect run!';
  } else if (stats.stars) {
    title = 'Level clear!';
  } else {
    title = 'Good try!';
  }
  const copy = stats.score + ' points \u00b7 ' + stats.hits + ' of ' +
      stats.rounds + ' \u00b7 ' + Math.round(stats.accuracy) + '% accurate' +
      (stats.bestStreak > 1 ? ' \u00b7 best streak ' + stats.bestStreak : '');

  let primary = 'Play again';
  let go = again;
  if (next) {
    primary = 'Continue';
    go = arcadeUrl(next);
  } else if (hasNext && stats.stars) {
    primary = 'Next level';
    go = arcadeUrl({zone: Arcade.zone.id, level: nextInZone});
  } else if (mastered) {
    primary = 'Games';
    go = home;
  }
  const replaySecondary = mastered && !next;

  showOverlay({
    title: title,
    copy: copy,
    stars: stats.stars,
    board: Arcade.Board.top(Arcade.Board.load(storage()), levelId()),
    primary: primary,
    secondary: replaySecondary ? 'Play again' : 'Games',
    onPrimary: function() {
      window.location = go;
    },
    onSecondary: function() {
      window.location = replaySecondary ? again : home;
    },
  });
  paintPopResult_(stats);
  offerKeepGoing_(stats);
}

/**
 * Senior grade card, judgement counts, and timing tip. Foundation and
 * Intermediate see stars only.
 * @param {!Object} stats Final stats.
 */
function paintPopResult_(stats) {
  const gradeEl = BlocklyGames.getElementById('arcadeOverlayGrade');
  const countsEl = BlocklyGames.getElementById('arcadeOverlayCounts');
  const timingEl = BlocklyGames.getElementById('arcadeOverlayTiming');
  const tipEl = BlocklyGames.getElementById('arcadeOverlayTip');
  if (!gradeEl || !Arcade.zone || Arcade.zone.id !== 'pop') {
    if (gradeEl) {
      gradeEl.hidden = true;
    }
    return;
  }
  const counts = Arcade.popCounts_ || {perfect: 0, great: 0, ok: 0, miss: 0};
  const acc = Arcade.Beatmap.accuracy(counts);
  const full = !!Arcade.popFullCombo_ && (counts.miss || 0) === 0;
  if (arcadeBand_() === 'senior') {
    gradeEl.hidden = false;
    gradeEl.textContent = popGrade_(acc, full);
  } else {
    gradeEl.hidden = true;
  }
  if (countsEl) {
    countsEl.hidden = false;
    countsEl.innerHTML = '<span>' + counts.perfect + ' Perfect</span>' +
        '<span>' + counts.great + ' Great</span>' +
        '<span>' + counts.ok + ' OK</span>' +
        '<span>' + counts.miss + ' Miss</span>' +
        '<span>max ' + (Arcade.popMaxCombo_ || 0) + 'x</span>';
  }
  const offsets = Arcade.popOffsets_ || [];
  if (timingEl) {
    timingEl.hidden = false;
    const win = Arcade.Beatmap.windowsFor(arcadeBand_()).ok;
    const bins = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < offsets.length; i++) {
      const k = Math.max(0, Math.min(8,
          Math.floor((offsets[i] + win) / (2 * win) * 9)));
      bins[k]++;
    }
    const peak = Math.max.apply(null, bins.concat([1]));
    timingEl.innerHTML = bins.map(function(v) {
      return '<i style="height:' + Math.round(v / peak * 100) + '%"></i>';
    }).join('');
  }
  if (tipEl) {
    let avg = 0;
    if (offsets.length) {
      for (let i = 0; i < offsets.length; i++) {
        avg += offsets[i];
      }
      avg /= offsets.length;
    }
    tipEl.hidden = false;
    tipEl.textContent = !offsets.length ? 'Wait for the ring, then click.' :
        (avg < -25 ? 'You click a little early. Wait for the ring!' :
            (avg > 25 ? 'You click a little late. Click as the ring touches.' :
                'Your timing is right on the beat.'));
  }
}

/**
 * After a lesson exercise, offer Keep going before Done.
 * Uses the shared bonus framework when it is on the page.
 * @param {!Object} stats Final stats.
 */
function offerKeepGoing_(stats) {
  const week = window['ThinkaMetrics'] && window['ThinkaMetrics']['lessonWeek']();
  if (!week || arcadeBonus_() || !stats.stars) {
    return;
  }
  const need = Number(BlocklyGames.getStringParamFromUrl('lessonLevels', '1')) || 1;
  if (Arcade.zone && Arcade.zone.id === 'pop' && BlocklyGames.LEVEL < need) {
    return;
  }
  const bonus = window['ThinkaBonus'];
  if (bonus && bonus['offerKeepGoing']) {
    bonus['offerKeepGoing']({
      'week': week,
      'lessonId': 't1w2',
      'band': arcadeBand_(),
      'game': Arcade.zone ? Arcade.zone.id : '',
      'level': BlocklyGames.LEVEL,
    });
  }
}


// ---------------------------------------------------------------------------
// Champions board
// ---------------------------------------------------------------------------

/**
 * Render the overall table and one table per level.
 */
function paintChampions() {
  const data = Arcade.Board.load(storage());
  const overall = BlocklyGames.getElementById('arcadeOverall');
  if (overall) {
    const rows = Arcade.Board.champions(data, Arcade.Levels.allLevelIds());
    overall.textContent = '';
    if (!rows.length) {
      overall.appendChild(emptyNote(
          'No scores yet. Play a level and add your name.'));
    } else {
      overall.appendChild(scoreTable(rows.map(function(row, i) {
        return {
          rank: i + 1,
          name: row['name'],
          score: row['total'],
          note: row['levels'] + (row['levels'] === 1 ? ' level' : ' levels'),
        };
      })));
    }
  }

  const host = BlocklyGames.getElementById('arcadeBoards');
  if (!host) {
    return;
  }
  host.textContent = '';
  for (let i = 0; i < Arcade.Levels.ZONE_IDS.length; i++) {
    const zone = Arcade.Levels.ZONES[Arcade.Levels.ZONE_IDS[i]];
    for (let lv = 1; lv <= zone.levels.length; lv++) {
      const entries = Arcade.Board.top(
          data, Arcade.Levels.levelId(zone.id, lv));
      const card = document.createElement('div');
      card.className = 'arcade-board-card arcade-board-card--' + zone.id;
      const heading = document.createElement('h3');
      heading.className = 'arcade-board-title';
      heading.textContent = zone.title + ' ' + lv;
      const sub = document.createElement('p');
      sub.className = 'arcade-board-sub';
      sub.textContent = zone.levels[lv - 1].title;
      card.appendChild(heading);
      card.appendChild(sub);
      if (!entries.length) {
        card.appendChild(emptyNote('No scores yet.'));
      } else {
        card.appendChild(scoreTable(entries.map(function(entry, n) {
          return {rank: n + 1, name: entry['name'], score: entry['score'],
                  note: ''};
        })));
      }
      host.appendChild(card);
    }
  }
}

/**
 * A short "nothing here yet" line.
 * @param {string} copy Message.
 * @returns {!Element} Paragraph.
 */
function emptyNote(copy) {
  const p = document.createElement('p');
  p.className = 'arcade-board-empty';
  p.textContent = copy;
  return p;
}

/**
 * Build a ranked table.  Names go in through textContent, never HTML.
 * @param {!Array<!Object>} rows Records of {rank, name, score, note}.
 * @returns {!Element} Table.
 */
function scoreTable(rows) {
  const table = document.createElement('table');
  table.className = 'arcade-score-table';
  for (let i = 0; i < rows.length; i++) {
    const tr = document.createElement('tr');
    const rank = document.createElement('td');
    rank.className = 'arcade-score-rank';
    rank.textContent = String(rows[i].rank);
    const name = document.createElement('td');
    name.className = 'arcade-score-name';
    name.textContent = rows[i].name;
    if (rows[i].note) {
      const note = document.createElement('span');
      note.className = 'arcade-score-note';
      note.textContent = rows[i].note;
      name.appendChild(note);
    }
    const score = document.createElement('td');
    score.className = 'arcade-score-points';
    score.textContent = String(rows[i].score);
    tr.appendChild(rank);
    tr.appendChild(name);
    tr.appendChild(score);
    table.appendChild(tr);
  }
  return table;
}


// ---------------------------------------------------------------------------
// Overlay
// ---------------------------------------------------------------------------

/**
 * Show the shared modal.
 * @param {!Object} opts Overlay options.
 */
function showOverlay(opts) {
  if (BlocklyGames.awaitingTeacherUnlock) {
    return;
  }
  const overlay = BlocklyGames.getElementById('arcadeOverlay');
  const title = BlocklyGames.getElementById('arcadeOverlayTitle');
  const copy = BlocklyGames.getElementById('arcadeOverlayCopy');
  const stars = BlocklyGames.getElementById('arcadeOverlayStars');
  const boardBox = BlocklyGames.getElementById('arcadeOverlayBoard');
  const form = BlocklyGames.getElementById('arcadeNameForm');
  const input = BlocklyGames.getElementById('arcadeNameInput');
  const primary = BlocklyGames.getElementById('arcadeOverlayPrimary');
  const secondary = BlocklyGames.getElementById('arcadeOverlaySecondary');
  if (!overlay || !title || !copy || !primary || !secondary) {
    return;
  }
  title.textContent = opts.title || '';
  copy.textContent = opts.copy || '';

  stars.textContent = '';
  if (opts.stars) {
    for (let i = 1; i <= 3; i++) {
      const star = document.createElement('span');
      star.className = i <= opts.stars ? 'arcade-star is-on' : 'arcade-star';
      star.textContent = '\u2605';
      stars.appendChild(star);
    }
  }

  boardBox.textContent = '';
  if (opts.board && opts.board.length) {
    const heading = document.createElement('p');
    heading.className = 'arcade-board-sub';
    heading.textContent = 'Top scores on this level';
    boardBox.appendChild(heading);
    boardBox.appendChild(scoreTable(opts.board.map(function(entry, i) {
      return {rank: i + 1, name: entry['name'], score: entry['score'],
              note: ''};
    })));
  }

  if (form) {
    form.hidden = !opts.form;
    if (opts.form && input) {
      input.value = opts.formValue || '';
      form.onsubmit = function(e) {
        e.preventDefault();
        primary.click();
      };
    }
  }

  primary.textContent = opts.primary || 'OK';
  if (opts.secondary) {
    secondary.hidden = false;
    secondary.textContent = opts.secondary;
  } else {
    secondary.hidden = true;
  }
  Arcade.overlayPrimary_ = opts.onPrimary || null;
  Arcade.overlaySecondary_ = opts.onSecondary || null;
  primary.onclick = function() {
    hideOverlay();
    if (Arcade.overlayPrimary_) {
      Arcade.overlayPrimary_();
    }
  };
  secondary.onclick = function() {
    hideOverlay();
    if (Arcade.overlaySecondary_) {
      Arcade.overlaySecondary_();
    }
  };
  overlay.hidden = false;
  if (opts.form && input) {
    window.setTimeout(function() {
      input.focus();
      input.select();
    }, 50);
  }
}

/**
 * Hide the overlay.
 */
function hideOverlay() {
  const overlay = BlocklyGames.getElementById('arcadeOverlay');
  if (overlay) {
    overlay.hidden = true;
  }
}

/**
 * True while a modal is covering the playfield.
 * @returns {boolean} True if open.
 */
function overlayOpen() {
  const overlay = BlocklyGames.getElementById('arcadeOverlay');
  return !!(overlay && !overlay.hidden);
}

/**
 * True while the how-to card is covering the playfield.
 * @returns {boolean} True if the explainer is open.
 */
function explainerOpen() {
  const card = BlocklyGames.getElementById('arcadeExplain');
  return !!(card && !card.hidden);
}

/**
 * True once this zone's how-to card has been dismissed on this browser.
 * @param {!Object} zone Zone record.
 * @returns {boolean} True if the child has already seen it.
 */
function hasSeenExplainer(zone) {
  if (BlocklyGames.getIntegerParamFromUrl('lesson', 0, 52)) {
    return true;
  }
  const store = storage();
  if (!store || !zone) {
    return false;
  }
  try {
    return !!store[ThinkaConfig.explainedKey(zone.storage)];
  } catch (e) {
    return false;
  }
}

/**
 * Remember that this game type's how-to card has been read.
 * @param {!Object} zone Zone record.
 */
function markExplainerSeen(zone) {
  const store = storage();
  if (!store || !zone) {
    return;
  }
  try {
    store[ThinkaConfig.explainedKey(zone.storage)] = '1';
  } catch (e) {
    // Quota or SecurityError. The card can show again next visit.
  }
}

/**
 * A round is on screen and still going.
 * @returns {boolean} True if play is live.
 * @private
 */
function roundIsLive_() {
  return !!(Arcade.engine && Arcade.engine.started && !Arcade.engine.ended &&
      Arcade.play_);
}

/**
 * Keep the playfield from taking clicks or keys while the card is up.
 * @param {boolean} locked True to freeze the page behind the card.
 * @private
 */
function setPageInert_(locked) {
  const page = document.querySelector('.arcade-page');
  const header = document.querySelector('.thinka-header') ||
      document.querySelector('.veld-top');
  // Quoted so ADVANCED compile keeps the DOM property name.
  if (page) {
    page['inert'] = locked;
  }
  if (header) {
    header['inert'] = locked;
  }
}

/**
 * Fill and open the how-to card.  The round stays put until Let's go.
 * @param {boolean=} auto True when this is the automatic first-play open.
 */
function showExplainer(auto) {
  if (BlocklyGames.awaitingTeacherUnlock) {
    return;
  }
  const card = BlocklyGames.getElementById('arcadeExplain');
  const zone = Arcade.zone;
  if (!card || !zone || !zone.explainer) {
    return;
  }
  text('arcadeExplainTitle', zone.title);
  text('arcadeExplainGoal', zone.explainer.goal);
  const steps = BlocklyGames.getElementById('arcadeExplainSteps');
  if (steps) {
    steps.textContent = '';
    const list = zone.explainer.steps || [];
    for (let i = 0; i < list.length; i++) {
      steps.appendChild(explainerStep_(list[i]));
    }
  }
  const go = BlocklyGames.getElementById('arcadeExplainGo');
  if (go) {
    go.textContent = roundIsLive_() ? 'Back to the game' : "Let's go";
  }
  card.hidden = false;
  setPageInert_(true);
  if (go) {
    go.focus();
  }
  if (auto) {
    card.setAttribute('data-first', '1');
  }
}

/**
 * One control row: key faces or a pointer mark, plus the sentence.
 * @param {!Object} step Step record from the zone explainer.
 * @returns {!Element} Row.
 * @private
 */
function explainerStep_(step) {
  const row = document.createElement('div');
  row.className = 'arcade-explain-step';
  const controls = document.createElement('div');
  controls.className = 'arcade-explain-controls';
  if (step.kind === 'keys') {
    const keys = step.keys || [];
    for (let i = 0; i < keys.length; i++) {
      const key = document.createElement('kbd');
      key.className = 'arcade-key';
      key.textContent = keys[i];
      controls.appendChild(key);
    }
  } else {
    const icon = document.createElement('span');
    icon.innerHTML = Arcade.html.pointerIcon();
    controls.appendChild(icon);
  }
  const copy = document.createElement('p');
  copy.textContent = step.text || '';
  row.appendChild(controls);
  row.appendChild(copy);
  return row;
}

/**
 * Let's go / Enter / Space.  Starts the round only when one is not already
 * running, so reopening the card mid-game does not wipe it.
 */
function onExplainGo() {
  const card = BlocklyGames.getElementById('arcadeExplain');
  if (!card || card.hidden) {
    return;
  }
  const live = roundIsLive_();
  card.hidden = true;
  card.removeAttribute('data-first');
  setPageInert_(false);
  if (Arcade.zone) {
    markExplainerSeen(Arcade.zone);
  }
  if (!live && !overlayOpen()) {
    startRound();
  }
}


// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------

/**
 * Feed key presses to the live zone.
 * @param {!Event} e Keyboard event.
 */
function onDocumentKey(e) {
  if (BlocklyGames.awaitingTeacherUnlock) {
    return;
  }
  const target = e.target;
  if (target && target.id === 'teacherUnlockPassword') {
    return;
  }
  if (explainerOpen()) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      onExplainGo();
    }
    return;
  }
  if (overlayOpen()) {
    return;
  }
  if (target && (target.id === 'arcadeNameInput' ||
      target.id === 'languageMenu')) {
    return;
  }
  if (!Arcade.engine || !Arcade.play_ || Arcade.engine.ended) {
    // Space or Enter starts the round from the keyboard.
    if ((e.key === ' ' || e.key === 'Enter') &&
        BlocklyGames.getElementById('arcadeStartButton')) {
      e.preventDefault();
      startRound();
    }
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) {
    return;
  }
  if (Arcade.play_.onKey) {
    Arcade.play_.onKey(e);
  }
}


// ---------------------------------------------------------------------------
// Stage helpers
// ---------------------------------------------------------------------------

/**
 * The playfield element.
 * @returns {Element} Stage.
 */
function stage() {
  return BlocklyGames.getElementById('arcadeStage');
}

/**
 * Add an element to the stage.
 * @param {string} className Class names.
 * @param {string=} tag Tag name, default div.
 * @returns {!Element} The new element.
 */
function addToStage(className, tag) {
  const el = document.createElement(tag || 'div');
  el.className = className;
  stage().appendChild(el);
  return el;
}

/**
 * Cut-paper dusk veld behind the play pieces.
 * @private
 */
function paintVeldScene_() {
  const host = stage();
  if (!host || host.querySelector('.veld-scene')) {
    return;
  }
  const scene = document.createElement('div');
  scene.className = 'veld-scene';
  scene.setAttribute('aria-hidden', 'true');
  scene.innerHTML =
      '<svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice">' +
      '<rect width="800" height="600" fill="#1B1530"/>' +
      '<circle cx="690" cy="78" r="28" fill="#FFE066" stroke="#241C35" stroke-width="4"/>' +
      '<path d="M0 360 C120 300 220 340 340 310 C480 270 560 330 800 290 L800 600 L0 600 Z" fill="#2A2147"/>' +
      '<path d="M0 430 C160 390 280 450 430 410 C580 370 680 430 800 400 L800 600 L0 600 Z" fill="#241C35"/>' +
      '<g fill="#1B1530" stroke="#241C35" stroke-width="3">' +
      '<path d="M90 430 L118 250 L146 430 Z"/>' +
      '<ellipse cx="118" cy="248" rx="78" ry="22"/>' +
      '<path d="M620 450 L652 230 L684 450 Z"/>' +
      '<ellipse cx="652" cy="228" rx="92" ry="24"/>' +
      '</g>' +
      '<g fill="#3A2F5E">' +
      '<path d="M0 520 L40 470 L70 530 L110 455 L150 540 L190 480 L230 545 L280 460 L330 540 L380 490 L430 550 L490 470 L540 545 L600 485 L650 540 L710 465 L760 535 L800 500 L800 600 L0 600 Z"/>' +
      '</g>' +
      '<g fill="#FFE066">' +
      '<circle cx="210" cy="180" r="5"/><circle cx="360" cy="140" r="4"/>' +
      '<circle cx="480" cy="200" r="6"/><circle cx="150" cy="250" r="3"/>' +
      '</g></svg>';
  host.insertBefore(scene, host.firstChild);
}

/**
 * Thinka Bot in the corner of the veld HUD.
 * @param {string=} pose Pose name.
 * @private
 */
function paintVeldBot_(pose) {
  const host = BlocklyGames.getElementById('veldBot');
  const bot = window['ThinkaBot'];
  if (!host || !bot || !bot['mount']) {
    return;
  }
  host.hidden = false;
  if (!host.querySelector('.tb')) {
    bot['mount'](host, {'pose': pose || 'idle'});
  } else if (bot['setPose']) {
    bot['setPose'](host.querySelector('.tb'), pose || 'idle');
  }
}

/**
 * Sun and Ember spark burst at a hit.
 * @param {number} fx Horizontal fraction.
 * @param {number} fy Vertical fraction.
 * @private
 */
function burstHit_(fx, fy) {
  const burst = addToStage('arcade-burst');
  placeAt(burst, fx, fy);
  for (let i = 0; i < 6; i++) {
    const spark = document.createElement('i');
    const ang = (i / 6) * Math.PI * 2;
    spark.style.left = Math.round(Math.cos(ang) * 22) + 'px';
    spark.style.top = Math.round(Math.sin(ang) * 22) + 'px';
    if (i % 2) {
      spark.style.background = 'var(--ember)';
    }
    burst.appendChild(spark);
  }
  window.setTimeout(function() {
    if (burst.parentNode) {
      burst.parentNode.removeChild(burst);
    }
  }, 280);
  const trail = addToStage('arcade-trail');
  placeAt(trail, fx, fy);
  window.setTimeout(function() {
    if (trail.parentNode) {
      trail.parentNode.removeChild(trail);
    }
  }, 420);
}

/**
 * Place an element by its centre, as a fraction of the stage.
 * @param {!Element} el Element.
 * @param {number} fx Horizontal fraction 0-1.
 * @param {number} fy Vertical fraction 0-1.
 */
function placeAt(el, fx, fy) {
  el.style.left = (fx * 100) + '%';
  el.style.top = (fy * 100) + '%';
}

/**
 * A random centre that keeps an element of this size fully on stage.
 * @param {number} sizePx Element width and height.
 * @returns {!Object} {x, y} fractions.
 */
function randomSpot(sizePx) {
  const rect = stage().getBoundingClientRect();
  const marginX = rect.width ? Math.min(0.45, (sizePx / 2 + 8) / rect.width) : 0.1;
  const marginY = rect.height ? Math.min(0.45, (sizePx / 2 + 8) / rect.height) : 0.1;
  return {
    x: marginX + Math.random() * (1 - marginX * 2),
    y: marginY + Math.random() * (1 - marginY * 2),
  };
}

/**
 * Pick a random character from a pool.
 * @param {string} pool Characters.
 * @returns {string} One character.
 */
function randomKey(pool) {
  return pool.charAt(Math.floor(Math.random() * pool.length));
}

/**
 * Shuffle in place (Fisher-Yates).
 * @param {!Array} list List to shuffle.
 * @returns {!Array} The same list.
 */
function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const swap = list[i];
    list[i] = list[j];
    list[j] = swap;
  }
  return list;
}

/**
 * Briefly flash the stage to show a mistake.
 */
function flashMiss() {
  const el = stage();
  if (!el) {
    return;
  }
  // Mistakes are Jacaranda purple, never red, and the stage does not shake.
  el.classList.add('is-try');
  el.classList.add('is-wrong');
  window.setTimeout(function() {
    el.classList.remove('is-try');
    el.classList.remove('is-wrong');
  }, 170);
}

/**
 * Pop a floating "+points" label where the action happened.
 * @param {number} fx Horizontal fraction.
 * @param {number} fy Vertical fraction.
 * @param {string} label Text.
 * @param {boolean} good True for a hit, false for a miss.
 */
function floatLabel(fx, fy, label, good) {
  const pfx = popFx_();
  if (pfx) {
    pfx['float'](fx, fy, label, good);
  }
  const el = addToStage('arcade-float' + (good ? '' : ' arcade-float--bad'));
  el.textContent = label;
  placeAt(el, fx, fy);
  window.setTimeout(function() {
    if (el.parentNode) {
      el.parentNode.removeChild(el);
    }
  }, 620);
}


// ---------------------------------------------------------------------------
// Zone controllers
// ---------------------------------------------------------------------------

/**
 * Build the controller for a zone.
 * @param {string} zoneId Zone id.
 * @returns {!Object} Controller.
 */
function makeController(zoneId) {
  switch (zoneId) {
    case 'pop':
      return popController();
    case 'drag':
      return dragController();
    case 'catch':
      return catchController();
    case 'zap':
      return zapController();
    default:
      return comboController();
  }
}

/**
 * Band for this visit: URL, signed-in grade, or saved lesson band.
 * @returns {string} foundation, intermediate, or senior.
 */
function arcadeBand_() {
  const fromUrl = BlocklyGames.getStringParamFromUrl('band', '');
  if (fromUrl === 'foundation' || fromUrl === 'intermediate' ||
      fromUrl === 'senior') {
    return fromUrl;
  }
  if (window['ThinkaLessons'] && window['ThinkaLessons']['resolveBand']) {
    return window['ThinkaLessons']['resolveBand']()['band'] || 'foundation';
  }
  return 'foundation';
}

/**
 * True when this round is bonus play and must not touch lesson stars.
 * @returns {boolean} Bonus round.
 */
function arcadeBonus_() {
  return BlocklyGames.getStringParamFromUrl('bonus', '') === '1' ||
      !!BlocklyGames.getStringParamFromUrl('pattern', '');
}

/**
 * Relax is on by default for Grades 1-3, and stays optional for others.
 * @returns {boolean} Relax mode.
 */
function arcadeRelaxOn_() {
  const store = storage();
  try {
    const raw = store && store['arcade_pop_relax'];
    if (raw === 'on') {
      return true;
    }
    if (raw === 'off') {
      return false;
    }
  } catch (e) {
    // Storage blocked.
  }
  return arcadeBand_() === 'foundation';
}

/**
 * Last stars saved for this zone level, or 0.
 * @returns {number} Stars.
 */
function lastStars_() {
  try {
    const raw = BlocklyGames.loadFromLocalStorage(
        Arcade.zone.storage, BlocklyGames.LEVEL);
    if (!raw) {
      return 0;
    }
    const data = JSON.parse(raw);
    return data && data.stars ? data.stars : 0;
  } catch (e) {
    return 0;
  }
}

const POP_MUSIC_KEY = 'arcade_pop_music';

/**
 * Paint the music and Relax chips on Firefly Pop.
 */
function paintPopChrome_() {
  const music = BlocklyGames.getElementById('arcadeMusic');
  const relax = BlocklyGames.getElementById('arcadeRelax');
  const combo = BlocklyGames.getElementById('arcadeComboCount');
  const veld = Arcade.zone && (Arcade.zone.id === 'pop' ||
      Arcade.zone.id === 'drag' || Arcade.zone.id === 'combo');
  if (music) {
    music.hidden = !(Arcade.zone && Arcade.zone.id === 'pop');
    const sfx = window['ThinkaSfx'];
    const on = !(sfx && sfx['muted'] && sfx['muted']());
    music.textContent = on ? '♪ Music on' : '♪ Music off';
    music.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  if (relax) {
    relax.hidden = !(Arcade.zone && Arcade.zone.id === 'pop');
    const onRelax = arcadeRelaxOn_();
    relax.textContent = onRelax ? 'Relax: on' : 'Relax: off';
    relax.setAttribute('aria-pressed', onRelax ? 'true' : 'false');
  }
  if (combo) {
    combo.hidden = !(Arcade.zone && Arcade.zone.id === 'pop');
  }
  if (veld) {
    document.body.setAttribute('data-world', 'veld');
    document.body.setAttribute('data-band', arcadeBand_());
    paintVeldScene_();
    paintVeldBot_('idle');
  }
}

/**
 * Phaser 3 drawing layer for Pop (arcade/src/pop-phaser.js), or null.
 * @type {Object}
 * @private
 */
Arcade.popFx_ = null;

/**
 * Mount the Phaser stage for Pop. It draws only: this controller still
 * owns timing, judging and scoring, and its DOM buttons stay the hit
 * targets. If Phaser cannot start, the DOM pieces keep drawing.
 * @private
 */
function attachPopFx_() {
  const lib = window['ThinkaPopPhaser'];
  const host = stage();
  if (!lib || !lib['attach'] || !host || Arcade.popFx_) {
    return;
  }
  Arcade.popFx_ = lib['attach'](host, {});
}

/**
 * The Phaser layer when it is drawing this round, else null.
 * @returns {Object} Renderer.
 * @private
 */
function popFx_() {
  const fx = Arcade.popFx_;
  return fx && fx['active']() ? fx : null;
}

/**
 * Letter grade from PR #9, extended with D and a full-combo S.
 * @param {number} accuracy Percent.
 * @param {boolean} fullCombo No misses.
 * @returns {string} Grade letter.
 */
function popGrade_(accuracy, fullCombo) {
  return Arcade.Beatmap.grade(accuracy, fullCombo);
}

/**
 * Pop: Firefly Pop on PR #9's controller shape, restyled for the veld.
 * @returns {!Object} Controller.
 */
function popController() {
  const level = Arcade.level;
  const engine = Arcade.engine;
  const band = arcadeBand_();
  const relax = arcadeRelaxOn_();
  const bonus = arcadeBonus_();
  const path = bonus ? 'fast' : Arcade.Beatmap.pathFor(lastStars_(), 0);
  let seed = Number(BlocklyGames.getStringParamFromUrl('seed', ''));
  if (!(seed > 0)) {
    seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
  }
  Arcade.lastSeed_ = seed;
  const patternId = BlocklyGames.getStringParamFromUrl('pattern', '');
  let map;
  if (patternId && window['ThinkaBonusPointer'] &&
      window['ThinkaBonusPointer']['loadPattern']) {
    map = window['ThinkaBonusPointer']['loadPattern'](patternId);
  }
  if (!map || !map.notes) {
    map = Arcade.Beatmap.generate(seed, {
      level: bonus ? Math.min(6, BlocklyGames.LEVEL + 1) : BlocklyGames.LEVEL,
      rounds: bonus ? Math.max(level.rounds, 12) : level.rounds,
      size: level.size,
      band: band,
      moths: bonus ? Math.max(level.bombs || 0, 3) : (level.bombs || 0),
      path: path,
    });
  }
  engine.rounds = map.notes.length;
  const windows = Arcade.Beatmap.windowsFor(band);
  const live = [];
  const counts = {perfect: 0, great: 0, ok: 0, miss: 0};
  const offsets = [];
  let startedAt = 0;
  let holdNote = null;
  let pointer = {x: 0.5, y: 0.5};
  let holding = false;
  let combo = 0;
  let maxCombo = 0;
  let fxSeq = 0;
  Arcade.popCounts_ = counts;
  Arcade.popOffsets_ = offsets;
  Arcade.popMaxCombo_ = 0;
  Arcade.popFullCombo_ = true;

  function dropEl(el) {
    if (el && el.parentNode) {
      el.parentNode.removeChild(el);
    }
  }

  function clearLive(note) {
    dropEl(note && note.el);
    dropEl(note && note.ring);
    dropEl(note && note.pathEl);
    dropEl(note && note.end);
    dropEl(note && note.follow);
  }

  function paintCombo() {
    const el = BlocklyGames.getElementById('arcadeComboCount');
    if (el) {
      el.hidden = false;
      el.textContent = combo + 'x';
      if (combo >= 5) {
        el.classList.add('is-glow');
      } else {
        el.classList.remove('is-glow');
      }
    }
    Arcade.popMaxCombo_ = maxCombo;
    const fx = popFx_();
    if (fx) {
      fx['combo'](combo);
    }
  }

  function pointerFrac_(e) {
    const box = stage().getBoundingClientRect();
    return {
      x: box.width ? (e.clientX - box.left) / box.width : 0,
      y: box.height ? (e.clientY - box.top) / box.height : 0,
    };
  }

  function placeSliderPath_(pathEl, path) {
    const box = stage().getBoundingClientRect();
    const dx = (path[4] - path[0]) * box.width;
    const dy = (path[5] - path[1]) * box.height;
    const len = Math.sqrt(dx * dx + dy * dy);
    const ang = Math.atan2(dy, dx) * 180 / Math.PI;
    pathEl.style.left = (path[0] * 100) + '%';
    pathEl.style.top = (path[1] * 100) + '%';
    pathEl.style.width = len + 'px';
    pathEl.style.transform = 'translate(0, -50%) rotate(' + ang + 'deg)';
  }

  function spawnNote(note, now) {
    const el = addToStage('arcade-hit arcade-hit--' + note.kind, 'button');
    el.type = 'button';
    el.style.width = note.size + 'px';
    el.style.height = note.size + 'px';
    el.textContent = String(note.n);
    el.setAttribute('aria-label', 'Firefly ' + note.n);
    placeAt(el, note.x, note.y);
    const ring = addToStage('arcade-approach');
    ring.style.width = note.size + 'px';
    ring.style.height = note.size + 'px';
    placeAt(ring, note.x, note.y);
    note.el = el;
    note.ring = ring;
    note.bornNow = now;
    note.clicks = 0;
    note.holding = false;
    note.tracked = 0;
    note.frames = 0;
    note.spin = 0;
    note.lastAng = null;
    if (note.kind === 'slider' && note.path) {
      const pathEl = addToStage('arcade-slider-path');
      placeSliderPath_(pathEl, note.path);
      const end = addToStage('arcade-slider-end');
      end.style.width = Math.round(note.size * 0.62) + 'px';
      end.style.height = Math.round(note.size * 0.62) + 'px';
      placeAt(end, note.path[4], note.path[5]);
      const follow = addToStage('arcade-follow');
      follow.style.width = Math.round(note.size * 0.7) + 'px';
      follow.style.height = Math.round(note.size * 0.7) + 'px';
      placeAt(follow, note.x, note.y);
      note.pathEl = pathEl;
      note.end = end;
      note.follow = follow;
    }
    live.push(note);
    note.fxId = ++fxSeq;
    const fx = popFx_();
    if (fx) {
      fx['spawn']({
        'id': note.fxId,
        'x': note.x,
        'y': note.y,
        'size': note.size,
        'kind': note.kind,
        'n': note.n,
        'path': note.path || null,
      });
    }
    el.addEventListener('pointerdown', function(e) {
      onNoteDown(e, note);
    });
    el.addEventListener('pointerup', function(e) {
      onNoteUp(e, note);
    });
  }

  function spawnMoth(moth) {
    const el = addToStage('arcade-moth', 'button');
    el.type = 'button';
    el.style.width = moth.size + 'px';
    el.style.height = moth.size + 'px';
    el.textContent = '·';
    el.setAttribute('aria-label', 'Moth, leave it');
    placeAt(el, moth.x, moth.y);
    moth.el = el;
    moth.fxId = ++fxSeq;
    const mothFx = popFx_();
    if (mothFx) {
      mothFx['moth']({'id': moth.fxId, 'x': moth.x, 'y': moth.y, 'size': moth.size});
    }
    el.addEventListener('pointerdown', function(e) {
      e.preventDefault();
      const tapFx = popFx_();
      if (tapFx) {
        tapFx['mothTap'](moth.fxId);
      }
      if (!relax) {
        engine.penalty(Date.now());
        combo = 0;
        paintCombo();
      }
      floatLabel(moth.x, moth.y, 'leave it', false);
      flashMiss();
      dropEl(el);
    });
  }

  function succeed(note, now, label) {
    combo++;
    maxCombo = Math.max(maxCombo, combo);
    const gold = note.kind === 'gold';
    const points = Arcade.Scoring.popHitPoints(label, combo, gold);
    engine.hit(now, points);
    if (label === 'Perfect') {
      counts.perfect++;
    } else if (label === 'Great') {
      counts.great++;
    } else {
      counts.ok++;
    }
    const fx = popFx_();
    if (fx) {
      fx['hit'](note.fxId, label, points, combo, gold);
    } else {
      floatLabel(note.x, note.y, gold ? 'Gold ' + label : label, true);
    }
    burstHit_(note.x, note.y);
    const sfx = window['ThinkaSfx'];
    if (sfx && sfx['hit']) {
      sfx['hit'](combo);
    }
    paintCombo();
    paintVeldBot_(combo >= 5 ? 'cheer' : 'idle');
    clearLive(note);
    const idx = live.indexOf(note);
    if (idx !== -1) {
      live.splice(idx, 1);
    }
  }

  function fail(note, now) {
    engine.miss(now);
    counts.miss++;
    combo = 0;
    Arcade.popFullCombo_ = false;
    const fx = popFx_();
    if (fx) {
      fx['miss'](note.fxId);
    } else {
      floatLabel(note.x, note.y, 'miss', false);
    }
    flashMiss();
    const sfx = window['ThinkaSfx'];
    if (sfx && sfx['pff']) {
      sfx['pff']();
    }
    paintCombo();
    paintVeldBot_('encourage');
    clearLive(note);
    const idx = live.indexOf(note);
    if (idx !== -1) {
      live.splice(idx, 1);
    }
  }

  function onNoteDown(e, note) {
    e.preventDefault();
    const now = Date.now();
    const hitAt = startedAt + note.hitAt;
    if (note.kind === 'hold' || note.kind === 'slider' ||
        note.kind === 'spinner') {
      note.holding = true;
      holdNote = note;
      holding = true;
      try {
        note.el.setPointerCapture(e.pointerId);
      } catch (err) {
        // Capture is optional.
      }
      return;
    }
    if (note.kind === 'double') {
      if (now < hitAt - windows.ok) {
        floatLabel(note.x, note.y, 'wait for the ring', false);
        return;
      }
      note.clicks++;
      if (note.clicks < 2) {
        floatLabel(note.x, note.y, 'again', true);
        return;
      }
    }
    if (now < hitAt - windows.ok) {
      floatLabel(note.x, note.y, 'wait for the ring', false);
      return;
    }
    const dt = now - hitAt;
    const label = Arcade.Beatmap.judge(dt, windows, relax);
    if (label === 'early') {
      floatLabel(note.x, note.y, 'wait for the ring', false);
      return;
    }
    if (label === 'miss') {
      fail(note, now);
      return;
    }
    offsets.push(dt);
    succeed(note, now, label);
  }

  function onNoteUp(e, note) {
    if (!note.holding) {
      return;
    }
    const now = Date.now();
    note.holding = false;
    holdNote = null;
    holding = false;
    const hitAt = startedAt + note.hitAt;
    if (note.kind === 'hold' && now >= hitAt - windows.ok) {
      succeed(note, now, 'Great');
    } else if (note.kind === 'slider' &&
        Arcade.Beatmap.sliderKept(note.tracked, note.frames)) {
      succeed(note, now, 'Great');
    } else if (note.kind === 'spinner' && note.spin >= Math.PI * 2) {
      succeed(note, now, 'Great');
    } else {
      fail(note, now);
    }
  }

  function onStageMove(e) {
    pointer = pointerFrac_(e);
    if (!holdNote || !holdNote.holding) {
      return;
    }
    if (holdNote.kind === 'spinner') {
      const ang = Math.atan2(pointer.y - holdNote.y, pointer.x - holdNote.x);
      if (holdNote.lastAng !== null) {
        let d = ang - holdNote.lastAng;
        if (d > Math.PI) {
          d -= Math.PI * 2;
        }
        if (d < -Math.PI) {
          d += Math.PI * 2;
        }
        holdNote.spin += Math.abs(d);
      }
      holdNote.lastAng = ang;
    }
  }

  function onStageUp() {
    if (!holdNote) {
      return;
    }
    onNoteUp(null, holdNote);
  }

  return {
    setup: function() {
      startedAt = Date.now();
      if (Arcade.popFx_ && Arcade.popFx_['ready']()) {
        Arcade.popFx_['begin']();
      }
      paintPopChrome_();
      paintCombo();
      const sfx = window['ThinkaSfx'];
      if (sfx && sfx['unlock']) {
        sfx['unlock']();
      }
      if (sfx && sfx['startBeat']) {
        sfx['startBeat'](map.beatMs);
      }
      const stageEl = stage();
      if (stageEl) {
        stageEl.addEventListener('pointermove', onStageMove);
        stageEl.addEventListener('pointerup', onStageUp);
        stageEl.addEventListener('pointercancel', onStageUp);
      }
      for (let i = 0; i < map.moths.length; i++) {
        spawnMoth(map.moths[i]);
      }
      try {
        const store = storage();
        if (store) {
          store.setItem('thinkaRuns_arcade_pop', JSON.stringify({
            'seed': seed,
            'level': BlocklyGames.LEVEL,
            'at': Date.now(),
          }));
        }
      } catch (err) {
        // Seed is also kept in Arcade.lastSeed_ for the result card.
      }
    },
    update: function(now) {
      for (let i = 0; i < map.notes.length; i++) {
        const note = map.notes[i];
        if (!note.spawned && startedAt + note.born <= now) {
          note.spawned = true;
          spawnNote(note, now);
        }
      }
      for (let i = live.length - 1; i >= 0; i--) {
        const note = live[i];
        const hitAt = startedAt + note.hitAt;
        const age = now - (startedAt + note.born);
        const scale = Math.max(1, 2.15 - (age / note.life) * 1.15);
        if (note.ring) {
          note.ring.style.transform =
              'translate(-50%, -50%) scale(' + scale + ')';
        }
        const ringFx = popFx_();
        if (ringFx) {
          ringFx['ring'](note.fxId, scale);
        }
        if (note.kind === 'slider' && note.holding && note.path) {
          const u = Math.max(0, Math.min(1, (now - hitAt) / (note.dur || 1)));
          const ball = Arcade.Beatmap.quadPoint(note.path, u);
          if (note.follow) {
            placeAt(note.follow, ball.x, ball.y);
          }
          const followFx = popFx_();
          if (followFx) {
            followFx['follow'](note.fxId, ball.x, ball.y);
          }
          note.frames++;
          const box = stage().getBoundingClientRect();
          const dx = (pointer.x - ball.x) * box.width;
          const dy = (pointer.y - ball.y) * box.height;
          const radius = (note.size / 2) * Arcade.Beatmap.SLIDER_RADIUS;
          if (Math.sqrt(dx * dx + dy * dy) <= radius) {
            note.tracked++;
          }
        }
        if (note.kind === 'hold' && note.holding && now >= hitAt) {
          succeed(note, now, 'Great');
          holdNote = null;
          continue;
        }
        const late = relax ? Arcade.Beatmap.RELAX_LATE_MS : windows.ok;
        const expire = hitAt + late +
            ((note.kind === 'slider' || note.kind === 'spinner') ?
                (note.dur || 0) : 0);
        if (now > expire && !note.holding) {
          fail(note, now);
        }
      }
    },
    teardown: function() {
      const sfx = window['ThinkaSfx'];
      if (sfx && sfx['stopBeat']) {
        sfx['stopBeat']();
      }
      holdNote = null;
      const stageEl = stage();
      if (stageEl) {
        stageEl.removeEventListener('pointermove', onStageMove);
        stageEl.removeEventListener('pointerup', onStageUp);
        stageEl.removeEventListener('pointercancel', onStageUp);
      }
      while (live.length) {
        clearLive(live.pop());
      }
      const fx = popFx_();
      if (fx) {
        fx['end']();
      }
    },
  };
}

/**
 * Zap: press the key that lights up.
 * @returns {!Object} Controller.
 */
function zapController() {
  const level = Arcade.level;
  const engine = Arcade.engine;
  let key = '';
  let expiresAt = 0;
  let glyph = null;
  let bar = null;

  function spawn(now) {
    key = randomKey(level.pool);
    if (!glyph) {
      glyph = addToStage('arcade-keycap');
      placeAt(glyph, 0.5, 0.44);
      bar = addToStage('arcade-keybar');
      placeAt(bar, 0.5, 0.74);
      const fill = document.createElement('span');
      fill.className = 'arcade-keybar-fill';
      bar.appendChild(fill);
    }
    glyph.textContent = key.toUpperCase();
    glyph.classList.remove('is-hit');
    expiresAt = now + level.life;
  }

  function paintBar(now) {
    if (!bar) {
      return;
    }
    const left = Math.max(0, (expiresAt - now) / level.life);
    bar.firstChild.style.width = (left * 100) + '%';
  }

  return {
    setup: function() {
      spawn(Date.now());
    },
    update: function(now) {
      paintBar(now);
      if (now >= expiresAt) {
        engine.miss(now);
        floatLabel(0.5, 0.3, 'too slow', false);
        flashMiss();
        if (!engine.isComplete()) {
          spawn(now);
        }
      }
    },
    onKey: function(e) {
      if (e.type !== 'keydown' || e.key.length !== 1) {
        return;
      }
      e.preventDefault();
      const now = Date.now();
      if (e.key.toLowerCase() === key) {
        const points = engine.hit(now);
        floatLabel(0.5, 0.3, '+' + points, true);
        if (glyph) {
          glyph.classList.add('is-hit');
        }
        if (!engine.isComplete()) {
          spawn(now);
        }
      } else {
        engine.penalty(now);
        flashMiss();
      }
    },
    teardown: function() {
      glyph = null;
      bar = null;
    },
  };
}

/**
 * Combo: click the target, then press the letter on it.
 * @returns {!Object} Controller.
 */
function comboController() {
  const level = Arcade.level;
  const engine = Arcade.engine;
  let target = null;
  let key = '';
  let clicked = false;
  let expiresAt = 0;
  let spot = {x: 0.5, y: 0.5};

  function clear() {
    if (target && target.ring && target.ring.parentNode) {
      target.ring.parentNode.removeChild(target.ring);
    }
    if (target && target.parentNode) {
      target.parentNode.removeChild(target);
    }
    target = null;
  }

  function spawn(now) {
    key = randomKey(level.pool);
    clicked = false;
    spot = randomSpot(Math.round(level.size * 2.2));
    target = addToStage('arcade-combo', 'button');
    target.type = 'button';
    target.style.width = level.size + 'px';
    target.style.height = level.size + 'px';
    target.textContent = key.toUpperCase();
    target.setAttribute('aria-label', 'Click, then press ' + key);
    placeAt(target, spot.x, spot.y);
    const ring = addToStage('arcade-combo-ring');
    ring.style.width = level.size + 'px';
    ring.style.height = level.size + 'px';
    placeAt(ring, spot.x, spot.y);
    target.ring = ring;
    target.born = now;
    expiresAt = now + level.life;
    target.addEventListener('pointerdown', function(e) {
      e.preventDefault();
      if (!clicked) {
        clicked = true;
        target.classList.add('is-armed');
      }
    });
  }

  return {
    setup: function() {
      paintVeldScene_();
      paintVeldBot_('idle');
      spawn(Date.now());
    },
    update: function(now) {
      if (target && target.ring) {
        const age = now - (target.born || now);
        const scale = Math.max(1, 2.15 - (age / level.life) * 1.15);
        target.ring.style.transform =
            'translate(-50%, -50%) scale(' + scale + ')';
      }
      if (target && now >= expiresAt) {
        engine.miss(now);
        floatLabel(spot.x, spot.y, 'miss', false);
        flashMiss();
        clear();
        if (!engine.isComplete()) {
          spawn(now);
        }
      }
    },
    onKey: function(e) {
      if (e.type !== 'keydown' || e.key.length !== 1 || !target) {
        return;
      }
      e.preventDefault();
      const now = Date.now();
      if (!clicked) {
        // The mouse step comes first.
        engine.penalty(now);
        flashMiss();
        return;
      }
      if (e.key.toLowerCase() === key) {
        const points = engine.hit(now);
        floatLabel(spot.x, spot.y, '+' + points, true);
        clear();
        if (!engine.isComplete()) {
          spawn(now);
        }
      } else {
        engine.penalty(now);
        flashMiss();
      }
    },
    teardown: function() {
      if (target && target.ring && target.ring.parentNode) {
        target.ring.parentNode.removeChild(target.ring);
      }
      clear();
    },
  };
}

/**
 * Catch: arrow keys slide the basket under the falling stars.
 * @returns {!Object} Controller.
 */
function catchController() {
  const level = Arcade.level;
  const engine = Arcade.engine;
  // Wider basket and a longer gap are the forgiving knobs.  Each level
  // sets its own; the defaults cover a record that forgot them.
  const basketWidth = level.basket || Arcade.Levels.CATCH_BASKET_DEFAULT;
  const spawnGap = level.gap || Arcade.Levels.CATCH_SPAWN_GAP_DEFAULT;
  let basket = null;
  let basketX = 0.5;
  let left = false;
  let right = false;
  let lastTick = 0;
  let nextSpawnAt = 0;
  // Cached so the frame loop never forces a layout just to move the basket.
  let stageWidth = 0;
  const queue = [];
  for (let i = 0; i < level.rounds; i++) {
    queue.push(false);
  }
  for (let i = 0; i < (level.bad || 0); i++) {
    queue.push(true);
  }
  shuffle(queue);
  const items = [];

  function spawn(now) {
    const bad = queue.shift();
    const el = addToStage('arcade-drop' + (bad ? ' arcade-drop--bad' : ''));
    const x = 0.1 + Math.random() * 0.8;
    placeAt(el, x, 0);
    items.push({el: el, x: x, bad: bad, bornAt: now});
  }

  function onResize() {
    stageWidth = stage().getBoundingClientRect().width;
  }

  function land(item, now) {
    const caught = Math.abs(item.x - basketX) <= basketWidth / 2;
    if (item.bad) {
      if (caught) {
        engine.penalty(now);
        floatLabel(item.x, 0.86, 'ouch', false);
        flashMiss();
      }
    } else if (caught) {
      const points = engine.hit(now);
      floatLabel(item.x, 0.86, '+' + points, true);
    } else {
      engine.miss(now);
      floatLabel(item.x, 0.86, 'miss', false);
    }
    if (item.el.parentNode) {
      item.el.parentNode.removeChild(item.el);
    }
  }

  return {
    setup: function() {
      basket = addToStage('arcade-basket');
      basket.style.width = (basketWidth * 100) + '%';
      placeAt(basket, basketX, 0.9);
      lastTick = Date.now();
      nextSpawnAt = lastTick;
      stageWidth = stage().getBoundingClientRect().width;
      window.addEventListener('resize', onResize);
    },
    update: function(now) {
      const dt = Math.min(0.05, Math.max(0, (now - lastTick) / 1000));
      lastTick = now;

      if (stageWidth && (left !== right)) {
        const step = (level.speed * dt) / stageWidth;
        basketX += left ? -step : step;
        basketX = Math.max(basketWidth / 2,
            Math.min(1 - basketWidth / 2, basketX));
        placeAt(basket, basketX, 0.9);
      }

      if (queue.length && now >= nextSpawnAt) {
        spawn(now);
        nextSpawnAt = now + level.fallMs * spawnGap;
      }

      for (let i = items.length - 1; i >= 0; i--) {
        const item = items[i];
        const progress = (now - item.bornAt) / level.fallMs;
        if (progress >= 1) {
          land(item, now);
          items.splice(i, 1);
        } else {
          placeAt(item.el, item.x, progress * 0.88);
        }
      }
    },
    onKey: function(e) {
      const down = e.type === 'keydown';
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        left = down;
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        right = down;
      }
    },
    teardown: function() {
      left = false;
      right = false;
      window.removeEventListener('resize', onResize);
    },
  };
}

/**
 * Drag: pull each shape onto its outline.
 * @returns {!Object} Controller.
 */
function dragController() {
  const level = Arcade.level;
  const engine = Arcade.engine;
  const SHAPES = ['circle', 'square', 'triangle', 'star', 'diamond', 'heart',
                  'hexagon'];
  const TONES = ['sun', 'pro', 'sky', 'jac', 'fyn', 'ember', 'tide'];
  const picks = SHAPES.slice(0, level.rounds);
  const slots = [];
  let dragging = null;
  let pointerId = 0;
  let grabDx = 0;
  let grabDy = 0;

  function fraction(e) {
    const rect = stage().getBoundingClientRect();
    return {
      x: rect.width ? (e.clientX - rect.left) / rect.width : 0,
      y: rect.height ? (e.clientY - rect.top) / rect.height : 0,
    };
  }

  function onMove(e) {
    if (!dragging || e.pointerId !== pointerId) {
      return;
    }
    e.preventDefault();
    const at = fraction(e);
    dragging.fx = at.x - grabDx;
    dragging.fy = at.y - grabDy;
    placeAt(dragging.el, dragging.fx, dragging.fy);
    // The matching jar glows as the firefly comes close: "drop it here".
    const rect = stage().getBoundingClientRect();
    const slot = slots[dragging.index];
    const ddx = (dragging.fx - slot.fx) * rect.width;
    const ddy = (dragging.fy - slot.fy) * rect.height;
    slot.el.classList.toggle('is-near',
        Math.sqrt(ddx * ddx + ddy * ddy) <= level.slack * 1.6);
  }

  /**
   * Fill a jar: the firefly pours in as a stream of light, the jar fills
   * from the bottom with bubbles and sparkles, then bounces and glows.
   * @param {!Object} slot Jar record.
   * @param {!Object} shape Firefly record.
   */
  function fillJar(slot, shape) {
    slot.el.classList.remove('is-near');
    slot.el.classList.add('is-filling');
    shape.el.classList.add('is-poured');
    if (window['ThinkaSfx']) {
      window['ThinkaSfx']['play']('whoosh');
    }
    setTimeout(function() {
      slot.el.classList.remove('is-filling');
      slot.el.classList.add('is-full');
      if (window['ThinkaSfx']) {
        window['ThinkaSfx']['play']('star');
      }
    }, 1100);
  }

  function onUp(e) {
    if (!dragging || e.pointerId !== pointerId) {
      return;
    }
    e.preventDefault();
    const shape = dragging;
    dragging = null;
    shape.el.classList.remove('is-dragging');
    const rect = stage().getBoundingClientRect();
    const slot = slots[shape.index];
    const dx = (shape.fx - slot.fx) * rect.width;
    const dy = (shape.fy - slot.fy) * rect.height;
    const now = Date.now();
    if (Math.sqrt(dx * dx + dy * dy) <= level.slack) {
      shape.placed = true;
      shape.fx = slot.fx;
      shape.fy = slot.fy;
      placeAt(shape.el, shape.fx, shape.fy);
      shape.el.classList.add('is-placed');
      slot.el.classList.add('is-filled');
      fillJar(slot, shape);
      const points = engine.hit(now);
      floatLabel(slot.fx, slot.fy, '+' + points, true);
    } else {
      slot.el.classList.remove('is-near');
      engine.penalty(now);
      flashMiss();
      shape.fx = shape.homeX;
      shape.fy = shape.homeY;
      placeAt(shape.el, shape.fx, shape.fy);
    }
  }

  return {
    setup: function() {
      const count = picks.length;
      const seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
      const rng = Arcade.Beatmap.rng(seed);
      Arcade.lastSeed_ = seed;
      paintVeldScene_();
      paintVeldBot_('point');
      function rowSpot(index, total, y) {
        const span = 0.68;
        const fx = 0.16 + ((index + 0.5) / total) * span + (rng() - 0.5) * 0.03;
        const fy = y + (rng() - 0.5) * 0.04;
        return {fx: fx, fy: fy};
      }
      // Jars and fireflies land in fresh places each run, never overlapping.
      const slotOrder = shuffle(picks.slice(0));
      for (let i = 0; i < count; i++) {
        const tone = TONES[picks.indexOf(slotOrder[i])];
        const el = addToStage('arcade-slot arcade-jar arcade-slot--' + tone);
        el.style.width = level.size + 'px';
        el.style.height = Math.round(level.size * 1.15) + 'px';
        el.setAttribute('aria-label', 'Jar for the ' + tone + ' firefly');
        // Glass jar: the lid shows the colour; the light fills from below.
        el.innerHTML = '<span class="arcade-jar-lid"></span>' +
            '<span class="arcade-jar-glass">' +
              '<span class="arcade-jar-fill"></span>' +
              '<span class="arcade-jar-bubbles"><i></i><i></i><i></i><i></i></span>' +
              '<span class="arcade-jar-bug"></span>' +
            '</span>' +
            '<span class="arcade-jar-pour"></span>' +
            '<span class="arcade-jar-sparks"><i></i><i></i><i></i><i></i><i></i><i></i></span>';
        const spot = rowSpot(i, count, 0.24);
        placeAt(el, spot.fx, spot.fy);
        slots[picks.indexOf(slotOrder[i])] = {el: el, fx: spot.fx, fy: spot.fy};
      }
      const shapeOrder = shuffle(picks.slice(0));
      for (let i = 0; i < count; i++) {
        const name = shapeOrder[i];
        const index = picks.indexOf(name);
        const tone = TONES[index];
        const el = addToStage('arcade-shape arcade-firefly arcade-shape--' + tone);
        el.style.width = level.size + 'px';
        el.style.height = level.size + 'px';
        el.setAttribute('aria-label', tone + ' firefly');
        el.innerHTML = '<span class="arcade-firefly-glow"></span>';
        const spot = rowSpot(i, count, 0.74);
        const fx = spot.fx;
        const fy = spot.fy;
        placeAt(el, fx, fy);
        const shape = {el: el, index: index, fx: fx, fy: fy,
                       homeX: fx, homeY: fy, placed: false};
        el.addEventListener('pointerdown', function(e) {
          if (shape.placed || dragging) {
            return;
          }
          e.preventDefault();
          dragging = shape;
          pointerId = e.pointerId;
          const at = fraction(e);
          grabDx = at.x - shape.fx;
          grabDy = at.y - shape.fy;
          el.classList.add('is-dragging');
          if (el.setPointerCapture) {
            el.setPointerCapture(e.pointerId);
          }
        });
        el.addEventListener('pointermove', onMove);
        el.addEventListener('pointerup', onUp);
        el.addEventListener('pointercancel', onUp);
      }
    },
    update: function() {
      // Drag is entirely pointer driven; the clock is handled by the engine.
    },
    teardown: function() {
      dragging = null;
    },
  };
}

// Arrow keys need keyup as well, so Catch can stop the basket.
document.addEventListener('keyup', function(e) {
  if (Arcade.play_ && Arcade.play_.onKey && Arcade.engine &&
      !Arcade.engine.ended && !overlayOpen()) {
    Arcade.play_.onKey(e);
  }
}, true);

BlocklyGames.callWhenLoaded(init);
