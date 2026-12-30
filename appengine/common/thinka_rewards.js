/**
 * Points and badges. Derived from lesson and bonus progress.
 * Never writes lesson stars or spreadsheet score columns.
 */
(function(root) {
  var BADGES = [
    {id: 'first-lamp', name: 'First lamp', how: 'Finish a first lesson.', colour: '#FF5A1F'},
    {id: 'computer-care', name: 'Computer care', how: 'Finish the computer basics lesson.', colour: '#3FA9F5'},
    {id: 'steady-mouse', name: 'Steady mouse', how: 'Finish the mouse lesson.', colour: '#8B6CF6'},
    {id: 'typing-speed', name: 'Typing speed', how: 'Finish a typing lesson or save a typing score.', colour: '#14B8A6'},
    {id: 'trail-maker', name: 'Trail maker', how: 'Finish the steps-in-order lesson.', colour: '#C9772B'},
    {id: 'loop-maker', name: 'Loop maker', how: 'Finish the loops lesson.', colour: '#8B6CF6'},
    {id: 'bug-fixer', name: 'Bug fixer', how: 'Finish the find-and-fix-bugs lesson.', colour: '#1FA463'},
    {id: 'perfect-week', name: 'Perfect week', how: 'Get three stars when you practise a lesson.', colour: '#FFC233'},
    {id: 'brave-try', name: 'Brave try', how: 'Finish a lesson after a wrong try.', colour: '#FF6FA3'},
    {id: 'five-bonus', name: 'Five bonus jobs', how: 'Finish five extra challenges.', colour: '#FF5A1F'},
    {id: 'ten-bonus', name: 'Ten bonus jobs', how: 'Finish ten extra challenges.', colour: '#FFC233'},
    {id: 'signal-tower', name: 'Signal tower', how: 'Light the Signal Tower.', colour: '#3FA9F5'},
    {id: 'bench-tech', name: 'Bench tech', how: 'Fix six broken computers with no wrong fix.', colour: '#C9772B'},
    {id: 'shipped', name: 'Game launched', how: 'Share your finished game in the class Arcade.', colour: '#FF5A1F'}
  ];

  var ICONS = {
    'first-lamp': '<path d="M24 10c-6 0-10 4.4-10 10 0 3.6 1.8 6.2 4.2 8.1V32h11.6v-3.9C32.2 26.2 34 23.6 34 20c0-5.6-4-10-10-10z" fill="#FFC233" stroke="#241C35" stroke-width="2.4"/><rect x="19" y="33" width="10" height="5" rx="1.5" fill="#FBF6EC" stroke="#241C35" stroke-width="2"/><path d="M24 6v3M14 12l2 2M34 12l-2 2" stroke="#FF5A1F" stroke-width="2.2" stroke-linecap="round"/>',
    'computer-care': '<rect x="10" y="12" width="28" height="18" rx="3" fill="#DDF0FE" stroke="#241C35" stroke-width="2.4"/><rect x="14" y="16" width="20" height="10" rx="1.5" fill="#3FA9F5"/><path d="M16 34h16" stroke="#241C35" stroke-width="2.4" stroke-linecap="round"/><path d="M24 20.5c1.6-2.4 5-.6 3.4 1.8L24 26l-3.4-3.7C19 19.9 22.4 18.1 24 20.5z" fill="#FF6FA3" stroke="#241C35" stroke-width="1.4"/>',
    'steady-mouse': '<rect x="16" y="10" width="16" height="26" rx="8" fill="#ECE6FF" stroke="#241C35" stroke-width="2.4"/><path d="M24 10v10" stroke="#241C35" stroke-width="2.2"/><circle cx="24" cy="18" r="2" fill="#8B6CF6"/><path d="M24 36c0 4 4 6 8 4" fill="none" stroke="#241C35" stroke-width="2.2" stroke-linecap="round"/>',
    'typing-speed': '<rect x="8" y="16" width="32" height="18" rx="3" fill="#D5F6F1" stroke="#241C35" stroke-width="2.4"/><path d="M13 22h4M20 22h4M27 22h4M34 22h2M13 28h22" stroke="#14B8A6" stroke-width="2.2" stroke-linecap="round"/><path d="M30 10l6 4-6 4" fill="none" stroke="#FF5A1F" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    'trail-maker': '<circle cx="14" cy="30" r="5" fill="#F6E4D0" stroke="#241C35" stroke-width="2.2"/><circle cx="24" cy="22" r="5" fill="#C9772B" stroke="#241C35" stroke-width="2.2"/><circle cx="34" cy="14" r="5" fill="#FFC233" stroke="#241C35" stroke-width="2.2"/><path d="M18 27l3-3M28 19l3-3" stroke="#241C35" stroke-width="2" stroke-linecap="round"/>',
    'loop-maker': '<path d="M16 24a8 8 0 1 1 3 6.2" fill="none" stroke="#8B6CF6" stroke-width="3.2" stroke-linecap="round"/><path d="M16 30l-1-7 7 2" fill="#8B6CF6" stroke="#241C35" stroke-width="1.6" stroke-linejoin="round"/><circle cx="24" cy="24" r="14" fill="none" stroke="#241C35" stroke-width="2.2"/>',
    shipped: '<path d="M24 6c7 5 10 12 8 21l-8 5-8-5c-2-9 1-16 8-21z" fill="#FBF6EC" stroke="#241C35" stroke-width="2.2" stroke-linejoin="round"/><circle cx="24" cy="18" r="3.6" fill="#3FA9F5" stroke="#241C35" stroke-width="1.8"/><path d="M19 32l-3 8M29 32l3 8M24 34v8" stroke="#FF5A1F" stroke-width="2.8" stroke-linecap="round"/>',
    'bug-fixer': '<ellipse cx="24" cy="25" rx="8" ry="10" fill="#DAF5E6" stroke="#241C35" stroke-width="2.2"/><circle cx="24" cy="16" r="4" fill="#1FA463" stroke="#241C35" stroke-width="2"/><path d="M12 20l6 3M36 20l-6 3M12 30h6M36 30h-6M24 35v5" stroke="#241C35" stroke-width="2.1" stroke-linecap="round"/><path d="M30 12l6-4" stroke="#FF5A1F" stroke-width="2.4" stroke-linecap="round"/>',
    'perfect-week': '<path d="M24 9l3.2 6.6 7.2.7-5.4 4.8 1.6 7.1L24 24.8 17.4 28.2l1.6-7.1-5.4-4.8 7.2-.7z" fill="#FFC233" stroke="#241C35" stroke-width="2.2"/><path d="M12 34h24" stroke="#241C35" stroke-width="2.2" stroke-linecap="round"/><circle cx="16" cy="34" r="2" fill="#FF5A1F"/><circle cx="24" cy="34" r="2" fill="#FF5A1F"/><circle cx="32" cy="34" r="2" fill="#FF5A1F"/>',
    'brave-try': '<path d="M18 28c0-6 3-10 6-12 3 2 6 6 6 12" fill="#FFE3EE" stroke="#241C35" stroke-width="2.2"/><path d="M16 28h16v6H16z" fill="#FF6FA3" stroke="#241C35" stroke-width="2.2"/><path d="M24 12v4" stroke="#241C35" stroke-width="2.2" stroke-linecap="round"/><path d="M14 18l3 2M34 18l-3 2" stroke="#8B6CF6" stroke-width="2.2" stroke-linecap="round"/>',
    'five-bonus': '<circle cx="24" cy="24" r="13" fill="#FFE3D6" stroke="#241C35" stroke-width="2.2"/><path d="M24 14l2.2 4.6 5 .5-3.8 3.4 1.1 5L24 25.4 19.5 27.5l1.1-5-3.8-3.4 5-.5z" fill="#FF5A1F" stroke="#241C35" stroke-width="1.5"/><text x="24" y="36" text-anchor="middle" font-size="8" font-weight="700" fill="#241C35">5</text>',
    'ten-bonus': '<rect x="12" y="14" width="24" height="20" rx="4" fill="#FFF3CC" stroke="#241C35" stroke-width="2.2"/><path d="M18 14v-3h12v3" fill="#FFC233" stroke="#241C35" stroke-width="2"/><text x="24" y="28" text-anchor="middle" font-size="11" font-weight="700" fill="#241C35">10</text>',
    'signal-tower': '<path d="M24 8l8 28H16z" fill="#DDF0FE" stroke="#241C35" stroke-width="2.2" stroke-linejoin="round"/><rect x="21" y="18" width="6" height="6" rx="1" fill="#FFC233" stroke="#241C35" stroke-width="1.6"/><path d="M14 36h20" stroke="#241C35" stroke-width="2.4" stroke-linecap="round"/><circle cx="24" cy="12" r="2.4" fill="#FF5A1F" stroke="#241C35" stroke-width="1.4"/>',
    'bench-tech': '<rect x="10" y="18" width="28" height="16" rx="3" fill="#F6E4D0" stroke="#241C35" stroke-width="2.2"/><path d="M16 18v-4h16v4" fill="#C9772B" stroke="#241C35" stroke-width="2"/><circle cx="24" cy="26" r="4" fill="#FFC233" stroke="#241C35" stroke-width="1.8"/>'
  };

  var WORLD_RIM = {
    karoo: '#E9A563', fynbos: '#3CC995', tidepool: '#5BC2D2', depot: '#9DB3D6',
    cloudhop: '#8EC8F0', firefly: '#6FAE6A', safari: '#E7BE5E', market: '#C98A5E',
    space: '#6E74BE', lesson: '#FF8A62', game: '#FFC233'
  };

  function surpriseApi() {
    return root.ThinkaQuestSurprise || null;
  }

  function surpriseList() {
    var api = surpriseApi();
    return (api && api.BADGES) || [];
  }

  var WORLD_LOOK = {
    karoo: ['#FFB347', '#FFF0A8', '#F59E0B', '#FF7A45'],
    fynbos: ['#3CC764', '#D9F7C5', '#65D36E', '#ED4C9A'],
    tidepool: ['#2F8DE4', '#D5F2FF', '#57B5F5', '#FF6F61'],
    depot: ['#FF9F32', '#FFE9B8', '#FFC04D', '#3978D8'],
    cloudhop: ['#367FDC', '#BFE8FF', '#60B7F2', '#FF70A8'],
    firefly: ['#294C8F', '#6575C8', '#344A9E', '#37B96B'],
    safari: ['#E85D45', '#FFF0AE', '#FFD76A', '#38A85A'],
    market: ['#D94D91', '#FFE0EF', '#FF9FC5', '#F5B82E'],
    space: ['#6744C5', '#9B79EB', '#4E38A8', '#FFC928'],
    lesson: ['#FF704D', '#FFF7E8', '#FFE0B5', '#FF704D'],
    game: ['#FFB800', '#FFF4B0', '#FFD84D', '#FF704D']
  };

  var medalSerial = 0;

  /** Chunky, glossy medal with ribbon tails, like the Thinka Bot toys. */
  function medalWrap(art, rim, look) {
    var colours = look || ['#FF704D', '#FFF7E8', '#FFE0B5', '#FF704D'];
    var id = 'thinka-medal-' + (++medalSerial) + '-';
    rim = rim || colours[0];
    return '<defs>' +
        '<linearGradient id="' + id + 'face" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="' + colours[1] + '"/>' +
        '<stop offset="1" stop-color="' + colours[2] + '"/></linearGradient>' +
        '<linearGradient id="' + id + 'rim" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="#FFF29A"/><stop offset=".32" stop-color="#FFD23F"/>' +
        '<stop offset="1" stop-color="#F5A800"/></linearGradient></defs>' +
        '<path d="M12 28L7.5 47l7.2-3.5 4.8 4.2L27 30z" fill="' + colours[3] + '" stroke="#302344" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<path d="M36 28l4.5 19-7.2-3.5-4.8 4.2L21 30z" fill="' + colours[0] + '" stroke="#302344" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<circle cx="24" cy="23.5" r="20.8" fill="#C87800" stroke="#302344" stroke-width="1.8"/>' +
        '<circle cx="24" cy="21.8" r="20.8" fill="url(#' + id + 'rim)" stroke="#302344" stroke-width="1.8"/>' +
        '<circle cx="24" cy="21.8" r="17.7" fill="' + rim + '" stroke="#302344" stroke-width="1.1"/>' +
        '<circle cx="24" cy="21.8" r="15.8" fill="url(#' + id + 'face)"/>' +
        '<g transform="translate(1.2 -4.4) scale(.95)">' + art + '</g>' +
        '<path d="M8.2 13.5C11 6.5 17 3.5 23.5 3.4" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" opacity=".85"/>' +
        '<path d="M11 15.5c1.4-2.8 3.3-4.5 5.5-5.6" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" opacity=".65"/>' +
        '<path d="M40.5 5.2l1.1 2.4 2.6.3-1.9 1.8.5 2.6-2.3-1.3-2.3 1.3.5-2.6-1.9-1.8 2.6-.3z" fill="#FFFBEA" stroke="#302344" stroke-width=".9" stroke-linejoin="round"/>';
  }

  function surpriseArt(badge) {
    var ink = ' stroke="#302344" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"';
    var emblem = {
      karoo:
        '<circle cx="29" cy="20" r="7.5" fill="#FFD928"' + ink + '/>' +
        '<path d="M11 36l7-12 5 7 7-8 7 13z" fill="#D96B3D"' + ink + '/>' +
        '<path d="M18 36c-1-7-5-8-5-11 4 0 6 3 6 5 0-5 1-8 3-9 2 4 1 8 0 11 2-3 4-4 6-4 0 4-3 6-4 8z" fill="#43B85C"' + ink + '/>',
      fynbos:
        '<path d="M24 36C15 36 11 30 12 26c7 0 11 3 12 10zm0 0c9 0 13-6 12-10-7 0-11 3-12 10z" fill="#36B85C"' + ink + '/>' +
        '<path d="M24 34c-12-2-13-12-12-17l6 3 1-8 5 5 3-7 3 8 6-4 0 8 5-2c1 8-5 14-17 14z" fill="#FF5FA2"' + ink + '/>' +
        '<path d="M24 34c-6-4-7-10-6-13l6 4 6-4c1 4-1 10-6 13z" fill="#FFD928"' + ink + '/>',
      tidepool:
        '<path d="M12 18c-3 3-2 8 3 9l2-5-4-1zm24 0c3 3 2 8-3 9l-2-5 4-1z" fill="#FF6457"' + ink + '/>' +
        '<path d="M16 32l-5 4m7-2-2 5m16-7 5 4m-7-2 2 5M20 20v-5m8 5v-5" fill="none"' + ink + '/>' +
        '<circle cx="20" cy="15" r="2.6" fill="#FFF8E8"' + ink + '/><circle cx="28" cy="15" r="2.6" fill="#FFF8E8"' + ink + '/>' +
        '<ellipse cx="24" cy="27" rx="11" ry="8" fill="#FF6457"' + ink + '/>' +
        '<path d="M20 27c2 3 6 3 8 0" fill="none"' + ink + '/>' +
        '<path d="M12 38c3-3 5 2 8 0s5-2 8 0 5 2 8 0" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>',
      depot:
        '<path d="M18 20v-5h12v5" fill="none"' + ink + '/>' +
        '<rect x="11" y="20" width="26" height="16" rx="4" fill="#397DE0"' + ink + '/>' +
        '<path d="M11 26h26" fill="none"' + ink + '/>' +
        '<rect x="21" y="23" width="6" height="7" rx="1.5" fill="#FFD928"' + ink + '/>' +
        '<path d="M15 31v2m18-2v2" stroke="#FFF8E8" stroke-width="2" stroke-linecap="round"/>',
      cloudhop:
        '<path d="M28 12l2.1 4.3 4.7.7-3.4 3.3.8 4.7-4.2-2.2-4.2 2.2.8-4.7-3.4-3.3 4.7-.7z" fill="#FFD928"' + ink + '/>' +
        '<path d="M15 36h19c8 0 8-11 0-11-1-7-11-9-14-2-6-1-10 4-8 7-5 1-4 6 3 6z" fill="#FFFFFF"' + ink + '/>' +
        '<path d="M18 30c0 2 12 2 13 0" fill="none" stroke="#8DD0F5" stroke-width="2" stroke-linecap="round"/>',
      firefly:
        '<path d="M23 23c-12-12-17 2-3 6zm2 0c12-12 17 2 3 6z" fill="#C7F3FF"' + ink + '/>' +
        '<circle cx="24" cy="30" r="9" fill="#FFE86B" opacity=".3"/>' +
        '<ellipse cx="24" cy="30" rx="6.5" ry="7.5" fill="#FFE135"' + ink + '/>' +
        '<circle cx="24" cy="20" r="6" fill="#302344"' + ink + '/>' +
        '<circle cx="22" cy="19.5" r="1.8" fill="#FFFFFF"/><circle cx="26.5" cy="19.5" r="1.8" fill="#FFFFFF"/>' +
        '<path d="M21 14l-3-3m8 3 3-3" fill="none" stroke="#FFF8E8" stroke-width="1.8" stroke-linecap="round"/>',
      safari:
        '<circle cx="14" cy="17" r="5" fill="#F5A623"' + ink + '/><circle cx="34" cy="17" r="5" fill="#F5A623"' + ink + '/>' +
        '<path d="M24 12l5 3 6 0 1 6 3 5-4 5-1 6-7 0-3 3-4-3-7 0-1-6-4-5 3-5 1-6 6 0z" fill="#E87432"' + ink + '/>' +
        '<ellipse cx="24" cy="26.5" rx="10" ry="10" fill="#FFD84D"' + ink + '/>' +
        '<circle cx="20.5" cy="24" r="1.6" fill="#302344"/><circle cx="27.5" cy="24" r="1.6" fill="#302344"/>' +
        '<path d="M21.5 28h5L24 31z" fill="#302344" stroke="#302344" stroke-linejoin="round"/>' +
        '<path d="M24 31c-1 3-4 2-4 1m4-1c1 3 4 2 4 1" fill="none" stroke="#302344" stroke-width="1.5" stroke-linecap="round"/>',
      market:
        '<rect x="14" y="20" width="20" height="16" rx="2" fill="#FFF8E8"' + ink + '/>' +
        '<circle cx="19" cy="29" r="3" fill="#FF704D"/><circle cx="25" cy="29" r="3" fill="#4DBF64"/><circle cx="30" cy="29" r="2.5" fill="#FFC928"/>' +
        '<path d="M12 30h24v6H12z" fill="#9A63D8"' + ink + '/>' +
        '<path d="M15 14h18l5 9c0 4-7 4-7 0 0 4-7 4-7 0 0 4-7 4-7 0 0 4-7 4-7 0z" fill="#FFF8E8"' + ink + '/>' +
        '<path d="M19 14h10l2 9c0 4-7 4-7 0 0 4-7 4-7 0z" fill="#F24F59"/>',
      space:
        '<path d="M13 16v4m-2-2h4m21 15v4m-2-2h4" fill="none" stroke="#FFF8B8" stroke-width="1.8" stroke-linecap="round"/>' +
        '<circle cx="24" cy="26" r="10.5" fill="#FF7A59"' + ink + '/>' +
        '<path d="M17 20c5-3 10-1 12 1s5 1 6 2" fill="none" stroke="#FFB04D" stroke-width="3" stroke-linecap="round"/>' +
        '<path d="M15 27C5 34 9 38 20 35c11-3 23-13 19-16-2-1-5-1-8 0" fill="none" stroke="#302344" stroke-width="5" stroke-linecap="round"/>' +
        '<path d="M15 27C5 34 9 38 20 35c11-3 23-13 19-16-2-1-5-1-8 0" fill="none" stroke="#FFE15A" stroke-width="2.3" stroke-linecap="round"/>'
    };
    var look = WORLD_LOOK[badge.world] || WORLD_LOOK.karoo;
    return medalWrap(emblem[badge.world] || emblem.karoo, look[0], look);
  }

  function mysteryArt() {
    return medalWrap('<circle cx="24" cy="26" r="11" fill="#1D4A53" stroke="#302344" stroke-width="1.8"/>' +
        '<circle cx="20" cy="25" r="2.4" fill="#8AF3E3"/><circle cx="28" cy="25" r="2.4" fill="#8AF3E3"/>' +
        '<path d="M20 30c2 2 6 2 8 0" fill="none" stroke="#8AF3E3" stroke-width="1.8" stroke-linecap="round"/>',
        '#8575A8', ['#8575A8', '#D9D0EA', '#B8AAD5', '#8575A8']);
  }

  var LOCK = '<svg class="badge-lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="11" width="12" height="9" rx="2" fill="#F2EADB" stroke="#5B5170" stroke-width="1.8"/><path d="M8.5 11V8.5a3.5 3.5 0 0 1 7 0V11" fill="none" stroke="#5B5170" stroke-width="1.8"/></svg>';

  function store() {
    try {
      return root.localStorage;
    } catch (err) {
      return null;
    }
  }

  function parse(raw) {
    if (!raw) return null;
    if (typeof raw === 'object') return raw;
    try {
      return JSON.parse(raw);
    } catch (err) {
      return null;
    }
  }

  function readKey(key) {
    var local = store();
    if (!local) return null;
    return parse(local.getItem(key));
  }

  function metric(week, part) {
    return readKey('thinkaMetric_t1w' + week + '_' + part) ||
        readKey('thinkaMetric_w' + week + '_' + part) || {};
  }

  function starsOf(blob) {
    var n = Number(blob && blob.stars) || 0;
    return n > 0 ? n : 0;
  }

  function bonusRounds() {
    var total = 0;
    var week;
    for (week = 1; week <= 8; week++) {
      var blob = readKey('thinkaBonus_t1w' + week) || {};
      total += Number(blob.rounds) || 0;
    }
    return total;
  }

  function bonusPoints() {
    var total = 0;
    var week;
    for (week = 1; week <= 8; week++) {
      var blob = readKey('thinkaBonus_t1w' + week) || {};
      total += Number(blob.xp) || 0;
    }
    return total;
  }

  function lessonPoints() {
    var total = 0;
    var week;
    for (week = 1; week <= 8; week++) {
      var explainer = metric(week, 'explainer');
      var exercise = metric(week, 'exercise');
      if (explainer.completedAt || starsOf(explainer)) total += 10;
      total += starsOf(exercise) * 5;
    }
    return total;
  }

  function earnedIds() {
    var ids = [];
    var week;
    var anyLesson = false;
    var perfect = false;
    var brave = false;
    for (week = 1; week <= 8; week++) {
      var explainer = metric(week, 'explainer');
      var exercise = metric(week, 'exercise');
      if (explainer.completedAt || exercise.completedAt || starsOf(exercise) || starsOf(explainer)) {
        anyLesson = true;
      }
      if (starsOf(exercise) >= 3) perfect = true;
      if (starsOf(exercise) >= 1 && (Number(exercise.attempts) || 0) > 1) brave = true;
    }
    var keys = readKey('thinkaMetric_keys') || {};
    var tower = readKey('thinkaTower_t1') || {};
    var lamps = tower.lamps || [];
    var lit = lamps.some(function(lamp) { return !!lamp; });
    var bonus = bonusRounds();
    if (anyLesson) ids.push('first-lamp');
    if (starsOf(metric(1, 'exercise')) || metric(1, 'exercise').completedAt) ids.push('computer-care');
    if (starsOf(metric(2, 'exercise')) || metric(2, 'exercise').completedAt) ids.push('steady-mouse');
    if (starsOf(metric(3, 'exercise')) || starsOf(metric(4, 'exercise')) || Number(keys.wpm) > 0) {
      ids.push('typing-speed');
    }
    if (starsOf(metric(5, 'exercise')) || metric(5, 'exercise').completedAt) ids.push('trail-maker');
    if (starsOf(metric(7, 'exercise')) || metric(7, 'exercise').completedAt) ids.push('loop-maker');
    if (starsOf(metric(8, 'exercise')) || metric(8, 'exercise').completedAt) ids.push('bug-fixer');
    if (perfect) ids.push('perfect-week');
    if (brave) ids.push('brave-try');
    if (bonus >= 5) ids.push('five-bonus');
    if (bonus >= 10) ids.push('ten-bonus');
    if (lit) ids.push('signal-tower');
    var bench = metric(1, 'exercise');
    if (bench.game === 'bench' && bench.meta && Number(bench.meta.tickets) >= 6 &&
        Number(bench.wrongAttempts || 0) === 0) {
      ids.push('bench-tech');
    }
    var cart = readKey('thinkaCart_t1') || {};
    if (Number(cart.launchedAt) > 0) ids.push('shipped');
    return ids;
  }

  // -------------------------------------------------------------------
  // Extra games outside the weekly lesson. Same ids, tracks, tiers and
  // points as EXTRA_GAMES in build/class_store.py (tracks mirror
  // common/progress_catalog.json). Stars: first level, half, all levels.
  // Three stars is a trophy.
  // Thinka Quest (Cycle 17) replaced the 2D maze here: its levels are
  // maze3d1..maze3d<QUEST_LEVELS> (common/quest_progress.json; the Quest
  // pages copy old 2D progress onto them, common/quest_legacy.js).
  var QUEST_LEVELS = 153;
  var EXTRA_GAMES = [
    {id: 'quest', name: 'Thinka Quest', colour: 'var(--ochre)', tracks: [['maze3d', QUEST_LEVELS]]},
    {id: 'bird', name: 'Bird', colour: 'var(--sky)', tracks: [['bird', 10]]},
    {id: 'turtle', name: 'Turtle', colour: 'var(--fyn)', tracks: [['turtle', 10]]},
    {id: 'movie', name: 'Movie', colour: 'var(--pro)', tracks: [['movie', 10]]},
    {id: 'music', name: 'Music', colour: 'var(--jac)', tracks: [['music', 10]]},
    {id: 'pond', name: 'Pond', colour: 'var(--tide)', tracks: [['pond-tutor', 10], ['pond-duck', 10]]},
    {id: 'keys', name: 'Keys', colour: 'var(--tide)', tracks: [['keys_lessons', 8], ['keys_race', 5], ['keys_code', 6]]},
    {id: 'arcade', name: 'Arcade', colour: 'var(--ember)', tracks: [['arcade_pop', 6], ['arcade_drag', 6],
      ['arcade_catch', 6], ['arcade_zap', 6], ['arcade_combo', 6]]},
    {id: 'race', name: 'Race', colour: 'var(--sun)', race: true},
    {id: 'reboot', name: 'Reboot', colour: 'var(--ochre)', tracks: [['reboot', 10]]},
    {id: 'puzzle', name: 'Puzzle', colour: 'var(--sky)', tracks: [['puzzle', 1]]},
    {id: 'bonus', name: 'Bonus challenges', colour: 'var(--sun)', bonus: true}
  ];
  var RACE_GOAL = 5;
  var BONUS_GOAL = 10;

  function gameTier(done, total) {
    if (done <= 0 || total <= 0) return 0;
    if (done >= total) return 3;
    if (done * 2 >= total) return 2;
    return 1;
  }

  /**
   * Pure: stars, trophy and points per extra game. raw(key) returns the
   * stored string or null (localStorage.getItem, or a synced progress map).
   */
  function extraGames(raw) {
    var get = raw || function(key) {
      var local = store();
      return local ? local.getItem(key) : null;
    };
    return EXTRA_GAMES.map(function(game) {
      var done = 0;
      var total = 0;
      if (game.race) {
        var race = parse(get('thinkaGame_race')) || {};
        done = Math.min(RACE_GOAL, Number(race.races) || 0);
        total = RACE_GOAL;
      } else if (game.bonus) {
        var rounds = 0;
        var week;
        for (week = 1; week <= 8; week++) {
          rounds += Number((parse(get('thinkaBonus_t1w' + week)) || {}).rounds) || 0;
        }
        done = Math.min(BONUS_GOAL, rounds);
        total = BONUS_GOAL;
      } else {
        game.tracks.forEach(function(track) {
          var level;
          total += track[1];
          for (level = 1; level <= track[1]; level++) {
            if (get(track[0] + level)) done++;
          }
        });
      }
      var stars = gameTier(done, total);
      return {
        id: game.id,
        name: game.name,
        done: done,
        total: total,
        stars: stars,
        trophy: stars === 3,
        // Bonus challenges already score through bonus points.
        points: game.bonus ? 0 : done * 2 + stars * 5 + (stars === 3 ? 10 : 0)
      };
    });
  }

  function gameById(id) {
    var i;
    for (i = 0; i < EXTRA_GAMES.length; i++) {
      if (EXTRA_GAMES[i].id === id) return EXTRA_GAMES[i];
    }
    return null;
  }

  /** Names only in Teams + names mode, Grades 7–9, opted in, not hidden. */
  function boardNameOk(mode, grade, showName, hidden) {
    return mode === 'names' && Number(grade) >= 7 && !!showName && !hidden;
  }

  /** Pure: per-grade boards, Grade 1 … Grade 9. A row never leaves its grade. */
  function buildBoards(rows) {
    var boards = {};
    var grade;
    for (grade = 1; grade <= 9; grade++) boards[String(grade)] = [];
    (rows || []).forEach(function(row) {
      var g = Number(row && row.grade);
      if (!(g >= 1 && g <= 9) || Math.floor(g) !== g || !(Number(row.points) > 0)) return;
      var copy = {};
      Object.keys(row).forEach(function(key) { copy[key] = row[key]; });
      boards[String(g)].push(copy);
    });
    Object.keys(boards).forEach(function(key) {
      boards[key].sort(function(a, b) {
        return (Number(b.points) - Number(a.points)) || (Number(b.stars || 0) - Number(a.stars || 0)) ||
            String(a.id || '').localeCompare(String(b.id || ''));
      });
      boards[key].forEach(function(row, i) { row.rank = i + 1; });
    });
    return boards;
  }

  /** This child's score for the boards: lesson and bonus points plus extra games. */
  function boardScore(raw) {
    var snap = snapshot();
    var games = extraGames(raw);
    return {
      points: snap.points + games.reduce(function(sum, g) { return sum + g.points; }, 0),
      stars: games.reduce(function(sum, g) { return sum + g.stars; }, 0),
      trophies: games.filter(function(g) { return g.trophy; }).length,
      badges: snap.badges.length,
      games: games
    };
  }

  function localGrade() {
    var session = root.ThinkaClass && root.ThinkaClass.session;
    var g = Number(session && session.grade);
    if (!(g >= 1 && g <= 9)) {
      var local = store();
      g = Number(local && (local.getItem('thinkaPref_grade') || local.getItem('thinkaLessonGrade')));
    }
    return g >= 1 && g <= 9 ? g : 0;
  }

  /**
   * Offline board (no class hub): this laptop keeps its own rows, one per
   * child who used it, filed under their grade.
   */
  function updateLocalBoard() {
    var local = store();
    var grade = localGrade();
    // With the class hub the server keeps the boards; this is only offline.
    if (!local || !grade || (root.ThinkaClass && root.ThinkaClass.server)) return null;
    var session = root.ThinkaClass && root.ThinkaClass.session;
    var board = parse(local.getItem('thinkaBoard_local')) || {};
    var rows = board.rows && typeof board.rows === 'object' ? board.rows : {};
    var id = session && session.studentId ? 'student:' + session.studentId : 'laptop';
    var score = boardScore();
    rows[id] = {id: id, grade: grade, points: score.points, stars: score.stars, trophies: score.trophies,
      badges: score.badges, name: '', updatedAt: Math.floor(Date.now() / 1000)};
    var next = JSON.stringify({rows: rows});
    if (local.getItem('thinkaBoard_local') !== next) {
      local.setItem('thinkaBoard_local', next);
    }
    return rows[id];
  }

  function localRows() {
    var local = store();
    var board = parse(local && local.getItem('thinkaBoard_local')) || {};
    var rows = board.rows && typeof board.rows === 'object' ? board.rows : {};
    return Object.keys(rows).map(function(key) { return rows[key]; });
  }

  function gameRewardIds(games) {
    var ids = [];
    (games || extraGames()).forEach(function(game) {
      var tier;
      for (tier = 1; tier <= game.stars; tier++) ids.push('game-' + game.id + '-' + tier);
    });
    return ids;
  }

  function badgeById(id) {
    var i;
    for (i = 0; i < BADGES.length; i++) {
      if (BADGES[i].id === id) return BADGES[i];
    }
    var surprise = surpriseApi() && surpriseApi().byId(id);
    if (surprise) {
      return {id: surprise.id, name: surprise.name, how: surprise.how, youngHow: surprise.youngHow,
        colour: WORLD_RIM[surprise.world] || '#FF8A62', surprise: true, world: surprise.world, level: surprise.level};
    }
    var m = /^game-([a-z-]+)-([123])$/.exec(String(id || ''));
    var game = m && gameById(m[1]);
    if (game) {
      var tier = Number(m[2]);
      return {id: id, game: game.id, tier: tier, colour: game.colour,
        name: tier === 3 ? game.name + ' trophy' : game.name + ' star ' + tier,
        how: tier === 3 ? 'Finish every ' + game.name + ' level.' : 'Keep playing ' + game.name + '.'};
    }
    return null;
  }

  /** A glossy Thinka Bot medal for extra-game stars. Three stars is a trophy. */
  function gamePatch(game, small) {
    var spec = gameById(game.id) || {colour: 'var(--sun)'};
    var stars = '';
    var i;
    for (i = 0; i < 3; i++) {
      stars += '<circle class="gp-ring' + (i < game.stars ? ' is-on' : '') + '" cx="' + (16 + i * 8) + '" cy="34" r="2.4"/>';
    }
    var gameColour = /^#[0-9A-Fa-f]{6}$/.test(String(spec.colour)) ? spec.colour : '#FFB800';
    var medalFace = game.trophy ?
        '<path d="M17 16h14v5h5v4c0 5-4 7-7 7-1 3-3 4-3 4v3h5v3H17v-3h5v-3c0 0-2-1-3-4-3 0-7-2-7-7v-4h5z" fill="#FFD928" stroke="#302344" stroke-width="1.8" stroke-linejoin="round"/><path d="M20 19h2v6" fill="none" stroke="#FFF8D8" stroke-width="2" stroke-linecap="round"/>' :
        '<rect x="14" y="17" width="20" height="17" rx="7" fill="#FFF6E6" stroke="#302344" stroke-width="1.8"/>' +
        '<rect x="16.5" y="20" width="15" height="11" rx="5" fill="#1D4A53"/>' +
        '<circle cx="21" cy="25.5" r="1.8" fill="#8AF3E3"/><circle cx="27" cy="25.5" r="1.8" fill="#8AF3E3"/>' +
        '<path d="M24 17v-3" stroke="#302344" stroke-width="1.8"/><circle cx="24" cy="13.5" r="1.8" fill="#FF704D"/>';
    return '<span class="game-patch' + (game.stars ? ' is-earned' : ' is-locked') + (game.trophy ? ' is-trophy' : '') +
        (small ? ' is-small' : '') + '" style="--gp:' + spec.colour + '">' +
        '<svg viewBox="0 0 48 48" aria-hidden="true">' +
        medalWrap('<g transform="translate(3.6 4.6) scale(.85)">' + medalFace + stars + '</g>',
            gameColour, [gameColour, '#FFFFFF', gameColour, gameColour]) +
        '</svg></span>';
  }

  var LESSON_TINT = {
    '#FF5A1F': ['#FFF1E8', '#FFD0B5'],
    '#3FA9F5': ['#EAF7FF', '#A9DCFF'],
    '#8B6CF6': ['#F3EDFF', '#CDBDFF'],
    '#14B8A6': ['#E5FAF2', '#A5E8CC'],
    '#C9772B': ['#FFF5D9', '#FFDA8C'],
    '#1FA463': ['#EDFBE5', '#B6EAA0'],
    '#FFC233': ['#FFFBE0', '#FFE98A'],
    '#FF6FA3': ['#FFF0F6', '#FFC6DF']
  };

  function icon(id, earned, mystery) {
    var badge = badgeById(id);
    var art;
    if (mystery) art = mysteryArt();
    else if (badge && badge.surprise) art = surpriseArt(badge);
    else {
      var colour = (badge && badge.colour) || WORLD_RIM.lesson;
      var tint = LESSON_TINT[colour] || ['#FFF7E8', '#FFE0B5'];
      art = medalWrap('<g transform="translate(6.72 10.3) scale(.72)">' +
          (ICONS[id] || ICONS['first-lamp']) + '</g>', colour,
          [colour, tint[0], tint[1], colour]);
    }
    var cls = 'badge-icon' + (earned ? ' is-earned' : ' is-locked') + (mystery ? ' is-mystery' : '');
    return '<span class="' + cls + '"><svg viewBox="0 0 48 48" aria-hidden="true">' +
        art + '</svg>' + (earned || mystery ? '' : LOCK) + '</span>';
  }

  function explain(id, earned) {
    var badge = badgeById(id);
    if (!badge && id === 'mystery') {
      return {name: 'Surprise', how: 'A surprise badge is hiding in Thinka Quest.'};
    }
    if (!badge) return null;
    var young = false;
    try {
      var g = localGrade();
      young = g >= 1 && g <= 3;
    } catch (err) {}
    return {
      name: earned === false && badge.surprise ? 'Surprise' : badge.name,
      how: earned === false ? (badge.surprise ? 'Keep playing Thinka Quest.' : badge.how) :
          ((young && badge.youngHow) || badge.how)
    };
  }

  function showExplain(id, earned) {
    if (typeof document === 'undefined' || !document.body) return;
    ensureToastCss();
    var info = explain(id, earned);
    if (!info) return;
    var host = document.getElementById('thinkaBadgeExplain');
    if (!host) {
      host = document.createElement('div');
      host.id = 'thinkaBadgeExplain';
      host.className = 'badge-explain';
      host.setAttribute('role', 'dialog');
      document.body.appendChild(host);
    }
    var art = id === 'mystery' ? icon('first-lamp', false, true) : icon(id, earned !== false);
    host.innerHTML = '<button type="button" class="badge-explain-card">' + art +
        '<strong>' + info.name + '</strong><span>' + info.how + '</span></button>';
    host.hidden = false;
    host.querySelector('.badge-explain-card').onclick = function() { host.hidden = true; };
    host.onclick = function(ev) { if (ev.target === host) host.hidden = true; };
  }

  function bindTaps(rootEl) {
    var scope = rootEl || (typeof document !== 'undefined' ? document : null);
    if (!scope || !scope.querySelectorAll) return;
    var list = scope.querySelectorAll('[data-badge]');
    var i;
    for (i = 0; i < list.length; i++) {
      (function(el) {
        if (el.getAttribute('data-badge-bound') === '1') return;
        el.setAttribute('data-badge-bound', '1');
        el.addEventListener('click', function(ev) {
          ev.preventDefault();
          ev.stopPropagation();
          var id = el.getAttribute('data-badge');
          var earned = !el.classList.contains('is-locked') && !el.classList.contains('is-mystery');
          showExplain(id, earned);
        });
      })(list[i]);
    }
  }

  function snapshot() {
    var saved = readKey('thinkaRewards') || {};
    var kept = (Array.isArray(saved.badges) ? saved.badges.slice() : []).filter(function(id) {
      return String(id).indexOf('game-') !== 0;
    });
    earnedIds().forEach(function(id) {
      if (kept.indexOf(id) === -1) kept.push(id);
    });
    var surprise = surpriseApi();
    if (surprise) {
      surprise.foundIds().forEach(function(id) {
        if (kept.indexOf(id) === -1) kept.push(id);
      });
    }
    var points = lessonPoints() + bonusPoints();
    if (Number(saved.points) > points) points = Number(saved.points);
    var seen = Array.isArray(saved.seen) ? saved.seen.slice() : null;
    return {points: points, badges: kept, bonusRounds: bonusRounds(), seen: seen};
  }

  function persist() {
    var local = store();
    var snap = snapshot();
    var fresh = [];
    var games = extraGames();
    var gameIds = gameRewardIds(games);
    snap.games = games;
    snap.gamePoints = games.reduce(function(sum, g) { return sum + g.points; }, 0);
    if (snap.seen == null) {
      snap.seen = snap.badges.concat(gameIds);
    } else {
      snap.badges.concat(gameIds).forEach(function(id) {
        if (snap.seen.indexOf(id) === -1) {
          fresh.push(id);
          snap.seen.push(id);
        }
      });
    }
    if (local) {
      // Write only when something changed: a write every 2.5 s would sync to
      // the class hub every 2.5 s and churn anything that watches storage.
      var before = parse(local.getItem('thinkaRewards')) || {};
      var same = before.points === snap.points &&
          JSON.stringify(before.badges || []) === JSON.stringify(snap.badges) &&
          JSON.stringify(before.seen || []) === JSON.stringify(snap.seen);
      if (!same) {
        local.setItem('thinkaRewards', JSON.stringify({
          points: snap.points,
          badges: snap.badges,
          seen: snap.seen,
          updatedAt: Math.floor(Date.now() / 1000)
        }));
      }
    }
    snap.fresh = fresh;
    if (fresh.length) {
      // The big surprise reveal already announces these badges in Thinka Quest.
      var announce = fresh.filter(function(id) {
        var b = badgeById(id);
        return !(b && b.surprise && typeof document !== 'undefined' && document.body &&
            document.body.classList && document.body.classList.contains('m3-page'));
      });
      if (announce.length) showToast(announce[0]);
    }
    updateLocalBoard();
    return snap;
  }

  function ensureToastCss() {
    if (typeof document === 'undefined' || !document.createElement ||
        document.getElementById('thinkaRewardCss')) {
      return;
    }
    var link = document.createElement('link');
    link.id = 'thinkaRewardCss';
    link.rel = 'stylesheet';
    var path = (typeof location !== 'undefined' && location.pathname) || '';
    var prefix = path.indexOf('/lessons/') !== -1 ? '../' : '';
    link.href = prefix + 'common/thinka_rewards.css?v=cycle22';
    if (document.head) {
      document.head.appendChild(link);
    }
  }

  // The toast must never cover a primary control. It is a compact pill in
  // a free slot: the HUD band first (top centre), then the status band,
  // then the corners. If every slot touches a control it shrinks to the
  // badge alone; if that still collides it waits and tries again. While
  // it shows it keeps checking, because scenes change under it.
  var AVOID = '[data-critical], [data-primary], button, a[href], input, textarea, select, ' +
      '[role="button"], .pr-go, .tk-btn, .xp-next';
  var SLOTS = ['top', 'bottom', 'top-right', 'top-left', 'bottom-left', 'bottom-right'];
  var GAP = 6;

  function overlaps(a, b) {
    return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  }

  function slotRect(slot, vw, vh, w, h) {
    var x = slot === 'top-left' || slot === 'bottom-left' ? GAP :
        (slot === 'top-right' || slot === 'bottom-right' ? vw - w - GAP : Math.round((vw - w) / 2));
    var y = slot.indexOf('bottom') === 0 ? vh - h - GAP : GAP;
    return {slot: slot, left: x, top: y, right: x + w, bottom: y + h, width: w, height: h};
  }

  /**
   * Pure: the first slot for a w×h toast in a vw×vh viewport that touches
   * none of the avoid rectangles (with a small margin), or null.
   */
  function pickToastSlot(vw, vh, w, h, rects, prefer) {
    var order = prefer ? [prefer].concat(SLOTS.filter(function(s) { return s !== prefer; })) : SLOTS;
    var i;
    for (i = 0; i < order.length; i++) {
      var r = slotRect(order[i], vw, vh, w, h);
      var pad = {left: r.left - 2, top: r.top - 2, right: r.right + 2, bottom: r.bottom + 2};
      if (r.left < 0 || r.top < 0 || r.right > vw || r.bottom > vh) {
        continue;
      }
      if (!(rects || []).some(function(b) { return overlaps(pad, b); })) {
        return r;
      }
    }
    return null;
  }

  function avoidRects(host) {
    var out = [];
    var list = document.querySelectorAll(AVOID);
    var i;
    for (i = 0; i < list.length; i++) {
      var el = list[i];
      if (host && host.contains(el)) {
        continue;
      }
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) {
        continue;
      }
      var cs = root.getComputedStyle ? root.getComputedStyle(el) : null;
      if (cs && (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0)) {
        continue;
      }
      out.push({left: r.left, top: r.top, right: r.right, bottom: r.bottom});
    }
    return out;
  }

  /** Put the toast in a free slot. Returns false (and hides it) if none. */
  function placeToast(host) {
    var vw = root.innerWidth || document.documentElement.clientWidth || 1366;
    var vh = root.innerHeight || document.documentElement.clientHeight || 768;
    var rects = avoidRects(host);
    var tries = [false, true];
    var i;
    for (i = 0; i < tries.length; i++) {
      host.classList.toggle('is-compact', tries[i]);
      host.style.visibility = 'hidden';
      host.hidden = false;
      host.style.left = '0px';
      host.style.top = '0px';
      var box = host.getBoundingClientRect();
      var toastH = Math.ceil(box.height);
      var toastRects = rects;
      if (document.body && document.body.classList.contains('m3-page')) {
        var win = document.querySelector('.tt-win');
        toastH += 12;
        toastRects = rects.concat(win && win.getClientRects().length ? [win.getBoundingClientRect()] : []);
      }
      var slot = pickToastSlot(vw, vh, Math.ceil(box.width), toastH, toastRects, host.getAttribute('data-slot'));
      if (slot) {
        host.style.left = slot.left + 'px';
        host.style.top = slot.top + 'px';
        host.setAttribute('data-slot', slot.slot);
        host.style.visibility = '';
        return true;
      }
    }
    host.style.visibility = '';
    host.hidden = true;
    return false;
  }

  function showToast(id, tries) {
    if (typeof document === 'undefined' || !document.body) {
      return;
    }
    var badge = badgeById(id);
    if (!badge) {
      return;
    }
    ensureToastCss();
    var host = document.getElementById('thinkaBadgeToast');
    if (!host) {
      host = document.createElement('div');
      host.id = 'thinkaBadgeToast';
      host.className = 'badge-toast';
      host.setAttribute('role', 'status');
      host.setAttribute('aria-live', 'polite');
      document.body.appendChild(host);
    }
    var kind = badge.surprise ? 'Surprise!' : (badge.game ? (badge.tier === 3 ? 'New trophy' : 'New star') : 'New badge');
    var art = badge.game ? gamePatch({id: badge.game, stars: badge.tier, trophy: badge.tier === 3}, true) : icon(id, true);
    host.innerHTML = '<div class="badge-toast-card">' + art +
        '<div class="badge-toast-text"><strong>' + kind + '</strong><span>' + badge.name + '</span></div></div>';
    host.setAttribute('aria-label', kind + ': ' + badge.name);
    host.removeAttribute('data-slot');
    clearTimeout(showToast.timer);
    clearInterval(showToast.watch);
    if (!placeToast(host)) {
      // Every slot touches a control right now. Try again shortly.
      if ((tries || 0) < 8) {
        showToast.timer = setTimeout(function() {
          showToast(id, (tries || 0) + 1);
        }, 700);
      }
      return;
    }
    host.classList.add('is-on');
    var shownAt = Date.now();
    showToast.watch = setInterval(function() {
      if (host.hidden) {
        return;
      }
      if (!placeToast(host) || Date.now() - shownAt > 4200) {
        host.classList.remove('is-on');
        host.hidden = true;
        clearInterval(showToast.watch);
      }
    }, 200);
    showToast.timer = setTimeout(function() {
      host.classList.remove('is-on');
      host.hidden = true;
      clearInterval(showToast.watch);
    }, 4200);
  }

  var shelfOpen = false;

  /**
   * Old badge shelf painter. The hub now shows My Progress (index/hub.js),
   * which repaints only when its data changes. Kept for pages that still
   * carry a #badgeShelf host; it also repaints only on a new signature.
   */
  var shelfSig = '';

  function paintShelf() {
    var host = document.getElementById('badgeShelf');
    if (!host) return;
    var session = root.ThinkaClass && ThinkaClass.session;
    if (!session) {
      host.hidden = true;
      return;
    }
    ensureToastCss();
    var snap = persist();
    var sig = JSON.stringify([snap.points, snap.badges, shelfOpen, (snap.games || []).map(function(g) { return g.stars; })]);
    if (sig === shelfSig && !host.hidden) {
      return;
    }
    shelfSig = sig;
    host.hidden = false;
    host.classList.toggle('is-open', shelfOpen);
    var earned = {};
    var earnedCount = 0;
    snap.badges.forEach(function(id) { earned[id] = true; });
    var html = '<div class="shelf-head"><h2>Badge shelf</h2><p>' +
        snap.points + ' points</p></div><div class="shelf-row">';
    BADGES.forEach(function(badge) {
      if (!earned[badge.id]) return;
      earnedCount++;
      html += '<span class="shelf-mini" title="' + badge.name + '">' + icon(badge.id, true) + '</span>';
    });
    if (!earnedCount) {
      html += '<span>No badges yet</span>';
    }
    var left = BADGES.length - earnedCount;
    html += '<button type="button" class="tk-btn shelf-find" id="shelfFind">+' +
        left + ' to find</button></div><div class="shelf-grid">';
    BADGES.forEach(function(badge) {
      var on = !!earned[badge.id];
      html += '<article class="shelf-badge' + (on ? ' is-earned' : ' is-locked') + '">' +
          icon(badge.id, on) +
          '<strong>' + badge.name + '</strong>' +
          '<span>' + (on ? 'Earned' : badge.how) + '</span></article>';
    });
    html += '</div>';
    var played = (snap.games || []).filter(function(g) { return g.stars > 0; });
    if (played.length) {
      html += '<div class="shelf-games" aria-label="Extra game stars">';
      played.forEach(function(game) {
        html += '<span class="shelf-game" title="' + game.name + ': ' + game.stars + ' of 3 stars' +
            (game.trophy ? ', trophy' : '') + '">' + gamePatch(game, true) + '<span>' + game.name + '</span></span>';
      });
      html += '</div>';
    }
    host.innerHTML = html;
    var find = document.getElementById('shelfFind');
    if (find) {
      find.onclick = function() {
        shelfOpen = !shelfOpen;
        paintShelf();
      };
    }
  }

  function watch() {
    persist();
    paintShelf();
  }

  root.ThinkaRewards = {
    BADGES: BADGES,
    EXTRA_GAMES: EXTRA_GAMES,
    extraGames: extraGames,
    gameTier: gameTier,
    gamePatch: gamePatch,
    gameRewardIds: gameRewardIds,
    boardScore: boardScore,
    boardNameOk: boardNameOk,
    buildBoards: buildBoards,
    updateLocalBoard: updateLocalBoard,
    localRows: localRows,
    snapshot: snapshot,
    persist: persist,
    paintShelf: paintShelf,
    badgeById: badgeById,
    icon: icon,
    explain: explain,
    showExplain: showExplain,
    bindTaps: bindTaps,
    surpriseBadges: surpriseList,
    showToast: showToast,
    pickToastSlot: pickToastSlot,
    AVOID: AVOID,
    watch: watch
  };

  function boot() {
    if (typeof document === 'undefined') {
      return;
    }
    ensureToastCss();
    watch();
    bindTaps(document);
    if (typeof setInterval === 'function') {
      setInterval(watch, 2500);
    }
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', boot);
    } else {
      boot();
    }
  }
})(typeof window !== 'undefined' ? window : global);
