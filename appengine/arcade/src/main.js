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
  const musicBtn = BlocklyGames.getElementById('arcadeMusic');
  if (musicBtn && zone.id === 'pop') {
    musicBtn.hidden = false;
    paintPopMusicButton_();
    BlocklyGames.bindClick(musicBtn, togglePopMusic_);
  }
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
 * Show who is playing, and let a tap change it.
 */
function paintPlayerChip() {
  const button = BlocklyGames.getElementById('arcadePlayerName');
  if (!button) {
    return;
  }
  const name = Arcade.Board.getPlayer(storage());
  button.textContent = name || 'Tap to add your name';
  button.classList.toggle('is-empty', !name);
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
  stage.textContent = '';
  stage.classList.add('is-live');
  Arcade.engine = new Arcade.Engine(Arcade.level);
  Arcade.play_ = makeController(Arcade.zone.id);
  Arcade.engine.start(Date.now());
  Arcade.play_.setup();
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
  if (Arcade.zone && Arcade.zone.id === 'pop') {
    const comboLabel = BlocklyGames.getElementById('arcadeStreakLabel');
    if (comboLabel) {
      comboLabel.textContent = 'Combo';
    }
    const mult = 1 + Math.min(3, Math.floor((stats.streak || 0) / 4));
    text('arcadeStreak', stats.streak ? (stats.streak + ' \u00d7' + mult) : '0');
    const accStat = BlocklyGames.getElementById('arcadeAccStat');
    if (accStat) {
      accStat.hidden = false;
    }
    text('arcadeAcc', Math.round(stats.accuracy || 0) + '%');
  }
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

  const player = Arcade.Board.getPlayer(storage());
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
  noteArcadeMetric_(stats);
  if (!stats.stars) {
    return;
  }
  const store = storage();
  if (store) {
    try {
      store[BlocklyGames.storageName + BlocklyGames.LEVEL] = JSON.stringify({
        'score': stats.score,
        'stars': stats.stars,
        'hits': stats.hits,
      });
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
  const grade = arcadeGrade_(stats.accuracy);
  const copy = (grade ? 'Grade ' + grade + ' \u00b7 ' : '') +
      stats.score + ' points \u00b7 ' + stats.hits + ' of ' +
      stats.rounds + ' \u00b7 ' + Math.round(stats.accuracy) + '% accurate' +
      (stats.bestStreak > 1 ? ' \u00b7 best combo ' + stats.bestStreak : '');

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

  if (stats.stars && window['ThinkaFx']) {
    window['ThinkaFx']['celebrate'](stats.stars);
  }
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
  const bot = BlocklyGames.getElementById('arcadeOverlayBot');
  if (bot) {
    const cheer = !opts.form && opts.stars;
    bot.hidden = !cheer;
    if (cheer && window['ThinkaFx'] && window['ThinkaFx']['mountBot']) {
      window['ThinkaFx']['mountBot'](bot, 'arcadeThinkaBot');
    } else {
      bot.textContent = '';
    }
  }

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
  const header = document.querySelector('.thinka-header');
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
  el.classList.add('is-wrong');
  if (window['ThinkaFx']) {
    window['ThinkaFx']['shake'](el);
  }
  window.setTimeout(function() {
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
  const el = addToStage('arcade-float' + (good ? '' : ' arcade-float--bad'));
  el.textContent = label;
  placeAt(el, fx, fy);
  if (good && window['ThinkaFx'] && stage()) {
    const box = stage().getBoundingClientRect();
    window['ThinkaFx']['burst'](
        box.left + fx * box.width, box.top + fy * box.height, '#FACC15');
  }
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
 * Letter grade from accuracy, shown on the Pop result card.
 * @param {number} accuracy Percent 0-100.
 * @returns {string} S, A, B, or C.
 */
function popGrade_(accuracy) {
  return arcadeGrade_(accuracy);
}

/**
 * Letter grade from accuracy, shown on every Arcade result card.
 * @param {number} accuracy Percent 0-100.
 * @returns {string} S, A, B, or C.
 */
function arcadeGrade_(accuracy) {
  const acc = accuracy || 0;
  if (acc >= 95) {
    return 'S';
  }
  if (acc >= 90) {
    return 'A';
  }
  if (acc >= 75) {
    return 'B';
  }
  return 'C';
}

const POP_MUSIC_KEY = 'arcade_pop_music';
let popMusicWanted_ = true;
let popAudio_ = null;
let popMusicTimer_ = 0;

function popMusicOn_() {
  try {
    const raw = window.localStorage[POP_MUSIC_KEY];
    if (raw === 'off') {
      return false;
    }
  } catch (e) {
    // Storage blocked: keep the default.
  }
  return popMusicWanted_;
}

function paintPopMusicButton_() {
  const btn = BlocklyGames.getElementById('arcadeMusic');
  if (!btn) {
    return;
  }
  const on = popMusicOn_();
  btn.textContent = on ? '♪ Music on' : '♪ Music off';
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
}

function togglePopMusic_() {
  popMusicWanted_ = !popMusicOn_();
  try {
    window.localStorage[POP_MUSIC_KEY] = popMusicWanted_ ? 'on' : 'off';
  } catch (e) {
    // Ignore quota / SecurityError.
  }
  paintPopMusicButton_();
  if (popMusicWanted_) {
    startPopMusic_();
  } else {
    stopPopMusic_();
  }
}

function startPopMusic_() {
  if (!popMusicOn_()) {
    return;
  }
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) {
    return;
  }
  if (!popAudio_) {
    popAudio_ = new Ctx();
  }
  if (popAudio_.state === 'suspended' && popAudio_.resume) {
    popAudio_.resume();
  }
  stopPopMusic_();
  const melody = [392, 494, 587, 494, 440, 523, 659, 523];
  let step = 0;
  const beat = function() {
    if (!popAudio_ || !popMusicOn_()) {
      return;
    }
    const now = popAudio_.currentTime;
    const osc = popAudio_.createOscillator();
    const gain = popAudio_.createGain();
    osc.type = 'triangle';
    osc.frequency.value = melody[step % melody.length];
    gain.gain.value = 0.035;
    osc.connect(gain);
    gain.connect(popAudio_.destination);
    osc.start(now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.stop(now + 0.18);
    if (step % 2 === 0) {
      const bass = popAudio_.createOscillator();
      const bassGain = popAudio_.createGain();
      bass.type = 'sine';
      bass.frequency.value = 196;
      bassGain.gain.value = 0.03;
      bass.connect(bassGain);
      bassGain.connect(popAudio_.destination);
      bass.start(now);
      bassGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
      bass.stop(now + 0.22);
    }
    step++;
    popMusicTimer_ = window.setTimeout(beat, 420);
  };
  beat();
}

function stopPopMusic_() {
  if (popMusicTimer_) {
    window.clearTimeout(popMusicTimer_);
    popMusicTimer_ = 0;
  }
}

/**
 * Place Pop notes in a level pattern, with a little jitter so replays differ.
 * @param {number} lv Level number.
 * @param {number} i Note index.
 * @param {number} total Note count.
 * @param {number} sizePx Circle size.
 * @returns {{x: number, y: number}} Stage fractions.
 */
function popPatternSpot_(lv, i, total, sizePx) {
  const t = total <= 1 ? 0 : i / (total - 1);
  const jitter = function() {
    return (Math.random() - 0.5) * 0.07;
  };
  const spin = Math.random() * Math.PI * 2;
  if (lv <= 1) {
    return randomSpot(sizePx);
  }
  if (lv === 2) {
    return {x: 0.16 + t * 0.68 + jitter(), y: 0.28 + (i % 2) * 0.36 + jitter()};
  }
  if (lv === 3) {
    if (i % 2 === 0) {
      const ang = t * Math.PI * 1.6 - 0.4 + spin * 0.15;
      return {x: 0.5 + Math.cos(ang) * 0.3 + jitter(), y: 0.5 + Math.sin(ang) * 0.28 + jitter()};
    }
    const ang = (i / Math.max(1, total)) * Math.PI * 2 + spin;
    const r = i % 4 < 2 ? 0.18 : 0.32;
    return {x: 0.5 + Math.cos(ang) * r + jitter(), y: 0.5 + Math.sin(ang) * r + jitter()};
  }
  if (lv === 4) {
    const ang = (i / Math.max(1, total)) * Math.PI * 2 + spin;
    const r = i % 2 ? 0.18 : 0.32;
    return {x: 0.5 + Math.cos(ang) * r + jitter(), y: 0.5 + Math.sin(ang) * r + jitter()};
  }
  if (lv === 5) {
    return {
      x: 0.18 + ((i * 3) % 5) * 0.16 + jitter(),
      y: 0.22 + ((i * 2) % 4) * 0.18 + jitter(),
    };
  }
  return randomSpot(sizePx);
}

/**
 * Pop: osu-style numbered hit circles with approach rings.
 * @returns {!Object} Controller.
 */
function popController() {
  const level = Arcade.level;
  const engine = Arcade.engine;
  const lv = BlocklyGames.LEVEL;
  const notes = [];
  for (let i = 0; i < level.rounds; i++) {
    const spot = popPatternSpot_(lv, i, level.rounds, level.size);
    let kind = 'single';
    if (lv >= 4 && i % 5 === 3) {
      kind = 'double';
    } else if (lv >= 4 && i % 6 === 5) {
      kind = 'hold';
    } else if (lv >= 5 && i % 5 === 2) {
      kind = 'slider';
    } else if (lv >= 5 && i % 7 === 6) {
      kind = 'gold';
    }
    const x = Math.max(0.12, Math.min(0.88, spot.x));
    const y = Math.max(0.16, Math.min(0.84, spot.y));
    const note = {
      'n': i + 1,
      'x': x,
      'y': y,
      'kind': kind,
      'size': level.size,
      'life': level.life,
    };
    if (kind === 'slider') {
      const ang = Math.random() * Math.PI * 2;
      const len = 0.16 + Math.random() * 0.08;
      note['x2'] = Math.max(0.14, Math.min(0.86, x + Math.cos(ang) * len));
      note['y2'] = Math.max(0.18, Math.min(0.82, y + Math.sin(ang) * len));
    }
    notes.push(note);
  }
  const bombs = [];
  for (let b = 0; b < (level.bombs || 0); b++) {
    const spot = randomSpot(level.size * 0.7);
    bombs.push({'x': spot.x, 'y': spot.y, 'size': level.size * 0.7});
  }

  const live = [];
  let next = 0;
  let startedAt = 0;
  let holdNote = null;
  const gap = Math.max(380, level.life * 0.38);
  const tighten = Math.max(0.55, 1 - (lv - 1) * 0.08);
  const windows = {
    perfect: Math.max(140, level.life * 0.10 * tighten),
    great: Math.max(240, level.life * 0.18 * tighten),
    good: Math.max(360, level.life * 0.30 * tighten),
  };

  function dropEl(el) {
    if (el && el.parentNode) {
      el.parentNode.removeChild(el);
    }
  }

  function clearLive(note) {
    dropEl(note && note.el);
    dropEl(note && note.ring);
    dropEl(note && note.path);
    dropEl(note && note.end);
  }

  function placeSliderPath_(path, x1, y1, x2, y2) {
    const box = stage().getBoundingClientRect();
    const dx = (x2 - x1) * box.width;
    const dy = (y2 - y1) * box.height;
    const len = Math.sqrt(dx * dx + dy * dy);
    const ang = Math.atan2(dy, dx) * 180 / Math.PI;
    path.style.left = (x1 * 100) + '%';
    path.style.top = (y1 * 100) + '%';
    path.style.width = len + 'px';
    path.style.transform = 'translate(0, -50%) rotate(' + ang + 'deg)';
  }

  function pointerFrac_(e) {
    const box = stage().getBoundingClientRect();
    return {
      x: box.width ? (e.clientX - box.left) / box.width : 0,
      y: box.height ? (e.clientY - box.top) / box.height : 0,
    };
  }

  function nearEnd_(note, fx, fy) {
    const dx = fx - note['x2'];
    const dy = fy - note['y2'];
    return Math.sqrt(dx * dx + dy * dy) < 0.12;
  }

  function spawnNote(note, now) {
    const el = addToStage('arcade-hit arcade-hit--' + note.kind, 'button');
    el.type = 'button';
    el.style.width = note.size + 'px';
    el.style.height = note.size + 'px';
    el.textContent = String(note.n);
    el.setAttribute('aria-label', 'Circle ' + note.n);
    placeAt(el, note.x, note.y);
    const ring = addToStage('arcade-approach');
    ring.style.width = note.size + 'px';
    ring.style.height = note.size + 'px';
    placeAt(ring, note.x, note.y);
    note.el = el;
    note.ring = ring;
    if (note.kind === 'slider') {
      const path = addToStage('arcade-slider-path');
      placeSliderPath_(path, note.x, note.y, note['x2'], note['y2']);
      const end = addToStage('arcade-slider-end');
      const endSize = Math.round(note.size * 0.62);
      end.style.width = endSize + 'px';
      end.style.height = endSize + 'px';
      placeAt(end, note['x2'], note['y2']);
      note.path = path;
      note.end = end;
      el.setAttribute('aria-label', 'Slider ' + note.n);
    } else if (note.kind === 'hold') {
      el.setAttribute('aria-label', 'Hold circle ' + note.n);
    } else if (note.kind === 'double') {
      el.setAttribute('aria-label', 'Double circle ' + note.n);
    }
    note.born = now;
    note.hitAt = now + note.life * 0.72;
    note.clicks = 0;
    note.holding = false;
    note.reached = false;
    live.push(note);
    el.addEventListener('pointerdown', function(e) {
      onNoteDown(e, note);
    });
    el.addEventListener('pointerup', function(e) {
      onNoteUp(e, note);
    });
  }

  function spawnBomb(bomb) {
    const el = addToStage('arcade-hit arcade-hit--bomb', 'button');
    el.type = 'button';
    el.style.width = bomb.size + 'px';
    el.style.height = bomb.size + 'px';
    el.textContent = '!';
    placeAt(el, bomb.x, bomb.y);
    bomb.el = el;
    el.addEventListener('pointerdown', function(e) {
      e.preventDefault();
      engine.penalty(Date.now());
      floatLabel(bomb.x, bomb.y, 'bomb', false);
      flashMiss();
      if (el.parentNode) {
        el.parentNode.removeChild(el);
      }
    });
  }

  function judge(note, now) {
    const dt = Math.abs(now - note.hitAt);
    if (dt <= windows.perfect) {
      return 'Perfect';
    }
    if (dt <= windows.great) {
      return 'Great';
    }
    if (dt <= windows.good) {
      return 'Good';
    }
    return '';
  }

  function succeed(note, now, label) {
    const points = engine.hit(now);
    const tag = note.kind === 'gold' ? 'Gold ' + label : label;
    floatLabel(note.x, note.y, tag + ' +' + points, true);
    clearLive(note);
    const idx = live.indexOf(note);
    if (idx !== -1) {
      live.splice(idx, 1);
    }
  }

  function fail(note, now) {
    engine.miss(now);
    floatLabel(note.x, note.y, 'Miss', false);
    flashMiss();
    clearLive(note);
    const idx = live.indexOf(note);
    if (idx !== -1) {
      live.splice(idx, 1);
    }
  }

  function onNoteDown(e, note) {
    e.preventDefault();
    const now = Date.now();
    if (note.kind === 'hold') {
      note.holding = true;
      holdNote = note;
      return;
    }
    if (note.kind === 'double') {
      note.clicks++;
      if (note.clicks < 2) {
        floatLabel(note.x, note.y, 'again', true);
        return;
      }
    }
    if (note.kind === 'slider') {
      note.holding = true;
      holdNote = note;
      try {
        note.el.setPointerCapture(e.pointerId);
      } catch (err) {
        // Capture is optional; stage move still tracks the drag.
      }
      return;
    }
    if (now < note.hitAt - windows.good) {
      // Too early for young kids: leave the circle up.
      return;
    }
    const label = judge(note, now) || 'Good';
    succeed(note, now, label);
  }

  function onNoteUp(e, note) {
    if (!note.holding) {
      return;
    }
    const now = Date.now();
    note.holding = false;
    holdNote = null;
    if (note.kind === 'hold' && now >= note.hitAt - windows.good) {
      succeed(note, now, 'Hold');
    } else if (note.kind === 'slider' && note.reached) {
      succeed(note, now, 'Slider');
    } else {
      fail(note, now);
    }
  }

  function onStageMove(e) {
    if (!holdNote || holdNote.kind !== 'slider' || !holdNote.holding) {
      return;
    }
    const pos = pointerFrac_(e);
    if (nearEnd_(holdNote, pos.x, pos.y)) {
      holdNote.reached = true;
      succeed(holdNote, Date.now(), 'Slider');
      holdNote = null;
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
      startPopMusic_();
      const stageEl = stage();
      if (stageEl) {
        stageEl.addEventListener('pointermove', onStageMove);
        stageEl.addEventListener('pointerup', onStageUp);
        stageEl.addEventListener('pointercancel', onStageUp);
      }
      for (let i = 0; i < bombs.length; i++) {
        spawnBomb(bombs[i]);
      }
    },
    update: function(now) {
      while (next < notes.length && startedAt + next * gap <= now) {
        spawnNote(notes[next], now);
        next++;
      }
      for (let i = live.length - 1; i >= 0; i--) {
        const note = live[i];
        const age = now - note.born;
        const scale = Math.max(1, 2.15 - (age / (note.life * 0.72)) * 1.15);
        if (note.ring) {
          note.ring.style.transform =
              'translate(-50%, -50%) scale(' + scale + ')';
        }
        if (note.kind === 'hold' && note.holding && now >= note.hitAt) {
          succeed(note, now, 'Hold');
          holdNote = null;
          continue;
        }
        if (note.kind === 'slider' && note.holding && note.reached) {
          succeed(note, now, 'Slider');
          holdNote = null;
          continue;
        }
        if (now > note.hitAt + windows.good) {
          fail(note, now);
        }
      }
    },
    teardown: function() {
      stopPopMusic_();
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
      if (stageEl) {
        stageEl.textContent = '';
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
    if (target && target.parentNode) {
      target.parentNode.removeChild(target);
    }
    target = null;
  }

  function spawn(now) {
    key = randomKey(level.pool);
    clicked = false;
    spot = randomSpot(level.size);
    target = addToStage('arcade-combo', 'button');
    target.type = 'button';
    target.style.width = level.size + 'px';
    target.style.height = level.size + 'px';
    target.textContent = key.toUpperCase();
    target.setAttribute('aria-label', 'Click, then press ' + key);
    placeAt(target, spot.x, spot.y);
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
      spawn(Date.now());
    },
    update: function(now) {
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
    teardown: clear,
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
      const points = engine.hit(now);
      floatLabel(slot.fx, slot.fy, '+' + points, true);
    } else {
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
      // Outlines across the top, shapes across the bottom, both shuffled.
      const slotOrder = shuffle(picks.slice(0));
      for (let i = 0; i < count; i++) {
        const el = addToStage('arcade-slot arcade-shape--' + slotOrder[i]);
        el.style.width = level.size + 'px';
        el.style.height = level.size + 'px';
        const fx = (i + 1) / (count + 1);
        placeAt(el, fx, 0.26);
        slots[picks.indexOf(slotOrder[i])] = {el: el, fx: fx, fy: 0.26};
      }
      const shapeOrder = shuffle(picks.slice(0));
      for (let i = 0; i < count; i++) {
        const name = shapeOrder[i];
        const index = picks.indexOf(name);
        const el = addToStage('arcade-shape arcade-shape--' + name);
        el.style.width = level.size + 'px';
        el.style.height = level.size + 'px';
        const fx = (i + 1) / (count + 1);
        placeAt(el, fx, 0.78);
        const shape = {el: el, index: index, fx: fx, fy: 0.78,
                       homeX: fx, homeY: 0.78, placed: false};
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
