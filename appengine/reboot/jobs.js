/**
 * 52 Fix-it Depot jobs in 10 chapters. Hub progress stays reboot1..reboot10.
 */
(function(root) {
  var CHAPTERS = [
    {n: 1, title: 'Morning check', machine: 'PATCH'},
    {n: 2, title: 'Something goes wrong', machine: 'PATCH'},
    {n: 3, title: 'Overheat', machine: 'PATCH'},
    {n: 4, title: 'The core', machine: 'PATCH'},
    {n: 5, title: "NANA's drive", machine: 'NANA'},
    {n: 6, title: 'Make a backup', machine: 'NANA'},
    {n: 7, title: 'The old manual', machine: 'NANA'},
    {n: 8, title: 'The keypad', machine: 'NANA'},
    {n: 9, title: 'Fix the message', machine: 'NANA'},
    {n: 10, title: 'Both machines', machine: 'NANA'}
  ];

  function job(id, title, idea, type, bands, extra) {
    var row = {
      id: id,
      chapter: Number(String(id).split('.')[0]),
      title: title,
      idea: idea,
      type: type,
      bands: bands,
      optional: false,
      rushSeconds: 90,
      hints: [
        'Look at the glowing part, then try the step once.',
        'Watch the ghost hand. It shows the next move.',
        'Thinka Bot does the next step with you. Then you try it.'
      ]
    };
    var key;
    extra = extra || {};
    for (key in extra) {
      if (Object.prototype.hasOwnProperty.call(extra, key)) {
        row[key] = extra[key];
      }
    }
    return row;
  }

  var JOBS = [
    job('1.1', 'Power up', 'Click', 'power', 'GSF'),
    job('1.2', 'Tighten the bolts', 'Aim and click', 'bolts', 'GS', {count: 6}),
    job('1.3', 'Loose bolts', 'Speed', 'bolts', 'SF', {count: 8, wobble: true, optional: true}),
    job('1.4', 'One cable', 'Press, hold, drag', 'cable', 'GS'),
    job('1.5', 'Keep or bin', 'Two targets', 'sort', 'GSF', {count: 6}),
    job('1.6', 'First command', 'Typing and Enter', 'type', 'GSF', {pool: 'command'}),
    job('2.1', 'Loose sparks', 'Moving targets', 'sparks', 'GSF', {count: 6}),
    job('2.2', 'Close the notes', 'Close a window', 'popups', 'GS', {count: 5, stubborn: false}),
    job('2.3', 'Stubborn notes', 'Esc', 'popups', 'GSF', {count: 4, stubborn: true}),
    job('2.4', 'Note storm', 'Mouse or Esc', 'popups', 'SF', {count: 8, mixed: true, optional: true}),
    job('2.5', 'Tab down', 'Tab', 'tab', 'GSF', {target: 3, back: false}),
    job('2.6', 'Shift+Tab up', 'Shift and Tab', 'tab', 'GSF', {target: 1, back: true}),
    job('2.7', 'Fix the label', 'Copy-typing', 'type', 'GS', {pool: 'label', lines: 2}),
    job('3.1', 'Arrow walk', 'Arrow keys', 'grid', 'GSF', {fix: false}),
    job('3.2', 'Space to fix', 'Space', 'grid', 'GSF', {fix: true, tiles: 3}),
    job('3.3', 'Sweep the board', 'Plan a route', 'grid', 'SF', {fix: true, tiles: 6, wide: true, optional: true}),
    job('3.4', 'Numbered blocks', 'Order matters', 'order', 'GSF', {count: 4}),
    job('3.5', 'Stop the spinners', 'Esc', 'fans', 'GS', {count: 3}),
    job('3.6', 'Restart combo', 'Two-key combo', 'combo', 'GSF', {keys: ['Ctrl', 'Enter']}),
    job('3.7', 'Emergency words', 'Optional rush', 'type', 'SF', {pool: 'label', lines: 3, optional: true}),
    job('4.1', 'Type and pop', 'Mouse and keys', 'gauntlet', 'GSF', {count: 3}),
    job('4.2', 'Big test', 'Multitasking', 'gauntlet', 'SF', {count: 6, optional: true}),
    job('4.3', 'Your choice', 'Three-key combo', 'choice', 'GSF'),
    job('5.1', 'Open a folder', 'Double-click', 'folders', 'GSF', {mode: 'open'}),
    job('5.2', 'Back out', 'Breadcrumb', 'folders', 'GSF', {mode: 'back'}),
    job('5.3', 'Find the files', 'Navigate', 'folders', 'GSF', {mode: 'find'}),
    job('5.4', 'Take a run', 'Shift and click', 'select', 'SF', {mode: 'shift'}),
    job('5.5', 'Add one more', 'Ctrl and click', 'select', 'SF', {mode: 'ctrl'}),
    job('5.6', 'Move them all', 'Group drag', 'select', 'SF', {mode: 'drag', optional: true}),
    job('5.7', 'Rename', 'Rename', 'rename', 'GSF'),
    job('6.1', 'Select all', 'Ctrl and A', 'clip', 'GSF', {need: 'a'}),
    job('6.2', 'Copy and paste', 'Clipboard', 'clip', 'GSF', {need: 'cv'}),
    job('6.3', 'Undo', 'Ctrl and Z', 'clip', 'GSF', {need: 'z'}),
    job('6.4', 'Save', 'Ctrl and S', 'clip', 'SF', {need: 's'}),
    job('6.5', 'Just the tapes', 'Putting it together', 'clip', 'SF', {need: 'chosen', optional: true}),
    job('7.1', 'Wheel down', 'Scrolling', 'scroll', 'GSF', {mode: 'wheel'}),
    job('7.2', 'Grab the bar', 'Scrollbar', 'scroll', 'SF', {mode: 'bar'}),
    job('7.3', 'Jump keys', 'Page keys', 'scroll', 'SF', {mode: 'page', optional: true}),
    job('7.4', 'Find it', 'Find', 'find', 'GSF'),
    job('7.5', 'Look it up', 'Read for an answer', 'find', 'SF', {ask: true}),
    job('8.1', 'Number row', 'Number keys', 'type', 'GSF', {pool: 'number', lines: 3}),
    job('8.2', 'Dates and times', 'Slash and colon', 'type', 'SF', {pool: 'date', optional: true}),
    job('8.3', 'Shift symbols', 'Shift for symbols', 'type', 'GSF', {pool: 'symbol'}),
    job('8.4', 'The password', 'Putting it together', 'type', 'SF', {pool: 'password', lines: 2}),
    job('9.1', 'Move the cursor', 'Arrows in text', 'edit', 'GSF', {mode: 'arrow'}),
    job('9.2', 'Home and End', 'Home and End', 'edit', 'SF', {mode: 'home'}),
    job('9.3', 'Rub out', 'Backspace and Delete', 'edit', 'GSF', {mode: 'rub'}),
    job('9.4', 'Tidy fixes', 'Efficient editing', 'edit', 'SF', {mode: 'tidy', optional: true}),
    job('9.5', 'Word jumps', 'Ctrl and arrows', 'edit', 'F', {mode: 'word', optional: true}),
    job('10.1', 'Copy a code', 'Copy between places', 'copycode', 'GSF', {count: 1}),
    job('10.2', 'Three codes', 'Everything at once', 'copycode', 'SF', {count: 3}),
    job('10.3', 'Goodnight', 'Finale', 'combo', 'GSF', {keys: ['Ctrl', 'Shift', 'Enter']})
  ];

  var POOLS = {
    files: ['braai_list.txt', 'netball.doc', 'soweto_trip.jpg', 'karoo_map.png', 'tuckshop.txt', 'choir.mp3'],
    folders: ['notes', 'photos', 'tapes', 'maps', 'songs'],
    commands: ['run check', 'show report', 'open log', 'fix lamp'],
    labels: ['PATCH is awake', 'NANA is ready', 'the lamp is on'],
    codes: ['D-4417', 'F-2209', 'K-1180', 'M-7741', 'P-3302'],
    questions: [
      {q: 'How many pumps does the manual name?', a: '12', word: 'pump'},
      {q: 'What is the night code?', a: 'NANA-7741', word: 'code'},
      {q: 'Which room holds the tapes?', a: '12', word: 'room'}
    ]
  };

  function rng(seed) {
    if (root.ThinkaBonus && ThinkaBonus.rng) {
      return ThinkaBonus.rng(seed);
    }
    var state = (Number(seed) || 1) >>> 0;
    return function() {
      state = state + 0x6D2B79F5 | 0;
      var t = Math.imul(state ^ state >>> 15, 1 | state);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function pick(rand, list) {
    return list[Math.floor(rand() * list.length) % list.length];
  }

  function bandLetter(track) {
    if (track === 'gentle') {
      return 'G';
    }
    if (track === 'fast') {
      return 'F';
    }
    return 'S';
  }

  function visible(job, track) {
    var letter = bandLetter(track);
    if (job.bands.indexOf(letter) === -1) {
      return false;
    }
    if (track === 'gentle' && job.optional) {
      return false;
    }
    return true;
  }

  function content(job, seed) {
    var rand = rng(seed);
    var lines = [];
    var i;
    var pool = job.pool;
    if (pool === 'command') {
      lines = [pick(rand, POOLS.commands)];
    } else if (pool === 'label') {
      for (i = 0; i < (job.lines || 1); i++) {
        lines.push(pick(rand, POOLS.labels));
      }
    } else if (pool === 'number') {
      lines = [String(1000 + Math.floor(rand() * 8000)), String(10 + Math.floor(rand() * 80)), String(200 + Math.floor(rand() * 700))];
    } else if (pool === 'date') {
      lines = ['14/03/1984', '08:45'];
    } else if (pool === 'symbol') {
      lines = ['@', '#', 'tea#1984'];
    } else if (pool === 'password') {
      lines = ['Nana@Helios!', 'room_12'];
    }
    return {
      seed: seed,
      lines: lines,
      file: pick(rand, POOLS.files),
      folder: pick(rand, POOLS.folders),
      code: pick(rand, POOLS.codes),
      question: pick(rand, POOLS.questions),
      spots: [0, 1, 2, 3, 4, 5, 6, 7].map(function() {
        return {x: 12 + rand() * 70, y: 16 + rand() * 58};
      })
    };
  }

  root.RebootJobs = {
    chapters: CHAPTERS,
    jobs: JOBS,
    pools: POOLS,
    visible: visible,
    content: content,
    rng: rng,
    byId: function(id) {
      var i;
      for (i = 0; i < JOBS.length; i++) {
        if (JOBS[i].id === id) {
          return JOBS[i];
        }
      }
      return null;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
