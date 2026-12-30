/**
 * Parent report copy. Plain words, short sentences, no acronyms.
 * The generator fills in the child's first name.
 */
(function(root) {
  var AREAS = [
    {id: 'computer', title: 'Computer basics', weeks: [1]},
    {id: 'typing', title: 'Typing', weeks: [3, 4]},
    {id: 'coder', title: 'Thinking like a coder', weeks: [5, 6, 7]},
    {id: 'fixing', title: 'Fixing problems', weeks: [8]}
  ];

  var SENTENCES = {
    computer: {
      3: '{name} uses the computer with care and can find the parts of the laptop.',
      2: '{name} is learning the parts of the computer and how to look after it.',
      1: '{name} is starting to use the computer and is getting more confident.'
    },
    typing: {
      3: '{name} types with care and is building a steady keyboard rhythm.',
      2: '{name} is finding keys more easily and keeps trying when a letter is missed.',
      1: '{name} is beginning to use the keyboard and is practising each week.'
    },
    coder: {
      3: '{name} can plan a clear set of steps and give the computer instructions.',
      2: '{name} is learning to put instructions in order and to use loops.',
      1: '{name} is starting to give the computer instructions, one step at a time.'
    },
    fixing: {
      3: '{name} notices when something goes wrong and tries a careful fix.',
      2: '{name} is learning to look for mistakes and to try again.',
      1: '{name} is starting to spot mistakes and ask for a hint when needed.'
    }
  };

  var NOT_YET = 'We have not seen this yet this term.';

  function fill(template, name) {
    return String(template || '').replace(/\{name\}/g, name || 'Your child');
  }

  function sentence(areaId, stars, name) {
    if (!stars) {
      return NOT_YET;
    }
    var bank = SENTENCES[areaId] || {};
    return fill(bank[stars] || bank[1], name);
  }

  function projectSentence(name, cart) {
    var machine = cart && cart.machine;
    if (cart && Number(cart.launchedAt) > 0 && cart.title) {
      return fill('{name} built and launched a game called ' + cleanTitle(cart.title) + ', version 1.0, for the class Arcade.', name);
    }
    if (!machine) {
      return fill('{name} has not built a game machine yet.', name);
    }
    return fill('{name} built a game machine within a budget.', name);
  }

  // Computer Applications Technology strands (thinkaCat_t1), in plain words.
  var CAT_STRANDS = [
    ['systems', 'hardware and storage'], ['files', 'file management'], ['docs', 'word processing'], ['sheets', 'spreadsheets'],
    ['networks', 'networks'], ['database', 'databases'], ['info', 'information management'], ['safety', 'staying safe online']
  ];

  function catSentence(name, cat) {
    var reached = CAT_STRANDS.filter(function(row) { return cat && Number(cat[row[0]]) > 0; }).map(function(row) { return row[1]; });
    if (!reached.length) {
      return fill('{name} has not started the computer applications strand yet.', name);
    }
    if (reached.length === 1 && reached[0] === 'hardware and storage') {
      return fill('{name} explored computer applications foundations: hardware, software and storage.', name);
    }
    return fill('{name} explored Computer Applications Technology foundations: ' + listWords(reached) + '.', name);
  }

  function listWords(items) {
    if (items.length <= 1) {
      return items.join('');
    }
    return items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
  }

  /** A child's own game title, shown as typed (letters, numbers and simple punctuation). */
  function cleanTitle(title) {
    return String(title || 'My game').replace(/[^A-Za-z0-9 '!?.,-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 32) || 'My game';
  }

  // -------------------------------------------------------------------
  // The showcase page (page 2): gr4-9-term1-plan.md §10.3,
  // term1-2027-plan.md §(f2.2). Every line only appears when the evidence
  // exists, so a child who missed weeks gets a shorter page, never an
  // empty box. At most 120 words of notes on the page.

  var THEME_WORDS = {
    'karoo-dusk': 'set in a dusk-coloured Karoo', 'fynbos-neon': 'set in a bright fynbos garden at night',
    'tidepool-coral': 'set on a coral-coloured tidepool coast', 'rooftop-rain': 'set on the rooftops in the rain',
    'space-veld': 'set in a starry veld in space', custom: 'in colours'
  };
  var THEME_NAMES = {
    'karoo-dusk': 'Karoo Dusk', 'fynbos-neon': 'Fynbos Neon', 'tidepool-coral': 'Tidepool Coral', 'rooftop-rain': 'Rooftop Rain',
    'space-veld': 'Space Veld', custom: 'Own colours'
  };
  var WIN_WORDS = {'collect-all': 'collect every item', survive: 'last until the timer runs out', 'reach-goal': 'reach the goal'};
  var ENEMY_WORDS = {patrol: 'the rival walks its patrol', chase: 'the rival chases the player', bounce: 'the rival bounces around'};
  var TWIST_WORDS = {'speed-ramp': 'everything speeds up as time goes on', 'wave-pattern': 'the rivals arrive in waves that grow',
    'collectible-combo': 'three pickups in a row double the score'};
  var WORLD_WORDS = {karoo: 'the Karoo', fynbos: 'a fynbos garden', coast: 'the coast'};
  var SHAPE_WORDS = {star: 'stars', flower: 'flowers', polygon: 'shapes', spiral: 'spirals', waves: 'waves'};

  var LEARNED = {
    early: ['How to give a computer steps in the right order.', 'How a repeat saves a lot of work.', 'How to spot a mistake and fix it.'],
    arcade: ['How to give a computer exact steps, in the right order.', 'How a repeat makes a short program do a lot.',
      'How to find a mistake, fix it and test again.'],
    studio: ['How to plan a program, write it and test it.', 'How a loop keeps many things moving at once.',
      'How to read an error message, find the bug and fix it.'],
    cat: 'Computer Applications Technology foundations: spreadsheets, databases, networks and staying safe online.'
  };

  var HOME = {
    early: 'Ask {name} to tell you the story of the picture, and what each part shows.',
    arcade: 'Ask {name} to show you how the game works, then try to beat the score together.',
    studio: 'Ask {name} to explain one line of the code and what it makes the game do.'
  };

  function words(text) {
    return String(text || '').split(/\s+/).filter(Boolean).length;
  }

  function own(sprite) {
    return !!(sprite && sprite.from && String(sprite.from).indexOf('own') === 0);
  }

  /** Drop the last "built" lines until the notes fit the page's word cap. */
  function trim(page, cap) {
    page.built = page.built.slice();
    while (page.built.length > 2 && words(page.built.concat(page.learned, [page.played, page.home]).join(' ')) > cap) {
      page.built.pop();
    }
    return page;
  }

  /** Lines for a Grades 4–9 game. info: {plays, minis}. */
  function gameShowcase(name, grade, cart, info) {
    var c = cart || {};
    var g = Number(grade) || Number(c.grade) || 5;
    var band = g >= 7 ? 'studio' : 'arcade';
    var title = cleanTitle(c.title);
    var rules = c.rules || {};
    var sprites = c.sprites || {};
    var built = [];
    var themeWords = THEME_WORDS[c.theme] || THEME_WORDS['karoo-dusk'];
    if (c.theme === 'custom') {
      built.push(fill('{name} built a game called ' + title + ', in colours {name} chose from the swatch card.', name));
    } else {
      built.push(fill('{name} built a game called ' + title + ', ' + themeWords + '.', name));
    }
    if (g >= 7 && c.hasCode !== false && (c.hasCode || (c.code && c.code.src))) {
      built.push(fill('{name} wrote the code for ' + title + ', a game that redraws the screen thirty times every second.', name));
    }
    if (own(sprites.hero) && own(sprites.enemy)) {
      built.push(fill('{name} drew the hero and the rival, one square at a time.', name));
    } else if (own(sprites.hero)) {
      built.push(fill('{name} drew the hero, one square at a time.', name));
    }
    if (c.level && (c.level.own || c.level.tiles || /^own/.test(String(c.level.from || '')))) {
      built.push(fill('{name} designed the first level and checked that it could be finished.', name));
    }
    if (rules.win && WIN_WORDS[rules.win]) {
      built.push(fill('{name} chose the rules: ' + WIN_WORDS[rules.win] + (ENEMY_WORDS[rules.enemy] ? ' while ' + ENEMY_WORDS[rules.enemy] : '') + '.', name));
    }
    if (rules.twist && TWIST_WORDS[rules.twist.kind]) {
      built.push(fill('{name} added a twist: ' + TWIST_WORDS[rules.twist.kind] + '.', name));
    }
    if ((c.bugs || []).some(function(b) { return b && b.fixed; })) {
      built.push(fill('{name} found and fixed bugs, then wrote each one in a bug log.', name));
    }
    var learned = LEARNED[band].slice();
    if (g >= 8) {
      learned[1] = LEARNED.cat;
    }
    var plays = Number(info && info.plays) || 0;
    var minis = Number(info && info.minis) || 0;
    var played = Number(c.launchedAt) > 0 ?
        (plays ? fill('{name}\'s game was played ' + (plays === 1 ? 'once' : plays + ' times') + ' by classmates at the class Arcade Launch' +
          (minis ? ', including younger children in Grades 1 to 3' : '') + '.', name) :
          fill('{name} launched version 1.0 of the game at the class Arcade Launch.', name)) :
        fill('{name} is still finishing the game for the class Arcade.', name);
    return trim({
      heading: fill('{name}\'s term project', name),
      title: title,
      theme: c.theme === 'custom' ? 'Own colours' : (THEME_NAMES[c.theme] || 'Karoo Dusk'),
      built: built,
      learned: learned,
      played: played,
      home: fill(HOME[band], name)
    }, 120);
  }

  /** Lines for a Grades 1–3 showcase piece. facts: ThinkaShowcaseArt.facts(piece). */
  function pieceShowcase(name, grade, piece, facts) {
    var f = facts || {};
    var built = [];
    var place = WORLD_WORDS[f.world] || 'the Karoo';
    if (f.kind === 'turtle') {
      var shapes = (f.shapes || []).filter(function(s, i, a) { return a.indexOf(s) === i; }).map(function(s) { return SHAPE_WORDS[s] || 'shapes'; });
      built.push(fill('{name} drew a picture with a computer turtle, using a repeat to draw ' + (shapes.length ? listWords(shapes) : 'each shape') + '.', name));
      built.push(fill('{name} chose the colours and placed every drawing in the sky.', name));
    } else if (f.kind === 'story') {
      built.push(fill('{name} made a three-picture story with a beginning, a middle and an end.', name));
      built.push(fill('{name} stamped each picture and typed ' + (Number(grade) >= 3 ? 'a sentence' : 'a word') + ' to go with it.', name));
    } else {
      built.push(fill('{name} made a picture of ' + place + ', choosing where every stamp goes.', name));
      if (f.stamps) {
        built.push(fill('{name} chose the colours and placed ' + f.stamps + ' stamps' + (f.bot ? ', including Thinka Bot' : '') + '.', name));
      }
      if (f.arrows) {
        built.push(fill('{name} stamped a route of arrows for Thinka Bot to follow.', name));
      }
    }
    return trim({
      heading: fill('{name}\'s term project', name),
      title: cleanTitle(piece && piece.title).replace(/^My game$/, 'My picture'),
      theme: (f.worldLabel || 'Karoo Trails'),
      built: built,
      learned: LEARNED.early.slice(),
      played: fill('{name} showed the picture to classmates at the class launch in Week 8.', name),
      home: fill(HOME.early, name)
    }, 120);
  }

  /** No picture yet: the Signal Tower is always something that is theirs. */
  function towerShowcase(name, lamps) {
    var n = Math.max(0, Math.min(8, Number(lamps) || 0));
    return {
      heading: fill('{name}\'s term project', name),
      title: 'Signal Tower',
      theme: 'Term 1 checkpoint',
      built: [n ? fill('{name} lit ' + n + ' of the 8 lamps on the Signal Tower, one for each week of the term.', name) :
        fill('{name} is getting ready to light the Signal Tower.', name)],
      learned: LEARNED.early.slice(),
      played: '',
      home: fill('Ask {name} which lamp was the hardest to light, and why.', name)
    };
  }

  function showcaseWords(page) {
    return words([].concat(page.built, page.learned, [page.played, page.home]).join(' '));
  }

  function bonusSentence(name, count) {
    var n = Number(count) || 0;
    if (n <= 0) {
      return fill('{name} has not tried extra challenges yet.', name);
    }
    if (n === 1) {
      return fill('{name} has done 1 extra challenge.', name);
    }
    return fill('{name} has done ' + n + ' extra challenges.', name);
  }

  // -------------------------------------------------------------------
  // Extra-curricular games outside the weekly lesson (Thinka Quest, Bird, Keys …).
  // games: [{id, name, done, total, stars, trophy}] from the class hub.

  var GAME_UNITS = {race: ['race', 'races'], bonus: ['challenge', 'challenges']};

  function countWords(n, unit) {
    var pair = unit || ['level', 'levels'];
    return n + ' ' + (n === 1 ? pair[0] : pair[1]);
  }

  /** One short line per game, e.g. "Bird: 2 of 3 stars, 6 of 10 levels finished." */
  function gameLine(game) {
    var g = game || {};
    var unit = GAME_UNITS[g.id];
    var done = Number(g.done) || 0;
    var total = Number(g.total) || 0;
    var stars = Number(g.stars) || 0;
    var head = (g.name || 'Game') + ': ' + (g.trophy ? 'all 3 stars and a trophy' :
        stars + ' of 3 stars');
    var pair = unit || ['level', 'levels'];
    return head + ', ' + (total && done >= total ? 'every ' + pair[0] + ' finished' :
        done + ' of ' + total + ' ' + (total === 1 ? pair[0] : pair[1]) + ' finished') + '.';
  }

  function extraGamesSentence(name, games) {
    var played = (games || []).filter(function(g) { return Number(g && g.stars) > 0; });
    if (!played.length) {
      return fill('{name} has not played the extra games yet. They open once the weekly lesson is done.', name);
    }
    var stars = played.reduce(function(sum, g) { return sum + (Number(g.stars) || 0); }, 0);
    var trophies = played.filter(function(g) { return g.trophy; }).length;
    return fill('{name} earned ' + countWords(stars, ['star', 'stars']) +
        (trophies ? ' and ' + countWords(trophies, ['trophy', 'trophies']) : '') +
        ' in ' + (played.length === 1 ? 'one extra game' : played.length + ' extra games') +
        ' after finishing the weekly lessons.', name);
  }

  root.ThinkaReportCopy = {
    gameLine: gameLine,
    extraGamesSentence: extraGamesSentence,
    AREAS: AREAS,
    SENTENCES: SENTENCES,
    NOT_YET: NOT_YET,
    sentence: sentence,
    bonusSentence: bonusSentence,
    projectSentence: projectSentence,
    catSentence: catSentence,
    gameShowcase: gameShowcase,
    pieceShowcase: pieceShowcase,
    towerShowcase: towerShowcase,
    showcaseWords: showcaseWords,
    cleanTitle: cleanTitle,
    THEME_NAMES: THEME_NAMES,
    CAT_STRANDS: CAT_STRANDS,
    LEARNED: LEARNED,
    header: 'Term 1, 2027 · Extra-curricular coding and robotics'
  };
})(typeof window !== 'undefined' ? window : global);
