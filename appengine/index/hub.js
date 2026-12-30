/**
 * Thinka hub — no Closure compile step.
 * Progress and language work from static index.html so a stale
 * index/generated/compressed.js cannot paint the old SVG path.
 */
'use strict';

(function() {
  // Cycle 17: the 2D maze is retired (Thinka Quest has its own Home tile).
  var APPS = ['race', 'arcade', 'reboot', 'keys', 'puzzle', 'bird', 'turtle',
              'botfactory', 'movie', 'music', 'robosoccer', 'laservault', 'pixelpet', 'farmbot', 'rhythmrunner', 'trafficboss', 'codebreaker', 'pond-tutor', 'pond-duck'];
  var START_ORDER = ['arcade', 'keys', 'reboot', 'puzzle', 'bird',
                     'turtle', 'movie', 'music', 'pond-tutor', 'pond-duck'];
  var MAX_LEVEL = 10;
  var ARCADE_STORAGE = [
    {name: 'arcade_pop', levels: 6},
    {name: 'arcade_drag', levels: 6},
    {name: 'arcade_catch', levels: 6},
    {name: 'arcade_zap', levels: 6},
    {name: 'arcade_combo', levels: 6}
  ];
  var KEYS_STORAGE = [
    {name: 'keys_lessons', levels: 8},
    {name: 'keys_race', levels: 5},
    {name: 'keys_code', levels: 6}
  ];
  var LANGS = [
    'am', 'ar', 'be', 'be-tarask', 'bg', 'bn', 'br', 'ca', 'cs', 'da', 'de',
    'el', 'en', 'eo', 'es', 'eu', 'fa', 'fi', 'fo', 'fr', 'gl', 'ha', 'he',
    'hi', 'hr', 'hu', 'hy', 'ia', 'id', 'ig', 'is', 'it', 'ja', 'kab', 'kn',
    'ko', 'lt', 'lv', 'ms', 'my', 'nb', 'nl', 'pl', 'pms', 'pt', 'pt-br',
    'ro', 'ru', 'sc', 'sk', 'sl', 'sq', 'sr', 'sr-latn', 'sv', 'th', 'ti',
    'tr', 'uk', 'ur', 'vi', 'yo', 'zh-hans', 'zh-hant'
  ];
  var LANG_NAMES = {
    'am': 'አማርኛ', 'ar': 'العربية', 'be': 'беларускі',
    'be-tarask': 'Taraškievica', 'bg': 'български език', 'bn': 'বাংলা',
    'br': 'Brezhoneg', 'ca': 'Català', 'cs': 'Česky', 'da': 'Dansk',
    'de': 'Deutsch', 'el': 'Ελληνικά', 'en': 'English', 'eo': 'Esperanto',
    'es': 'Español', 'eu': 'Euskara', 'fa': 'فارسی', 'fi': 'Suomi',
    'fo': 'Føroyskt', 'fr': 'Français', 'gl': 'Galego', 'ha': 'Hausa',
    'he': 'עברית', 'hi': 'हिन्दी', 'hr': 'Hrvatski', 'hu': 'Magyar',
    'hy': 'հայերէն', 'ia': 'Interlingua', 'id': 'Bahasa Indonesia',
    'ig': 'Asụsụ Igbo', 'is': 'Íslenska', 'it': 'Italiano', 'ja': '日本語',
    'kab': 'Taqbaylit', 'kn': 'ಕನ್ನಡ', 'ko': '한국어', 'lt': 'Lietuvių',
    'lv': 'Latviešu', 'ms': 'Bahasa Melayu', 'my': 'မြန်မာစာ',
    'nb': 'Norsk (bokmål)', 'nl': 'Nederlands, Vlaams', 'pl': 'Polski',
    'pms': 'Piemontèis', 'pt': 'Português', 'pt-br': 'Português Brasileiro',
    'ro': 'Română', 'ru': 'Русский', 'sc': 'Sardu', 'sk': 'Slovenčina',
    'sl': 'Slovenščina', 'sq': 'Shqip', 'sr': 'Српски', 'sr-latn': 'Srpski',
    'sv': 'Svenska', 'th': 'ภาษาไทย', 'ti': 'ትግርኛ', 'tr': 'Türkçe',
    'uk': 'Українська', 'ur': 'اُردُو', 'vi': 'Tiếng Việt',
    'yo': 'Èdè Yorùbá', 'zh-hans': '简体中文', 'zh-hant': '正體中文'
  };

  function $(id) {
    return document.getElementById(id);
  }

  function stored(name, level) {
    try {
      return !!(window.localStorage && window.localStorage[name + level]);
    } catch (e) {
      return false;
    }
  }

  function storageNames(app) {
    if (app === 'puzzle') {
      return [{name: app, levels: 1}];
    }
    // Reboot records one key per act across its two parts, so a student who
    // stops halfway still sees how far they got.
    if (app === 'botfactory') {
      return [{name: 'botfactory', levels: 12}];
    }
    if (app === 'robosoccer' || app === 'laservault' || app === 'pixelpet' || app === 'farmbot' || app === 'rhythmrunner' || app === 'trafficboss' || app === 'codebreaker') {
      return [{name: app, levels: 12}];
    }
    if (app === 'reboot') {
      return [{name: app, levels: 10}];
    }
    if (app === 'keys') {
      return KEYS_STORAGE;
    }
    if (app === 'arcade') {
      return ARCADE_STORAGE;
    }
    if (app === 'race') {
      return [{name: 'race', levels: 0}];
    }
    return [{name: app, levels: MAX_LEVEL}];
  }

  function withLang(href) {
    var lang = window['BlocklyGamesLang'] || 'en';
    var join = href.indexOf('?') === -1 ? '?' : '&';
    if (/[?&]lang=/.test(href)) {
      return href.replace(/([?&]lang=)[^&]*/, '$1' + encodeURIComponent(lang));
    }
    return href + join + 'lang=' + encodeURIComponent(lang);
  }

  function detectLanguage() {
    window['BlocklyGamesLanguages'] = LANGS;
    var param = location.search.match(/[?&]lang=([^&]+)/);
    var lang = param ? decodeURIComponent(param[1].replace(/\+/g, ' ')) : null;
    if (LANGS.indexOf(lang) !== -1) {
      var exp = (new Date(Date.now() + 2 * 31536000000)).toUTCString();
      document.cookie = 'lang=' + encodeURIComponent(lang) +
          '; expires=' + exp + '; path=/';
    } else {
      var cookie = document.cookie.match(/(^|;)\s*lang=([\w\-]+)/);
      lang = cookie ? decodeURIComponent(cookie[2]) : null;
      if (LANGS.indexOf(lang) === -1) {
        lang = navigator.language;
        if (LANGS.indexOf(lang) === -1) {
          lang = 'en';
        }
      }
    }
    window['BlocklyGamesLang'] = lang;
    return lang;
  }

  function fillLanguageMenu() {
    var menu = $('languageMenu');
    if (!menu) {
      return;
    }
    var langs = window['BlocklyGamesLanguages'] || LANGS;
    var current = window['BlocklyGamesLang'] || 'en';
    menu.innerHTML = '';
    for (var i = 0; i < langs.length; i++) {
      var opt = document.createElement('option');
      opt.value = langs[i];
      opt.textContent = LANG_NAMES[langs[i]] || langs[i];
      if (langs[i] === current) {
        opt.selected = true;
      }
      menu.appendChild(opt);
    }
    menu.addEventListener('change', function() {
      var lang = encodeURIComponent(menu.value);
      var search = window.location.search;
      if (search.length <= 1) {
        search = '?lang=' + lang;
      } else if (/[?&]lang=[^&]*/.test(search)) {
        search = search.replace(/([?&]lang=)[^&]*/, '$1' + lang);
      } else {
        search = search.replace(/\?/, '?lang=' + lang + '&');
      }
      window.location = window.location.pathname + search;
    });
  }

  function denomFor(app) {
    var total = 0;
    var names = storageNames(app);
    for (var i = 0; i < names.length; i++) {
      total += names[i].levels;
    }
    return total;
  }

  function renderStars(containerId, done, total) {
    var el = $(containerId);
    if (!el) {
      return;
    }
    el.innerHTML = '';
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', done + ' / ' + total);
    var slots = Math.min(total, MAX_LEVEL);
    var lit = done ? Math.max(1, Math.floor(done / total * slots)) : 0;
    for (var i = 0; i < slots; i++) {
      var star = document.createElement('i');
      // Light the share of levels done (10 levels of 59 is 2 of 10 stars).
      if (i < lit) {
        star.className = 'is-lit';
      }
      el.appendChild(star);
    }
  }

  function pickStartApp(levelsDone) {
    for (var o = 0; o < START_ORDER.length; o++) {
      var app = START_ORDER[o];
      var i = APPS.indexOf(app);
      if (levelsDone[i] < denomFor(app)) {
        return app;
      }
    }
    return 'arcade';
  }

  function decorateFeatured(levelsDone) {
    var startApp = pickStartApp(levelsDone);
    var startCard = $('card-' + startApp);
    var featured = $('thinkaFeatured');
    var playNow = $('thinkaPlayNow');
    if (!featured || !startCard || !playNow) {
      return;
    }
    featured.className = 'thinka-featured thinka-featured--' + startApp;
    var art = $('featuredArt');
    if (art) {
      art.src = 'index/art/' + startApp + '.svg';
    }
    var name = $('featuredName');
    var blurb = $('featuredBlurb');
    var nameEl = startCard.querySelector('.thinka-card-name');
    if (name && nameEl) {
      name.textContent = nameEl.textContent;
    }
    if (blurb) {
      blurb.textContent = startCard.getAttribute('data-blurb') || '';
    }
    playNow.setAttribute('href', startCard.getAttribute('href'));

    var i = APPS.indexOf(startApp);
    var denom = denomFor(startApp);
    var done = levelsDone[i];
    renderStars('stars-featured', done, denom);
    var featLabel = $('progress-label-featured');
    if (featLabel) {
      featLabel.textContent = done ? (done + ' / ' + denom) : 'Not tried yet';
    }

    var kicker = $('featuredKicker');
    var playLabel = $('thinkaPlayNowLabel');
    var allDone = true;
    for (var a = 0; a < APPS.length; a++) {
      if (levelsDone[a] < denomFor(APPS[a])) {
        allDone = false;
        break;
      }
    }
    if (allDone) {
      if (kicker) {
        kicker.textContent = 'Play again';
      }
      if (playLabel) {
        playLabel.textContent = 'Play again';
      }
    } else if (done > 0) {
      if (kicker) {
        kicker.textContent = 'Keep going';
      }
      if (playLabel) {
        playLabel.textContent = 'Keep playing';
      }
    } else {
      if (kicker) {
        kicker.textContent = "Let's play";
      }
      if (playLabel) {
        playLabel.textContent = 'Start playing';
      }
    }
  }

  function paintProgress() {
    var any = false;
    var levelsDone = [];
    for (var i = 0; i < APPS.length; i++) {
      var app = APPS[i];
      var denom = denomFor(app);
      var done = 0;
      var names = storageNames(app);
      for (var n = 0; n < names.length; n++) {
        for (var j = 1; j <= names[n].levels; j++) {
          if (stored(names[n].name, j)) {
            done++;
            any = true;
          }
        }
      }
      levelsDone[i] = done;
      var bar = $('progress-' + app);
      var label = $('progress-label-' + app);
      var card = $('card-' + app);
      if (bar) {
        bar.style.width = (denom ? (done / denom) * 100 : 0) + '%';
        if (done >= denom && done > 0) {
          bar.classList.add('is-complete');
          if (card) {
            card.classList.add('thinka-card--done');
          }
        }
      }
      var games = card && card.classList.contains('gm-card');
      if (label) {
        label.textContent = games ? cardLabel(app, done, denom) :
            (done ? (done + (done === 1 ? ' star' : ' stars')) : 'Not tried yet');
      }
      if (card) {
        card.href = withLang(card.getAttribute('href') || (app + '.html'));
        if (done === 0) {
          card.classList.add('thinka-card--fresh');
        }
      }
      if (games) {
        paintCta(app, card, done, denom);
      }
      renderStars('stars-' + app, done, denom);
    }
    var about = document.querySelector('.thinka-bar-about, .thinka-hero-about');
    if (about) {
      about.href = withLang(about.getAttribute('href') || 'about.html');
    }
    var logo = document.querySelector('.thinka-logo');
    if (logo) {
      logo.href = withLang(logo.getAttribute('href') || 'index.html');
    }
    var allLessons = $('todayAllLessons');
    if (allLessons) {
      allLessons.setAttribute('href', withLang(allLessons.getAttribute('href') || 'lessons.html'));
    }
    decorateFeatured(levelsDone);
    paintPond();
    paintLessons();
    // "Clear data" is not on any student screen. It lives on the Teacher
    // Dashboard (live.html), behind the teacher code.
    return any;
  }

  /** Race keeps no levels, only how many races a child ran. */
  function raceCount() {
    try {
      return Math.max(0, Number((JSON.parse(window.localStorage.getItem('thinkaGame_race') || '{}') || {}).races) || 0);
    } catch (e) {
      return 0;
    }
  }

  /** Games page card label: "3 of 12 levels", or "Not tried yet". */
  function cardLabel(app, done, denom) {
    if (app === 'race') {
      var races = raceCount();
      return races ? races + (races === 1 ? ' race' : ' races') : 'Not tried yet';
    }
    if (!done) {
      return 'Not tried yet';
    }
    if (done >= denom) {
      return denom === 1 ? 'Done' : 'All ' + denom + ' levels done';
    }
    return done + ' of ' + denom + ' levels';
  }

  /**
   * Games page: each card has one action. Start (never played), Continue
   * (part way) or Play again (every level done).
   */
  function paintCta(app, card, done, denom) {
    var cta = $('cta-' + app);
    var started = app === 'race' ? raceCount() > 0 : done > 0;
    var finished = app === 'race' ? started : (denom > 0 && done >= denom);
    var state = finished ? 'done' : (started ? 'going' : 'fresh');
    card.setAttribute('data-state', state);
    card.setAttribute('data-done', String(done));
    card.setAttribute('data-total', String(denom));
    if (cta) {
      cta.textContent = state === 'done' ? 'Play again' : (state === 'going' ? 'Continue' : 'Start');
    }
  }

  function lessonBand() {
    // Same order as ThinkaLessons.resolveBand: signed-in grade, else last chosen.
    if (window.ThinkaLessons) {
      return ThinkaLessons.resolveBand().band;
    }
    return 'foundation';
  }

  /**
   * This week's lesson. Only weeks the Teacher opened ever show here
   * (common/lesson_gate.js): the class week if it is open, else the newest
   * open week before it. On a single laptop, the newest open week.
   */
  function currentWeek() {
    var today = window.ThinkaClass && ThinkaClass.today;
    var gate = window.ThinkaLessonGate;
    var week = (today && today.week) ? (Number(today.week) || 1) : 0;
    if (!gate) {
      return week || 1;
    }
    if (week) {
      return gate.isOpen(week) ? week : gate.latestOpen(week);
    }
    return gate.latestOpen(8);
  }

  /**
   * The week a child should play now. If last week's lesson is not finished,
   * that comes first ("Finish Week 2 first"), then this week's lesson.
   */
  function catchUpWeek() {
    var week = currentWeek();
    var prev = week - 1;
    var lesson;
    if (prev < 1 || !(window.ThinkaClass && ThinkaClass.session)) {
      return 0;
    }
    lesson = window.ThinkaLessons && ThinkaLessons.lessonByWeek(prev);
    if (!lesson || lesson.ready === false) {
      return 0;
    }
    // A week the Teacher has not opened is never a catch-up.
    if (window.ThinkaLessonGate && !ThinkaLessonGate.isOpen(prev)) {
      return 0;
    }
    return lessonPartDone(prev, 'exercise') ? 0 : prev;
  }

  function playWeek() {
    return catchUpWeek() || currentWeek();
  }

  function lessonPartDone(week, part) {
    try {
      return window.localStorage.getItem('thinkaLesson_t1w' + week + '_' + part) === '1' ||
          window.localStorage.getItem('thinkaLesson_w' + week + '_' + part) === '1';
    } catch (e) {
      return false;
    }
  }

  function paintPond() {
    var tutor = 0;
    var duck = 0;
    var j;
    for (j = 1; j <= MAX_LEVEL; j++) {
      if (stored('pond-tutor', j)) tutor++;
      if (stored('pond-duck', j)) duck++;
    }
    var done = tutor + duck;
    var label = $('progress-label-pond');
    var bar = $('progress-pond');
    if (label) {
      label.textContent = done ? (done + (done === 1 ? ' star' : ' stars')) : 'Not tried yet';
    }
    if (bar) {
      bar.style.width = (done / (MAX_LEVEL * 2) * 100) + '%';
    }
    renderStars('stars-pond', done, MAX_LEVEL * 2);
    var tutorLink = $('card-pond-tutor');
    var duckLink = $('card-pond-duck');
    if (tutorLink) tutorLink.href = withLang('pond-tutor.html');
    if (duckLink) duckLink.href = withLang('pond-duck.html');
  }

  function paintLessons() {
    var week = playWeek();
    var explainer = lessonPartDone(week, 'explainer');
    var exercise = lessonPartDone(week, 'exercise');
    var done = (explainer ? 1 : 0) + (exercise ? 1 : 0);
    var label = $('progress-label-lessons');
    if (label) {
      label.textContent = done === 0 ? 'Not tried yet' :
          (done === 1 ? 'Half done' : 'Lesson finished');
    }
    var dots = $('lessonDots');
    if (dots) {
      dots.innerHTML =
          '<span class="lesson-step' + (explainer ? ' is-on' : '') + '"><i></i>Explore</span>' +
          '<span class="lesson-step' + (exercise ? ' is-on' : '') + '"><i></i>Do</span>';
    }
    var play = $('thinkaPlayNow');
    var behind = catchUpWeek();
    if (play) {
      play.textContent = behind ? (explainer ? 'Finish Week ' + behind : 'Start Week ' + behind) :
          (done === 1 ? 'Keep going' : (done >= 2 ? 'Play again' : 'Start'));
      play.removeAttribute('data-resume');
      // A lesson left part-way: "Continue where you left off" wins.
      paintResume(play, behind || currentWeek());
    }
    renderStars('stars-lessons', done, 2);
    return done > 0;
  }

  function worldArt(world) {
    var scenes = {
      workshop:
        '<rect width="420" height="280" fill="#F6E2C4"/>' +
        '<rect x="18" y="28" width="84" height="64" rx="8" fill="#DDF0FE" stroke="#241C35" stroke-width="3"/>' +
        '<circle cx="72" cy="50" r="14" fill="#FFC233" stroke="#241C35" stroke-width="2.5"/>' +
        '<path d="M18 60h84M60 28v64" stroke="#241C35" stroke-width="2.5"/>' +
        '<ellipse cx="198" cy="86" rx="78" ry="28" fill="#FFC233" opacity="0.22"/>' +
        '<path d="M198 14v22" stroke="#241C35" stroke-width="3"/>' +
        '<path d="M176 36h44l-8 20h-28z" fill="#FFC233" stroke="#241C35" stroke-width="3"/>' +
        '<ellipse cx="198" cy="68" rx="34" ry="8" fill="#FFF3CC" opacity="0.85"/>' +
        '<rect x="248" y="28" width="108" height="70" rx="6" fill="#E6DBC6" stroke="#241C35" stroke-width="3"/>' +
        '<circle cx="264" cy="42" r="3" fill="#8E86A0"/><circle cx="286" cy="42" r="3" fill="#8E86A0"/>' +
        '<circle cx="308" cy="42" r="3" fill="#8E86A0"/><circle cx="330" cy="42" r="3" fill="#8E86A0"/>' +
        '<rect x="266" y="52" width="8" height="34" rx="2" fill="#8B5A2B" stroke="#241C35" stroke-width="2"/>' +
        '<rect x="256" y="46" width="28" height="12" rx="2" fill="#5B5170" stroke="#241C35" stroke-width="2"/>' +
        '<rect x="304" y="50" width="7" height="28" rx="2" fill="#FF5A1F" stroke="#241C35" stroke-width="2"/>' +
        '<rect x="302" y="76" width="11" height="14" rx="2" fill="#8E86A0" stroke="#241C35" stroke-width="2"/>' +
        '<path d="M332 50c10 0 14 10 8 16l-14 22" fill="none" stroke="#241C35" stroke-width="4" stroke-linecap="round"/>' +
        '<rect x="0" y="198" width="420" height="82" fill="#C9772B"/>' +
        '<path d="M0 198h420" stroke="#241C35" stroke-width="3"/>' +
        '<rect x="14" y="168" width="292" height="22" rx="4" fill="#8B5A2B" stroke="#241C35" stroke-width="3"/>' +
        '<rect x="28" y="190" width="12" height="42" fill="#8B5A2B" stroke="#241C35" stroke-width="2.5"/>' +
        '<rect x="268" y="190" width="12" height="42" fill="#8B5A2B" stroke="#241C35" stroke-width="2.5"/>' +
        '<rect x="42" y="78" width="132" height="78" rx="8" fill="#FFFDF8" stroke="#241C35" stroke-width="3.5"/>' +
        '<rect x="52" y="88" width="112" height="52" rx="4" fill="#DDF0FE" stroke="#241C35" stroke-width="2.5"/>' +
        '<rect x="62" y="98" width="42" height="8" rx="3" fill="#FF5A1F"/>' +
        '<rect x="62" y="112" width="64" height="6" rx="2" fill="#8E86A0"/>' +
        '<circle cx="146" cy="118" r="8" fill="#FFC233"/>' +
        '<rect x="34" y="154" width="148" height="22" rx="4" fill="#F2EADB" stroke="#241C35" stroke-width="3"/>' +
        '<rect x="44" y="158" width="12" height="6" rx="1" fill="#FFFDF8" stroke="#241C35" stroke-width="1.2"/>' +
        '<rect x="60" y="158" width="12" height="6" rx="1" fill="#FFFDF8" stroke="#241C35" stroke-width="1.2"/>' +
        '<rect x="76" y="158" width="12" height="6" rx="1" fill="#FFFDF8" stroke="#241C35" stroke-width="1.2"/>' +
        '<rect x="92" y="158" width="12" height="6" rx="1" fill="#FFFDF8" stroke="#241C35" stroke-width="1.2"/>' +
        '<rect x="108" y="158" width="12" height="6" rx="1" fill="#FFFDF8" stroke="#241C35" stroke-width="1.2"/>' +
        '<rect x="124" y="158" width="12" height="6" rx="1" fill="#FFFDF8" stroke="#241C35" stroke-width="1.2"/>' +
        '<rect x="140" y="158" width="12" height="6" rx="1" fill="#FFFDF8" stroke="#241C35" stroke-width="1.2"/>' +
        '<rect x="78" y="167" width="52" height="6" rx="2" fill="#FFF3CC" stroke="#241C35" stroke-width="1.4"/>' +
        '<circle cx="168" cy="164" r="4" fill="#FF5A1F" stroke="#241C35" stroke-width="1.5"/>' +
        '<rect x="196" y="118" width="46" height="22" rx="3" fill="#3FA9F5" stroke="#241C35" stroke-width="2.5"/>' +
        '<rect x="202" y="124" width="34" height="10" rx="2" fill="#DDF0FE"/>' +
        '<rect x="198" y="144" width="38" height="20" rx="4" fill="#1FA463" stroke="#241C35" stroke-width="2.5"/>' +
        '<rect x="206" y="150" width="22" height="8" rx="2" fill="#DAF5E6"/>' +
        '<path d="M244 156c14-12 24 10 38-2" fill="none" stroke="#241C35" stroke-width="3" stroke-linecap="round"/>' +
        '<rect x="280" y="148" width="16" height="12" rx="2" fill="#FFC233" stroke="#241C35" stroke-width="2"/>' +
        '<circle cx="248" cy="160" r="3.5" fill="#8E86A0" stroke="#241C35" stroke-width="1.4"/>' +
        '<circle cx="260" cy="164" r="3.5" fill="#8E86A0" stroke="#241C35" stroke-width="1.4"/>' +
        '<path d="M36 220h64M128 236h78M230 218h70" stroke="#F6E4D0" stroke-width="6" stroke-linecap="round"/>',
      veld:
        '<rect width="420" height="280" fill="#1B1530"/>' +
        '<circle cx="62" cy="42" r="20" fill="#FBF6EC"/>' +
        '<circle cx="70" cy="38" r="16" fill="#1B1530"/>' +
        '<circle cx="118" cy="28" r="2" fill="#FBF6EC"/><circle cx="168" cy="46" r="1.6" fill="#FBF6EC"/>' +
        '<circle cx="214" cy="24" r="2.2" fill="#FBF6EC"/><circle cx="268" cy="40" r="1.8" fill="#FBF6EC"/>' +
        '<circle cx="330" cy="22" r="2" fill="#FBF6EC"/><circle cx="372" cy="52" r="1.6" fill="#FBF6EC"/>' +
        '<path d="M0 156c64-40 118 8 186-18s128 26 234-10v152H0z" fill="#2A2147"/>' +
        '<path d="M0 206c78-22 148 14 228-8s124 16 192 2v80H0z" fill="#1FA463"/>' +
        '<path d="M0 236c90-16 160 12 250-6s110 10 170 0v50H0z" fill="#178A54"/>' +
        '<circle cx="92" cy="88" r="8" fill="#FFE066"/><circle cx="92" cy="88" r="16" fill="#FFE066" opacity="0.22"/>' +
        '<circle cx="148" cy="124" r="6" fill="#FFC233"/><circle cx="148" cy="124" r="13" fill="#FFC233" opacity="0.2"/>' +
        '<circle cx="236" cy="70" r="9" fill="#FFE066"/><circle cx="236" cy="70" r="18" fill="#FFE066" opacity="0.2"/>' +
        '<circle cx="304" cy="112" r="6" fill="#FFC233"/><circle cx="188" cy="150" r="5" fill="#FFF3CC"/>' +
        '<circle cx="338" cy="156" r="7" fill="#FFE066"/><circle cx="338" cy="156" r="14" fill="#FFE066" opacity="0.18"/>' +
        '<path d="M28 248c16-34 14-58 4-84M62 252c10-36 6-62-4-88M98 246c8-30 4-54-6-76" stroke="#8B6CF6" stroke-width="4" fill="none" stroke-linecap="round"/>' +
        '<path d="M132 250c-6-22 2-40 14-54M168 254c8-26 4-46-6-64" stroke="#14B8A6" stroke-width="4" fill="none" stroke-linecap="round"/>' +
        '<ellipse cx="210" cy="228" rx="18" ry="8" fill="#FFC233" stroke="#241C35" stroke-width="2.5"/>' +
        '<rect x="204" y="214" width="12" height="16" rx="3" fill="#FF5A1F" stroke="#241C35" stroke-width="2"/>',
      market:
        '<rect width="420" height="280" fill="#FFE7B0"/>' +
        '<circle cx="48" cy="36" r="18" fill="#FFC233" stroke="#241C35" stroke-width="2.5"/>' +
        '<rect x="0" y="196" width="420" height="84" fill="#C9772B"/>' +
        '<path d="M0 196h420" stroke="#241C35" stroke-width="3"/>' +
        '<path d="M86 18v28M210 10v24M334 16v26" stroke="#241C35" stroke-width="2.5"/>' +
        '<circle cx="86" cy="52" r="10" fill="#FFC233" stroke="#241C35" stroke-width="2.5"/>' +
        '<circle cx="210" cy="40" r="10" fill="#FF5A1F" stroke="#241C35" stroke-width="2.5"/>' +
        '<circle cx="334" cy="48" r="10" fill="#FFC233" stroke="#241C35" stroke-width="2.5"/>' +
        '<rect x="18" y="92" width="156" height="112" rx="8" fill="#FF5A1F" stroke="#241C35" stroke-width="4"/>' +
        '<path d="M10 92h172l-16-30H26z" fill="#FFC233" stroke="#241C35" stroke-width="4"/>' +
        '<path d="M26 62h140" stroke="#FF5A1F" stroke-width="8"/>' +
        '<rect x="36" y="118" width="48" height="36" rx="4" fill="#FFF3CC" stroke="#241C35" stroke-width="3"/>' +
        '<rect x="96" y="118" width="48" height="36" rx="4" fill="#DDF0FE" stroke="#241C35" stroke-width="3"/>' +
        '<rect x="36" y="162" width="108" height="18" rx="4" fill="#FBF6EC" stroke="#241C35" stroke-width="3"/>' +
        '<rect x="196" y="78" width="176" height="126" rx="8" fill="#14B8A6" stroke="#241C35" stroke-width="4"/>' +
        '<path d="M188 78h192l-18-32H206z" fill="#FF6FA3" stroke="#241C35" stroke-width="4"/>' +
        '<circle cx="232" cy="124" r="16" fill="#FFC233" stroke="#241C35" stroke-width="3"/>' +
        '<circle cx="272" cy="124" r="16" fill="#FF5A1F" stroke="#241C35" stroke-width="3"/>' +
        '<circle cx="312" cy="124" r="16" fill="#1FA463" stroke="#241C35" stroke-width="3"/>' +
        '<rect x="220" y="154" width="128" height="22" rx="4" fill="#FBF6EC" stroke="#241C35" stroke-width="3"/>' +
        '<rect x="48" y="214" width="54" height="28" rx="4" fill="#8B5A2B" stroke="#241C35" stroke-width="3"/>' +
        '<rect x="118" y="222" width="42" height="22" rx="4" fill="#E6DBC6" stroke="#241C35" stroke-width="3"/>' +
        '<path d="M200 230h70M300 218h64" stroke="#F6E4D0" stroke-width="6" stroke-linecap="round"/>',
      karoo:
        '<rect width="420" height="280" fill="#F6E4D0"/>' +
        '<ellipse cx="78" cy="42" rx="36" ry="14" fill="#FFFFFF" opacity="0.75"/>' +
        '<ellipse cx="168" cy="34" rx="28" ry="12" fill="#FFFFFF" opacity="0.6"/>' +
        '<circle cx="348" cy="58" r="22" fill="#FFC233" stroke="#241C35" stroke-width="3"/>' +
        '<path d="M0 148c58-48 108-8 168-34s118 18 252-22v188H0z" fill="#C9772B"/>' +
        '<path d="M0 206c88-22 148 16 236-8s122 14 184 2v80H0z" fill="#8B5A2B"/>' +
        '<path d="M18 214c70-28 140 10 214-8s120 12 176 0" fill="none" stroke="#F3D7B0" stroke-width="28" stroke-linecap="round"/>' +
        '<circle cx="58" cy="208" r="16" fill="#E8C48A" stroke="#241C35" stroke-width="3"/>' +
        '<text x="58" y="213" text-anchor="middle" font-size="14" font-weight="800" fill="#241C35">1</text>' +
        '<circle cx="112" cy="198" r="16" fill="#FBF6EC" stroke="#241C35" stroke-width="3"/>' +
        '<text x="112" y="203" text-anchor="middle" font-size="14" font-weight="800" fill="#241C35">2</text>' +
        '<circle cx="168" cy="206" r="16" fill="#E8C48A" stroke="#241C35" stroke-width="3"/>' +
        '<text x="168" y="211" text-anchor="middle" font-size="14" font-weight="800" fill="#241C35">3</text>' +
        '<circle cx="224" cy="214" r="16" fill="#FBF6EC" stroke="#241C35" stroke-width="3"/>' +
        '<text x="224" y="219" text-anchor="middle" font-size="14" font-weight="800" fill="#241C35">4</text>' +
        '<g transform="translate(292 78)">' +
          '<rect x="16" y="52" width="12" height="108" fill="#241C35"/>' +
          '<circle cx="22" cy="46" r="22" fill="#FBF6EC" stroke="#241C35" stroke-width="3"/>' +
          '<path d="M22 46V14M22 46l28 12M22 46L-4 62M22 46l18-24" stroke="#FF5A1F" stroke-width="4"/>' +
          '<rect x="8" y="156" width="28" height="14" rx="3" fill="#FFC233" stroke="#241C35" stroke-width="2.5"/>' +
        '</g>' +
        '<path d="M36 248c10-18 8-32 2-46M78 252c8-20 4-36-2-50" stroke="#1FA463" stroke-width="3.5" fill="none"/>',
      garden:
        '<rect width="420" height="280" fill="#DAF5E6"/>' +
        '<circle cx="52" cy="40" r="20" fill="#FFC233" stroke="#241C35" stroke-width="2.5"/>' +
        '<rect x="0" y="198" width="420" height="82" fill="#1FA463"/>' +
        '<path d="M0 198h420" stroke="#241C35" stroke-width="3"/>' +
        '<path d="M40 250c80-18 160 8 240-6s90 8 140 0" fill="none" stroke="#F6E4D0" stroke-width="16" stroke-linecap="round"/>' +
        '<circle cx="70" cy="168" r="34" fill="#178A54" stroke="#241C35" stroke-width="3.5"/>' +
        '<circle cx="70" cy="168" r="14" fill="#1FA463"/>' +
        '<path d="M70 202v40" stroke="#241C35" stroke-width="4"/>' +
        '<circle cx="148" cy="128" r="18" fill="#FF6FA3" stroke="#241C35" stroke-width="3"/>' +
        '<circle cx="176" cy="142" r="18" fill="#FF6FA3" stroke="#241C35" stroke-width="3"/>' +
        '<circle cx="132" cy="150" r="18" fill="#FF6FA3" stroke="#241C35" stroke-width="3"/>' +
        '<circle cx="154" cy="146" r="12" fill="#FFF3CC" stroke="#241C35" stroke-width="2.5"/>' +
        '<path d="M154 164v70" stroke="#241C35" stroke-width="4"/>' +
        '<circle cx="236" cy="150" r="16" fill="#8B6CF6" stroke="#241C35" stroke-width="3"/>' +
        '<circle cx="258" cy="162" r="16" fill="#8B6CF6" stroke="#241C35" stroke-width="3"/>' +
        '<circle cx="222" cy="168" r="16" fill="#8B6CF6" stroke="#241C35" stroke-width="3"/>' +
        '<circle cx="240" cy="164" r="10" fill="#ECE6FF" stroke="#241C35" stroke-width="2.5"/>' +
        '<path d="M240 180v52" stroke="#241C35" stroke-width="4"/>' +
        '<circle cx="318" cy="168" r="22" fill="#FFC233" stroke="#241C35" stroke-width="3"/>' +
        '<circle cx="318" cy="168" r="8" fill="#FFF3CC"/>' +
        '<path d="M318 190v42" stroke="#241C35" stroke-width="4"/>' +
        '<ellipse cx="96" cy="92" rx="10" ry="6" fill="#FFC233" stroke="#241C35" stroke-width="2"/>' +
        '<ellipse cx="112" cy="92" rx="10" ry="6" fill="#FF5A1F" stroke="#241C35" stroke-width="2"/>' +
        '<circle cx="104" cy="92" r="3" fill="#241C35"/>',
      coast:
        '<rect width="420" height="280" fill="#D5F6F1"/>' +
        '<circle cx="54" cy="38" r="18" fill="#FFC233" stroke="#241C35" stroke-width="2.5"/>' +
        '<path d="M0 118c80 18 140-16 220 4s130-8 200 10v148H0z" fill="#14B8A6"/>' +
        '<path d="M0 168c70 16 130-10 210 6s140-8 210 8v98H0z" fill="#0E8A7D"/>' +
        '<ellipse cx="108" cy="196" rx="78" ry="32" fill="#3FA9F5" stroke="#241C35" stroke-width="4"/>' +
        '<ellipse cx="108" cy="196" rx="58" ry="20" fill="#1E7FCB"/>' +
        '<ellipse cx="268" cy="184" rx="62" ry="28" fill="#8B6CF6" stroke="#241C35" stroke-width="4"/>' +
        '<ellipse cx="268" cy="184" rx="44" ry="16" fill="#6E4FE0"/>' +
        '<circle cx="86" cy="194" r="8" fill="#FFC233" stroke="#241C35" stroke-width="2"/>' +
        '<circle cx="124" cy="204" r="6" fill="#FF6FA3" stroke="#241C35" stroke-width="2"/>' +
        '<path d="M96 188l8 10 10-4-6 10 8 8-12-2-6 10-2-12-12-2 10-6z" fill="#FF5A1F" stroke="#241C35" stroke-width="1.6"/>' +
        '<circle cx="250" cy="180" r="7" fill="#FBF6EC" stroke="#241C35" stroke-width="2"/>' +
        '<circle cx="284" cy="190" r="5" fill="#FFC233" stroke="#241C35" stroke-width="2"/>' +
        '<ellipse cx="176" cy="228" rx="16" ry="8" fill="#E6DBC6" stroke="#241C35" stroke-width="2.5"/>' +
        '<ellipse cx="318" cy="222" rx="14" ry="7" fill="#F6E4D0" stroke="#241C35" stroke-width="2.5"/>' +
        '<path d="M338 168c16-30 14-56 2-84" stroke="#C9772B" stroke-width="6" fill="none" stroke-linecap="round"/>' +
        '<path d="M352 92c18 8 22 22 10 34M328 108c-16 6-20 20-8 30" stroke="#1FA463" stroke-width="4" fill="none"/>',
      depot:
        '<rect width="420" height="280" fill="#E6DBC6"/>' +
        '<ellipse cx="210" cy="70" rx="80" ry="26" fill="#FFC233" opacity="0.2"/>' +
        '<path d="M210 0v24" stroke="#241C35" stroke-width="3"/>' +
        '<path d="M188 24h44l-8 18h-28z" fill="#FFC233" stroke="#241C35" stroke-width="3"/>' +
        '<rect x="292" y="18" width="112" height="86" rx="6" fill="#F2EADB" stroke="#241C35" stroke-width="3"/>' +
        '<rect x="308" y="36" width="28" height="10" rx="2" fill="#8E86A0" stroke="#241C35" stroke-width="2"/>' +
        '<rect x="348" y="34" width="8" height="42" rx="2" fill="#FF5A1F" stroke="#241C35" stroke-width="2"/>' +
        '<circle cx="378" cy="58" r="12" fill="#3FA9F5" stroke="#241C35" stroke-width="2.5"/>' +
        '<rect x="0" y="200" width="420" height="80" fill="#8B5A2B"/>' +
        '<path d="M0 200h420" stroke="#241C35" stroke-width="3"/>' +
        '<rect x="18" y="62" width="188" height="138" rx="10" fill="#FFFDF8" stroke="#241C35" stroke-width="4"/>' +
        '<rect x="34" y="78" width="156" height="86" rx="6" fill="#241C35"/>' +
        '<path d="M50 104l12 10-12 10" fill="none" stroke="#1FA463" stroke-width="4" stroke-linecap="round"/>' +
        '<rect x="70" y="102" width="58" height="8" rx="3" fill="#1FA463"/>' +
        '<rect x="70" y="120" width="92" height="8" rx="3" fill="#FFC233"/>' +
        '<rect x="70" y="138" width="40" height="8" rx="3" fill="#FF5A1F"/>' +
        '<rect x="86" y="200" width="52" height="14" rx="3" fill="#5B5170" stroke="#241C35" stroke-width="2.5"/>' +
        '<rect x="222" y="108" width="70" height="92" rx="8" fill="#FF5A1F" stroke="#241C35" stroke-width="4"/>' +
        '<circle cx="257" cy="142" r="16" fill="#FFC233" stroke="#241C35" stroke-width="3"/>' +
        '<rect x="236" y="168" width="42" height="16" rx="3" fill="#FFF3CC" stroke="#241C35" stroke-width="2.5"/>' +
        '<rect x="304" y="128" width="52" height="72" rx="6" fill="#3FA9F5" stroke="#241C35" stroke-width="3"/>' +
        '<rect x="314" y="142" width="32" height="18" rx="3" fill="#DDF0FE" stroke="#241C35" stroke-width="2"/>' +
        '<rect x="48" y="214" width="70" height="22" rx="4" fill="#C9772B" stroke="#241C35" stroke-width="2.5"/>' +
        '<rect x="132" y="222" width="54" height="18" rx="4" fill="#E6DBC6" stroke="#241C35" stroke-width="2.5"/>' +
        '<path d="M210 228h64M300 216h70" stroke="#F6E4D0" stroke-width="6" stroke-linecap="round"/>'
    };
    return '<svg viewBox="0 0 420 280" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">' +
        (scenes[world] || scenes.workshop) + '</svg>';
  }

  var WORLD_NAMES = {
    workshop: 'The Workshop',
    veld: 'Firefly Veld',
    market: 'Market Lane',
    karoo: 'Karoo Trails',
    garden: 'Fynbos Garden',
    coast: 'Tidepool Coast',
    depot: 'Fix-it Depot'
  };

  // One plain line about what the child does this week.
  var WEEK_BLURBS = {
    1: 'Look after a laptop, meet its parts, then fix one.',
    2: 'Point, click and drag.',
    3: 'Find the keys and feel the bumps.',
    4: 'Type words and capital letters.',
    5: 'Put steps in the right order.',
    6: 'Plan your steps, then go.',
    7: 'Repeat steps the quick way.',
    8: 'Find the mistake and fix it.'
  };

  function lessonHref(week, band, then) {
    var lesson = window.ThinkaLessons && ThinkaLessons.lessonByWeek(week);
    var grade = (window.ThinkaClass && ThinkaClass.session && ThinkaClass.session.grade) || '';
    if (!lesson || !lesson.ready) {
      return withLang('lessons.html?week=' + week);
    }
    return withLang('lesson-play.html?week=' + week + '&band=' + band +
        (grade ? '&grade=' + encodeURIComponent(grade) : '') +
        (then ? '&then=' + then : ''));
  }

  var lastToday = '';

  /**
   * Save and resume (lessons/player.js keeps thinkaResume_t1wN): a lesson
   * left part-way turns Start into a big "Continue where you left off"
   * button that names the exact step and jumps straight back there.
   */
  function readResume(week) {
    var raw;
    var rec;
    var learned = lessonPartDone(week, 'explainer');
    if (lessonPartDone(week, 'exercise')) {
      return null;
    }
    try {
      raw = localStorage.getItem('thinkaResume_t1w' + week);
      rec = raw ? JSON.parse(raw) : null;
    } catch (e) {
      rec = null;
    }
    if (!rec || typeof rec !== 'object' || (rec.band && rec.band !== lessonBand()) ||
        ((rec.part || 'explainer') === 'explainer' && learned)) {
      rec = null;
    }
    // Cycle 10: any started lesson counts, including Step 1 and "Learn done,
    // Practise not started yet" (Cycle 8 needed Step 2+, so a child back
    // from Practise Step 1 still saw Start).
    if (!rec && learned) {
      return {index: 0, part: 'exercise', label: '', next: true};
    }
    return rec;
  }

  function paintResume(play, week) {
    var rec = readResume(week);
    var words;
    var href;
    play.classList.toggle('is-resume', !!rec);
    if (!rec) {
      if (play.getAttribute('data-resume')) {
        play.removeAttribute('data-resume');
        play.textContent = 'Start';
      }
      play.removeAttribute('aria-label');
      return;
    }
    words = rec.next ? 'Week ' + week + ' · Practise next' :
        'Week ' + week + ' · Step ' + ((Number(rec.index) || 0) + 1) + ': ' + (rec.label || 'Keep going');
    href = play.getAttribute('href') || ('lesson-play.html?week=' + week);
    if (rec.part === 'exercise' && href.indexOf('part=exercise') === -1) {
      href += '&part=exercise';
    }
    if (!/[?&]resume=1(&|$)/.test(href)) {
      play.setAttribute('href', href + '&resume=1');
    }
    if (play.getAttribute('data-resume') !== words || play.textContent.indexOf('Continue where') !== 0) {
      play.setAttribute('data-resume', words);
      play.innerHTML = '<span class="hub-resume-main">Continue where you left off</span>' +
          '<small class="hub-resume-step"></small>';
      play.querySelector('.hub-resume-step').textContent = 'Continue ' + words;
    }
    play.setAttribute('aria-label', 'Continue where you left off: ' + words);
  }

  function paintToday() {
    var now = currentWeek();
    var behind = catchUpWeek();
    var week = behind || now;
    var lesson = window.ThinkaLessons && ThinkaLessons.lessonByWeek(week);
    var nowLesson = window.ThinkaLessons && ThinkaLessons.lessonByWeek(now);
    var band = lessonBand();
    var world = (lesson && lesson.world) || 'workshop';
    var key = [now, behind, band, world].join('|');
    if (lesson && lesson.world) {
      document.body.setAttribute('data-world', lesson.world);
    }
    document.body.setAttribute('data-band', band);
    document.body.setAttribute('data-catchup', behind ? String(behind) : '');
    var name = $('featuredName');
    var blurb = $('featuredBlurb');
    var kicker = $('featuredKicker');
    var then = $('todayThen');
    var play = $('thinkaPlayNow');
    var art = $('todayArt');
    var bot = $('todayBot');
    if (kicker) {
      kicker.textContent = behind ? 'Finish Week ' + behind + ' first' : 'This week\'s lesson';
    }
    if (name && lesson) {
      name.textContent = 'Week ' + week + ' · ' + (lesson.title || lesson.concept);
    }
    if (blurb && lesson) {
      blurb.textContent = (WORLD_NAMES[world] || 'This week') + '. ' + (WEEK_BLURBS[week] || '');
    }
    if (then) {
      then.hidden = !behind;
      then.textContent = behind && nowLesson ?
          'Then straight on to Week ' + now + ' · ' + (nowLesson.title || nowLesson.concept) + '.' : '';
    }
    if (play) {
      play.href = lessonHref(week, band, behind ? now : 0);
      paintResume(play, week);
    }
    if ($('gamesLessonGo')) {
      $('gamesLessonGo').setAttribute('href', lessonHref(week, band, behind ? now : 0));
    }
    if (key !== lastToday) {
      // Repaint the picture only when the week or world changes.
      lastToday = key;
      if (art) {
        var botHost = $('todayBot');
        art.innerHTML = worldArt(world);
        if (botHost) {
          art.appendChild(botHost);
        } else {
          botHost = document.createElement('div');
          botHost.id = 'todayBot';
          botHost.className = 'today-bot';
          art.appendChild(botHost);
        }
        bot = botHost;
      }
      if (bot && window.ThinkaBot) {
        ThinkaBot.mount(bot, {id: 'hubBot', pose: 'point'});
      }
    }
    paintTeacherChrome();
    paintLessons();
  }

  // -------------------------------------------------------------------
  // My Progress. Always on screen for a signed-in child, even before the
  // first badge. Built only when its data signature changes, so the
  // 5-second today poll, the 800 ms lock check and hover styles never
  // rebuild it (that rebuild was the old badge shelf flicker).

  var progressSig = '';
  var boardSpot = null;
  var boardFetched = 0;

  function lessonsDone() {
    var n = 0;
    var week;
    for (week = 1; week <= 8; week++) {
      if (lessonPartDone(week, 'exercise')) {
        n++;
      }
    }
    return n;
  }

  function lessonStars() {
    var total = 0;
    var week;
    for (week = 1; week <= 8; week++) {
      var raw = null;
      try {
        raw = window.localStorage.getItem('thinkaMetric_t1w' + week + '_exercise') ||
            window.localStorage.getItem('thinkaMetric_w' + week + '_exercise');
      } catch (e) {
        raw = null;
      }
      try {
        total += Math.max(0, Number((JSON.parse(raw || '{}') || {}).stars) || 0);
      } catch (e2) {
        // Ignore a broken metric.
      }
    }
    return total;
  }

  function childGrade() {
    var session = window.ThinkaClass && ThinkaClass.session;
    var g = Number(session && session.grade);
    return g >= 1 && g <= 9 ? g : 0;
  }

  function localSpot() {
    var grade = childGrade();
    if (!grade || !window.ThinkaRewards || !ThinkaRewards.localRows) {
      return null;
    }
    var rows = ThinkaRewards.localRows().filter(function(row) {
      return Number(row.grade) === grade && Number(row.points) > 0;
    }).sort(function(a, b) { return b.points - a.points; });
    var session = window.ThinkaClass && ThinkaClass.session;
    var id = session && session.studentId ? 'student:' + session.studentId : 'laptop';
    var i;
    for (i = 0; i < rows.length; i++) {
      if (rows[i].id === id) {
        return {rank: i + 1, of: rows.length, grade: grade};
      }
    }
    return {rank: 0, of: rows.length, grade: grade};
  }

  function fetchSpot() {
    var session = window.ThinkaClass && ThinkaClass.session;
    if (!session || !(window.ThinkaClass && ThinkaClass.server) || Date.now() - boardFetched < 30000) {
      return;
    }
    boardFetched = Date.now();
    var xhr = new XMLHttpRequest();
    xhr.open('GET', '/class/api/leaderboard?classId=' + encodeURIComponent(session.classId || ''), true);
    xhr.onreadystatechange = function() {
      var data;
      if (xhr.readyState !== 4 || xhr.status !== 200) {
        return;
      }
      try {
        data = JSON.parse(xhr.responseText);
      } catch (e) {
        return;
      }
      var grade = childGrade();
      var rows = ((data && data.grades) || {})[grade] || [];
      var spot = {rank: 0, of: rows.length, grade: grade};
      rows.forEach(function(row) {
        if (row.id === session.studentId) {
          spot.rank = row.rank;
        }
      });
      boardSpot = spot;
      paintMyProgress();
    };
    xhr.send(null);
  }

  function progressData() {
    var rewards = window.ThinkaRewards;
    var snap = rewards && rewards.snapshot ? rewards.snapshot() : {points: 0, badges: []};
    var games = rewards && rewards.extraGames ? rewards.extraGames() : [];
    var gameStars = 0;
    var trophies = 0;
    var gamePoints = 0;
    games.forEach(function(game) {
      gameStars += Number(game.stars) || 0;
      trophies += game.trophy ? 1 : 0;
      gamePoints += Number(game.points) || 0;
    });
    var spot = (window.ThinkaClass && ThinkaClass.server) ? boardSpot : localSpot();
    return {
      lessons: lessonsDone(),
      stars: lessonStars() + gameStars,
      trophies: trophies,
      points: (Number(snap.points) || 0) + gamePoints,
      badges: (snap.badges || []).slice().sort(),
      grade: childGrade(),
      spot: spot ? [spot.rank, spot.of, spot.grade] : null
    };
  }

  function paintMyProgress(force) {
    var panel = $('myProgress');
    var body = $('myProgressBody');
    var session = window.ThinkaClass && ThinkaClass.session;
    if (!panel || !body) {
      return false;
    }
    fetchSpot();
    var data = progressData();
    var sig = JSON.stringify(data) + '|' + (session ? session.studentId : '');
    if (sig === progressSig && !force) {
      return false;
    }
    progressSig = sig;
    var all = (window.ThinkaRewards && ThinkaRewards.BADGES) || [];
    var earned = {};
    data.badges.forEach(function(id) { earned[id] = true; });
    var surprise = (window.ThinkaQuestSurprise && ThinkaQuestSurprise.BADGES) || [];
    var foundSurprise = surprise.filter(function(b) { return earned[b.id]; });
    var got = all.filter(function(b) { return earned[b.id]; }).length;
    var badgeButtons = [];
    foundSurprise.forEach(function(badge) {
      badgeButtons.push('<button type="button" class="mp-badge is-earned is-surprise" title="' + badge.name +
          '" data-badge="' + badge.id + '">' +
          (window.ThinkaRewards ? ThinkaRewards.icon(badge.id, true) : '') + '</button>');
    });
    all.forEach(function(badge) {
      var on = !!earned[badge.id];
      badgeButtons.push('<button type="button" class="mp-badge' + (on ? ' is-earned' : ' is-locked') + '" title="' + badge.name +
          (on ? '' : ': ' + badge.how) + '" data-badge="' + badge.id + '">' +
          (window.ThinkaRewards ? ThinkaRewards.icon(badge.id, on) : '') + '</button>');
    });
    if (foundSurprise.length && foundSurprise.length < surprise.length) {
      badgeButtons.push('<button type="button" class="mp-badge is-locked is-mystery" title="Surprise" data-badge="mystery">' +
          (window.ThinkaRewards ? ThinkaRewards.icon('first-lamp', false, true) : '') + '</button>');
    }
    var pageSize = 18;
    var pages = Math.max(1, Math.ceil(badgeButtons.length / pageSize));
    var page = Math.max(0, Math.min(pages - 1, Number(panel.getAttribute('data-badge-page') || 0)));
    var manyBadges = badgeButtons.length > pageSize;
    var spot = data.spot;
    var spotText = !data.grade ? 'View grade leaderboard' :
        (spot && spot[0] ? '#' + spot[0] + ' on the Grade ' + data.grade + ' board' :
          'Earn points to join the Grade ' + data.grade + ' board');
    var html = '<div class="mp-stats">' +
        '<div class="mp-stat" data-stat="lessons"><b>' + data.lessons + ' of 8</b><span>lessons done</span></div>' +
        '<div class="mp-stat" data-stat="stars"><b>' + data.stars + '</b><span>' + (data.stars === 1 ? 'star' : 'stars') +
          (data.trophies ? ' · ' + data.trophies + (data.trophies === 1 ? ' trophy' : ' trophies') : '') + '</span></div>' +
        '<div class="mp-stat" data-stat="points"><b>' + data.points + '</b><span>points</span></div>' +
        '</div>' +
        '<a class="mp-board" id="myProgressBoard" href="leaderboard.html">' + spotText + '</a>' +
        '<p class="mp-badges-head">Badges <span>' + got + ' of ' + all.length +
          (foundSurprise.length ? ' · ' + foundSurprise.length + (foundSurprise.length === 1 ? ' surprise' : ' surprises') : '') +
          (manyBadges ? ' · Page ' + (page + 1) + ' of ' + pages : '') + '</span></p>' +
        '<div class="mp-badges' + (manyBadges ? ' is-many' : '') + '"' +
          (manyBadges ? ' role="group" aria-label="Badge collection"' : '') + '>';
    html += badgeButtons.slice(page * pageSize, page * pageSize + pageSize).join('');
    html += '</div>';
    if (manyBadges) {
      html += '<div class="mp-badge-nav">' +
          '<button type="button" class="tk-btn" id="mpBadgePrev"' + (page <= 0 ? ' disabled' : '') + '>Previous badges</button>' +
          '<button type="button" class="tk-btn" id="mpBadgeNext"' + (page >= pages - 1 ? ' disabled' : '') + '>More badges</button>' +
          '</div>';
    }
    body.innerHTML = html;
    if (window.ThinkaRewards && ThinkaRewards.bindTaps) ThinkaRewards.bindTaps(body);
    var prev = document.getElementById('mpBadgePrev');
    var next = document.getElementById('mpBadgeNext');
    if (prev) {
      prev.onclick = function() {
        panel.setAttribute('data-badge-page', String(Math.max(0, page - 1)));
        progressSig = '';
        paintProgress(true);
      };
    }
    if (next) {
      next.onclick = function() {
        panel.setAttribute('data-badge-page', String(Math.min(pages - 1, page + 1)));
        progressSig = '';
        paintProgress(true);
      };
    }
    panel.setAttribute('data-sig-paints', String(Number(panel.getAttribute('data-sig-paints') || 0) + 1));
    return true;
  }

  function teacherUnlocked() {
    try {
      if (sessionStorage.getItem('thinkaTeacherHub') === '1') {
        return true;
      }
      // Teacher Dashboard → Open Games (games.html?teacher=1): the dashboard
      // tab's Teacher session comes along, so every game and level opens.
      if (/[?&]teacher=1(&|$)/.test(String(location.search || '')) &&
          sessionStorage.getItem('thinkaTeacherDash') === '1') {
        // This tab plays every level too (BlocklyGames.isLevelPlayable).
        sessionStorage.setItem('thinkaTeacherGames', '1');
        return true;
      }
      return sessionStorage.getItem('thinkaTeacherGames') === '1';
    } catch (e) {
      return false;
    }
  }

  function paintTeacherChrome() {
    var tools = $('hubTeacher');
    var gate = $('teacherGate');
    var child = window.ThinkaClass && ThinkaClass.session;
    var open = !child && teacherUnlocked();
    if (tools) {
      tools.hidden = !open;
    }
    if (gate) {
      gate.hidden = !!child || open;
    }
    document.body.classList.toggle('is-student', !!child);
    document.body.classList.toggle('is-teacher', open);
    var who = document.getElementById('thinkaWho');
    if (who && open) {
      who.hidden = true;
      document.documentElement.classList.remove('thinka-maybe-gate');
    }
  }

  // -------------------------------------------------------------------
  // This week's lesson comes first. The other games stay locked until the
  // child finishes it, the teacher gives a games pass on the Teacher
  // Dashboard, or the teacher types the teacher code on this screen.

  var lastLock = null;

  function hubPassKey(week) {
    return 'thinkaHubPass_t1w' + week;
  }

  function lockReason() {
    var child = window.ThinkaClass && ThinkaClass.session;
    var week = currentWeek();
    if (!child && teacherUnlocked()) {
      return 'teacher';
    }
    if (lessonPartDone(week, 'exercise')) {
      return 'lesson';
    }
    if (window.ThinkaClass && ThinkaClass.hubPass) {
      return 'pass';
    }
    try {
      if (window.localStorage.getItem(hubPassKey(week)) === '1') {
        return 'code';
      }
    } catch (e) {
      // No storage: the teacher code still opens this page until reload.
    }
    if (paintLock.opened === week) {
      return 'code';
    }
    return '';
  }

  var OPEN_CHIPS = {
    lesson: 'Lesson done · games open',
    pass: 'Teacher pass · games open',
    code: 'Teacher pass · games open',
    teacher: 'Teacher view · all games open'
  };

  function paintLock(force) {
    var reason = lockReason();
    var band = lessonBand();
    var key = reason + '|' + band;
    if (key === lastLock && !force) {
      return reason;
    }
    lastLock = key;
    var locked = !reason;
    var lock = $('hubLock');
    var games = $('hubGames');
    var chip = $('hubOpenChip');
    document.body.classList.toggle('hub-locked', locked);
    document.body.setAttribute('data-hub', locked ? 'locked' : 'open');
    document.body.setAttribute('data-hub-open', reason || '');
    if (lock) {
      lock.hidden = !locked;
    }
    if (games) {
      games.hidden = locked;
    }
    if (chip) {
      chip.hidden = locked;
      chip.textContent = OPEN_CHIPS[reason] || '';
    }
    var title = $('hubLockTitle');
    var sub = $('hubLockSub');
    if (title) {
      title.textContent = band === 'foundation' ? 'Lesson first' :
          (band === 'intermediate' ? 'Finish this week\'s lesson' : 'Finish this week\'s lesson first');
    }
    if (sub) {
      sub.textContent = band === 'foundation' ? 'Then the games open.' :
          (band === 'intermediate' ? 'Then all the games open.' :
            'Then the practice games and free play open.');
    }
    paintGamesLinks(locked);
    paintQuest();
    if (!locked) {
      closePassForm();
    }
    return reason;
  }

  /**
   * Home: the one Games link says whether the games are open yet.
   * Games page (locked): "Go to this week's lesson" opens the lesson.
   */
  function paintGamesLinks(locked) {
    var home = $('homeGames');
    var state = $('homeGamesState');
    var lessonGo = $('gamesLessonGo');
    if (home) {
      home.setAttribute('data-locked', locked ? 'yes' : 'no');
      home.setAttribute('href', withLang('games.html'));
    }
    if (state) {
      state.textContent = locked ? 'Open after this week\'s lesson' : '19 games in 4 groups';
    }
    if (lessonGo) {
      lessonGo.setAttribute('href', playHref());
    }
  }

  /**
   * Home: the Thinka Quest tile names the world to play next (the first
   * open section with a level not done), from the packed level data.
   */
  function paintQuest() {
    var tile = $('homeQuest');
    var state = $('homeQuestState');
    var data = window.ThinkaQuestData;
    var gate = window.ThinkaQuestGate;
    if (!tile || !data) {
      return;
    }
    tile.setAttribute('href', withLang('quest.html'));
    // Old 2D maze progress becomes Thinka Quest progress (Cycle 17; safe to
    // repeat: it writes only what is new and never lowers stars).
    if (window.ThinkaQuestLegacy) {
      window.ThinkaQuestLegacy.run();
    }
    var session = window.ThinkaClass && window.ThinkaClass.session;
    var g = (session && Number(session.grade)) || 0;
    var M = window.Maze3DLevels;
    var visible = (M && M.worldsForGrade) ? M.worldsForGrade(g, false) :
      (data.sections || []).filter(function(s) { return s.status !== 'planned' && s.levels.length; });
    var open = visible.filter(function(s) {
      return !gate || gate.isOpen(s.id);
    });
    var doneKey = {};
    var byKey = {};
    (data.levels || []).forEach(function(lv) {
      doneKey[lv.key] = stored('maze3d', lv.id);
      byKey[lv.key] = lv;
    });
    var next = null;
    for (var i = 0; i < open.length && !next; i++) {
      for (var j = 0; j < open[i].levels.length; j++) {
        var key = open[i].levels[j];
        var lv = byKey[key];
        if (g && lv && lv.grades && lv.grades.length && lv.grades.indexOf(g) === -1) continue;
        if (!doneKey[key]) {
          next = open[i];
          break;
        }
      }
    }
    next = next || open[0] || null;
    if (state) {
      state.textContent = next ? next.name : 'Opens soon';
    }
    tile.setAttribute('data-section', next ? next.id : '');
  }

  /** The lesson a child should play now (catch-up first). */
  function playHref() {
    var now = currentWeek();
    var behind = catchUpWeek();
    return lessonHref(behind || now, lessonBand(), behind ? now : 0);
  }

  function openPassForm() {
    var form = $('hubPassForm');
    var open = $('hubPassOpen');
    var code = $('hubPassCode');
    if (!form) {
      return;
    }
    form.hidden = false;
    if (open) {
      open.hidden = true;
    }
    setPassMsg('', '');
    if (code) {
      if (window.ThinkaTeacherCode) {
        ThinkaTeacherCode.mask(code);
        ThinkaTeacherCode.clear(code);
      } else {
        code.value = '';
      }
      code.focus();
    }
  }

  function closePassForm() {
    var form = $('hubPassForm');
    var open = $('hubPassOpen');
    if (form) {
      form.hidden = true;
    }
    if (open) {
      open.hidden = false;
    }
  }

  function setPassMsg(text, kind) {
    var msg = $('hubPassMsg');
    if (!msg) {
      return;
    }
    msg.textContent = text;
    msg.className = 'hub-pass-msg' + (kind ? ' is-' + kind : '');
  }

  function submitPass(event) {
    var code = $('hubPassCode');
    var week = currentWeek();
    if (event) {
      event.preventDefault();
    }
    var entered = code ? (window.ThinkaTeacherCode ? ThinkaTeacherCode.value(code) : code.value) : '';
    if (!window.ThinkaConfig || !ThinkaConfig.checkTeacherPassword(entered)) {
      setPassMsg('Not that code. Try again.', 'retry');
      if (code) {
        if (window.ThinkaTeacherCode) {
          ThinkaTeacherCode.clear(code);
        } else {
          code.value = '';
        }
        code.focus();
      }
      return;
    }
    if (code && window.ThinkaTeacherCode) {
      ThinkaTeacherCode.clear(code);
    }
    paintLock.opened = week;
    try {
      // A progress key, so the pass follows the child to the class hub.
      window.localStorage.setItem(hubPassKey(week), '1');
    } catch (e) {
      // Open for this page only.
    }
    closePassForm();
    paintLock(true);
    setPassMsg('Games open for this week.', 'ok');
  }

  function bindPass() {
    var open = $('hubPassOpen');
    var go = $('hubPassGo');
    var code = $('hubPassCode');
    var cancel = $('hubPassCancel');
    if (open) {
      open.addEventListener('click', openPassForm);
    }
    if (go) {
      go.addEventListener('click', submitPass);
    }
    if (code) {
      code.addEventListener('keydown', function(event) {
        if (event.key === 'Enter') {
          submitPass(event);
        } else if (event.key === 'Escape') {
          closePassForm();
          setPassMsg('', '');
        }
      });
    }
    if (cancel) {
      cancel.addEventListener('click', function() {
        closePassForm();
        setPassMsg('', '');
      });
    }
    window.addEventListener('thinka:today', function() {
      paintLock();
      paintMyProgress();
    });
    // The Teacher opened or closed a week: repaint this week's lesson.
    window.addEventListener('thinka:weeks', function() {
      paintToday();
      paintLock(true);
    });
  }

  function init() {
    detectLanguage();
    document.body.classList.add('thinka-hub');
    fillLanguageMenu();
    paintProgress();
    paintToday();
    paintLessons();
    paintTeacherChrome();
    bindPass();
    paintLock(true);
    paintMyProgress(true);
    watchToday();
  }

  function watchToday() {
    var last = currentWeek() + '|' + catchUpWeek();
    setInterval(function() {
      var key = currentWeek() + '|' + catchUpWeek();
      if (key !== last) {
        last = key;
        paintToday();
      }
      paintLock();
    }, 800);
    // My Progress repaints itself only when its signature changes.
    setInterval(function() {
      paintMyProgress();
    }, 2500);
  }

  window.ThinkaHub = {
    catchUpWeek: catchUpWeek,
    lockReason: lockReason,
    playHref: playHref,
    paintMyProgress: paintMyProgress,
    progressData: progressData
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
