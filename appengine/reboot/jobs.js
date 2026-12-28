/**
 * 52 Fix-it Depot jobs in 10 chapters. Hub progress stays reboot1..reboot10.
 */
(function(root) {
  var CHAPTERS = [
    {n: 1, title: 'Morning check', machine: 'PATCH', blurb: 'PATCH arrives at the depot.'},
    {n: 2, title: 'Something goes wrong', machine: 'PATCH', blurb: 'Sparks, notes and a stuck label.'},
    {n: 3, title: 'Overheat', machine: 'PATCH', blurb: 'Walk the board and stop the fans.'},
    {n: 4, title: 'The core', machine: 'PATCH', blurb: 'A kind choice for PATCH.'},
    {n: 5, title: "NANA's drive", machine: 'NANA', blurb: 'Folders, files and a new name.'},
    {n: 6, title: 'Make a backup', machine: 'NANA', blurb: 'Copy, undo and save.'},
    {n: 7, title: 'The old manual', machine: 'NANA', blurb: 'Scroll, find and look it up.'},
    {n: 8, title: 'The keypad', machine: 'NANA', blurb: 'Numbers, dates and symbols.'},
    {n: 9, title: 'Fix the message', machine: 'NANA', blurb: 'Move the cursor and rub out.'},
    {n: 10, title: 'Both machines', machine: 'NANA', blurb: 'Copy the codes and say goodnight.'}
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
      copy: title + '. ' + idea + '.',
      hints: [
        'Look at the glowing part, then try the step once.',
        'Watch the ghost hand. It shows the next move.',
        'Thinka Bot shows the next step. Now you try it.'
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
    job('1.1', 'Power up', 'Click', 'power', 'GSF', {
      copy: 'Click the big power button on PATCH.',
      hints: ['The round power button is waiting.', 'Watch the ghost tap Power.', 'Thinka Bot points at Power. Now you press it!']
    }),
    job('1.2', 'Tighten the bolts', 'Aim and click', 'bolts', 'GS', {
      count: 6, copy: 'Click each bolt. It spins tight.',
      hints: ['Click a bolt that is still loose.', 'The ghost taps the next bolt.', 'One bolt turns tight with you.']
    }),
    job('1.3', 'Loose bolts', 'Speed', 'bolts', 'SF', {
      count: 8, wobble: true, optional: true, copy: 'The bolts wobble. Misses cost nothing.',
      hints: ['Aim for the middle of a wobbling bolt.', 'Watch one bolt, then click.', 'A bolt tightens with you.']
    }),
    job('1.4', 'One cable', 'Press, hold, drag', 'cable', 'GS', {
      copy: 'Hold the plug and drop it on the socket.',
      hints: ['Hold the button down while you move.', 'The ghost drags the plug to the socket.', 'The plug snaps in with you.']
    }),
    job('1.5', 'Keep or bin', 'Two targets', 'sort', 'GSF', {
      count: 6, copy: 'Good parts go on the shelf. Bugs go in the bin.',
      hints: ['Pick a part, then tap Shelf or Bin.', 'The ghost sorts the first part.', 'The first part goes to the right place.']
    }),
    job('1.6', 'First command', 'Typing and Enter', 'type', 'GSF', {
      pool: 'command', copy: 'Type the command, then press Enter.',
      hints: ['Copy the letters, then press Enter.', 'The ghost types the command.', 'The command is typed with you.']
    }),
    job('2.1', 'Loose sparks', 'Moving targets', 'sparks', 'GSF', {
      count: 6, copy: 'Catch the slow sparks. They come back if they drift.',
      hints: ['Click a spark before it floats away.', 'The ghost taps a spark.', 'One spark is caught with you.']
    }),
    job('2.2', 'Close the notes', 'Close a window', 'popups', 'GS', {
      count: 5, stubborn: false, copy: 'Click the X on each note.',
      hints: ['The X sits in the corner of the note.', 'The ghost clicks an X.', 'One note closes with you.']
    }),
    job('2.3', 'Stubborn notes', 'Esc', 'popups', 'GSF', {
      count: 4, stubborn: true, copy: 'These notes ignore the mouse. Press Esc.',
      hints: ['This one only listens to Esc.', 'The ghost presses Esc.', 'Esc closes one note with you.']
    }),
    job('2.4', 'Note storm', 'Mouse or Esc', 'popups', 'SF', {
      count: 8, mixed: true, optional: true, copy: 'Plain notes close with X. Purple notes need Esc.',
      hints: ['Look at the colour, then choose X or Esc.', 'The ghost closes the next note.', 'The next note closes with you.']
    }),
    job('2.5', 'Tab down', 'Tab', 'tab', 'GSF', {
      target: 3, back: false, copy: 'The mouse is off. Tab to option 3, then Enter.',
      hints: ['Press Tab to jump to the next box.', 'The ghost presses Tab.', 'Tab moves with you.']
    }),
    job('2.6', 'Shift+Tab up', 'Shift and Tab', 'tab', 'GSF', {
      target: 1, back: true, copy: 'Hold Shift and Tab to go back up.',
      hints: ['Hold Shift, then tap Tab.', 'The ghost holds Shift and Tab.', 'The choice moves up with you.']
    }),
    job('2.7', 'Fix the label', 'Copy-typing', 'type', 'GS', {
      pool: 'label', lines: 2, copy: 'Retype the smudged labels.',
      hints: ['Copy each letter, then Enter.', 'The ghost types the label.', 'The label is typed with you.']
    }),
    job('3.1', 'Arrow walk', 'Arrow keys', 'grid', 'GSF', {
      fix: false, copy: 'Steer the spanner to the cracked tile.',
      hints: ['Use the arrow keys to walk.', 'The ghost presses an arrow.', 'The spanner steps with you.']
    }),
    job('3.2', 'Space to fix', 'Space', 'grid', 'GSF', {
      fix: true, tiles: 3, copy: 'Walk to a crack, then press Space.',
      hints: ['Stand on a crack and press Space.', 'The ghost walks and presses Space.', 'One tile is fixed with you.']
    }),
    job('3.3', 'Sweep the board', 'Plan a route', 'grid', 'SF', {
      fix: true, tiles: 6, wide: true, optional: true, copy: 'Fix six cracked tiles on the wide board.',
      hints: ['Plan a short path, then fix each crack.', 'The ghost walks to the next crack.', 'One crack is fixed with you.']
    }),
    job('3.4', 'Numbered blocks', 'Order matters', 'order', 'GSF', {
      count: 4, copy: 'Place the blocks in order, 1 then 2 then 3 then 4.',
      hints: ['Start with block 1.', 'The ghost places the next number.', 'The next block drops in with you.']
    }),
    job('3.5', 'Stop the spinners', 'Esc', 'fans', 'GS', {
      count: 3, copy: 'Press Esc to stop each runaway fan.',
      hints: ['Esc stops the spinning fan.', 'The ghost presses Esc.', 'One fan winds down with you.']
    }),
    job('3.6', 'Restart combo', 'Two-key combo', 'combo', 'GSF', {
      keys: ['Ctrl', 'Enter'], copy: 'Hold Ctrl, then tap Enter. Watch the key strip.',
      hints: ['Hold Ctrl first, then tap Enter.', 'Ghost keys press Ctrl, then Enter.', 'Ctrl stays lit. You tap Enter.']
    }),
    job('3.7', 'Emergency words', 'Optional rush', 'type', 'SF', {
      pool: 'label', lines: 3, optional: true, rushSeconds: 40,
      copy: 'Type the three lines. A Rush ribbon is optional.',
      hints: ['Copy each line, then Enter.', 'The ghost types the line.', 'The line is typed with you.']
    }),
    job('4.1', 'Type and pop', 'Mouse and keys', 'gauntlet', 'GSF', {
      count: 3, copy: 'Type a command, then pop the slow box.',
      hints: ['Type, press Enter, then click the box.', 'The ghost types, then pops.', 'One command is done with you.']
    }),
    job('4.2', 'Big test', 'Multitasking', 'gauntlet', 'SF', {
      count: 6, optional: true, copy: 'Six commands and slow boxes. Nothing drains.',
      hints: ['Keep typing, and pop a box when you can.', 'The ghost does the next step.', 'The next step is done with you.']
    }),
    job('4.3', 'Your choice', 'Three-key combo', 'choice', 'GSF', {
      copy: 'Tab to Repair in place or Back up first, then Ctrl+Shift+Enter.',
      hints: ['Tab to a choice, then hold Ctrl and Shift and tap Enter.', 'Ghost keys show the combo.', 'The combo is held with you.']
    }),
    job('5.1', 'Open a folder', 'Double-click', 'folders', 'GSF', {
      mode: 'open', copy: 'Double-click the folder to open it.',
      hints: ['Two quick clicks opens it.', 'The ghost double-clicks.', 'The folder opens with you.']
    }),
    job('5.2', 'Back out', 'Breadcrumb', 'folders', 'GSF', {
      mode: 'back', copy: 'Open the folder, then click the path to go back.',
      hints: ['Click Drive in the path to go back up.', 'The ghost clicks Drive.', 'You go back with Thinka Bot.']
    }),
    job('5.3', 'Find the files', 'Navigate', 'folders', 'GSF', {
      mode: 'find', copy: 'Find both files hidden in the folders.',
      hints: ['Open folders until you see the file.', 'The ghost opens the next folder.', 'One file is found with you.']
    }),
    job('5.4', 'Pick a row', 'Shift and click', 'select', 'SF', {
      mode: 'shift', copy: 'Click the first file, then Shift+click the last.',
      hints: ['Hold Shift and click the last file.', 'The ghost Shift-clicks.', 'The row of files is picked with you.']
    }),
    job('5.5', 'Add one more', 'Ctrl and click', 'select', 'SF', {
      mode: 'ctrl', copy: 'Ctrl+click to add one more file.',
      hints: ['Hold Ctrl and click the extra file.', 'The ghost Ctrl-clicks.', 'The extra file is added with you.']
    }),
    job('5.6', 'Move them all', 'Group drag', 'select', 'SF', {
      mode: 'drag', optional: true, copy: 'Select the files and drag them together.',
      hints: ['Select, then drag the group to the shelf.', 'The ghost drags the group.', 'The group moves with you.']
    }),
    job('5.7', 'Rename', 'Rename', 'rename', 'GSF', {
      copy: 'Pick a file, press F2 or Enter, then type a name.',
      hints: ['Select the file, then press F2.', 'The ghost presses F2.', 'The name box opens with you.']
    }),
    job('6.1', 'Select all', 'Ctrl and A', 'clip', 'GSF', {
      need: 'a', copy: 'Hold Ctrl and tap A to select every tape.',
      hints: ['Ctrl + A selects all.', 'Ghost keys press Ctrl and A.', 'Ctrl stays lit. You tap A.']
    }),
    job('6.2', 'Copy and paste', 'Clipboard', 'clip', 'GSF', {
      need: 'cv', copy: 'Ctrl+C, click the safe drive, then Ctrl+V.',
      hints: ['Copy, click the drive, then paste.', 'The ghost copies and pastes.', 'The paste lands with you.']
    }),
    job('6.3', 'Undo', 'Ctrl and Z', 'clip', 'GSF', {
      need: 'z', copy: 'NANA changed her mind. Press Ctrl+Z.',
      hints: ['Ctrl + Z undoes the last move.', 'Ghost keys press Ctrl and Z.', 'Undo happens with you.']
    }),
    job('6.4', 'Save', 'Ctrl and S', 'clip', 'SF', {
      need: 's', copy: 'Hold Ctrl and tap S to save.',
      hints: ['Ctrl + S saves the backup.', 'Ghost keys press Ctrl and S.', 'Save happens with you.']
    }),
    job('6.5', 'Just the tapes', 'Putting it together', 'clip', 'SF', {
      need: 'chosen', optional: true, copy: 'Ctrl+click three tapes, copy, paste and save.',
      hints: ['Pick three tapes, then copy and paste.', 'The ghost picks the next tape.', 'One tape is picked with you.']
    }),
    job('7.1', 'Wheel down', 'Scrolling', 'scroll', 'GSF', {
      mode: 'wheel', copy: 'Scroll the manual to the glowing section.',
      hints: ['Use the wheel or two fingers.', 'The ghost scrolls down.', 'The page moves with you.']
    }),
    job('7.2', 'Grab the bar', 'Scrollbar', 'scroll', 'SF', {
      mode: 'bar', copy: 'Drag the chunky scroll bar on the right.',
      hints: ['Hold the bar on the right and drag down.', 'The ghost drags the scroll bar.', 'The scroll bar moves with you.']
    }),
    job('7.3', 'Jump keys', 'Page keys', 'scroll', 'SF', {
      mode: 'page', optional: true, copy: 'Press Page Down or End to jump.',
      hints: ['Page Down jumps a screen. End jumps to the end.', 'The ghost presses Page Down.', 'The page jumps with you.']
    }),
    job('7.4', 'Find it', 'Find', 'find', 'GSF', {
      copy: 'Press Ctrl+F, then look up the word.',
      hints: ['Ctrl + F opens Find.', 'Ghost keys press Ctrl and F.', 'Find opens with you.']
    }),
    job('7.5', 'Look it up', 'Read for an answer', 'find', 'SF', {
      ask: true, copy: 'Find the word, then type the answer.',
      hints: ['Read the glowing section for the answer.', 'The ghost finds the word.', 'The answer is typed with you.']
    }),
    job('8.1', 'Number row', 'Number keys', 'type', 'GSF', {
      pool: 'number', lines: 3, copy: 'Type the three short numbers.',
      hints: ['Use the number keys, then Enter.', 'The ghost types the number.', 'The number is typed with you.']
    }),
    job('8.2', 'Dates and times', 'Slash and colon', 'type', 'SF', {
      pool: 'date', optional: true, copy: 'Type the date and the time.',
      hints: ['Slash is on the same key as ?.', 'The ghost types the date.', 'The date is typed with you.']
    }),
    job('8.3', 'Shift symbols', 'Shift for symbols', 'type', 'GSF', {
      pool: 'symbol', copy: 'Hold Shift for @, # and !.',
      hints: ['Hold Shift, then tap the symbol key.', 'The ghost holds Shift.', 'The symbol is typed with you.']
    }),
    job('8.4', 'The password', 'Putting it together', 'type', 'SF', {
      pool: 'password', lines: 2, copy: 'Type both passwords.',
      hints: ['Copy every letter and symbol.', 'The ghost types the password.', 'The password is typed with you.']
    }),
    job('9.1', 'Move the cursor', 'Arrows in text', 'edit', 'GSF', {
      mode: 'arrow', copy: 'Use the arrows to reach the gap, then add the letter.',
      hints: ['Left and right move the cursor.', 'The ghost moves the cursor.', 'The cursor moves with you.']
    }),
    job('9.2', 'Home and End', 'Home and End', 'edit', 'SF', {
      mode: 'home', copy: 'Home jumps to the start. End jumps to the end.',
      hints: ['Press Home or End, then fix the word.', 'The ghost presses Home.', 'The cursor jumps with you.']
    }),
    job('9.3', 'Rub out', 'Backspace and Delete', 'edit', 'GSF', {
      mode: 'rub', copy: 'Backspace rubs left. Delete rubs right.',
      hints: ['Backspace removes the letter before the cursor.', 'The ghost presses Backspace.', 'One letter is rubbed out with you.']
    }),
    job('9.4', 'Tidy fixes', 'Fewer key presses', 'edit', 'SF', {
      mode: 'tidy', optional: true, copy: 'Fix three lines with tidy key presses.',
      hints: ['Use arrows, then rub out the extra letter.', 'The ghost fixes the next line.', 'One line is fixed with you.']
    }),
    job('9.5', 'Word jumps', 'Ctrl and arrows', 'edit', 'F', {
      mode: 'word', optional: true, copy: 'Hold Ctrl and tap an arrow to jump a word.',
      hints: ['Ctrl + arrow jumps a whole word.', 'Ghost keys press Ctrl and Right.', 'The cursor jumps a word with you.']
    }),
    job('10.1', 'Copy a code', 'Copy between places', 'copycode', 'GSF', {
      count: 1, copy: 'Click the code, Ctrl+C, click the box, Ctrl+V, Enter.',
      hints: ['Copy the code, then paste it in the box.', 'The ghost copies the code.', 'The code is pasted with you.']
    }),
    job('10.2', 'Three codes', 'Everything at once', 'copycode', 'SF', {
      count: 3, copy: 'Copy three codes. Pop the slow static boxes.',
      hints: ['Copy, paste, Enter, then the next code.', 'The ghost copies the next code.', 'One code is pasted with you.']
    }),
    job('10.3', 'Goodnight', 'Finale', 'combo', 'GSF', {
      keys: ['Ctrl', 'Shift', 'Enter'], copy: 'Hold Ctrl and Shift, then tap Enter.',
      hints: ['Hold Ctrl and Shift, then tap Enter.', 'Ghost keys show all three.', 'Ctrl and Shift stay lit. You tap Enter.']
    })
  ];

  var POOLS = {
    files: ['braai_list.txt', 'netball.doc', 'soweto_trip.jpg', 'karoo_map.png', 'tuckshop.txt', 'choir.mp3', 'taxi_fare.txt', 'protea.png'],
    folders: ['notes', 'photos', 'tapes', 'maps', 'songs', 'letters'],
    commands: ['run check', 'show report', 'open log', 'fix lamp', 'start fan'],
    labels: ['PATCH is awake', 'NANA is ready', 'the lamp is on', 'the fan is still'],
    codes: ['D-4417', 'F-2209', 'K-1180', 'M-7741', 'P-3302', 'R-9081', 'T-2156', 'W-6403'],
    questions: [
      {q: 'How many pumps does the manual name?', a: '12', word: 'pump'},
      {q: 'What is the night code?', a: 'NANA-7741', word: 'code'},
      {q: 'Which room holds the tapes?', a: '12', word: 'room'},
      {q: 'What colour is the night lamp?', a: 'amber', word: 'lamp'},
      {q: 'How many reels does NANA have?', a: '2', word: 'reel'},
      {q: 'What should you press to stop a fan?', a: 'Esc', word: 'fan'},
      {q: 'Which key saves the backup?', a: 'S', word: 'save'},
      {q: 'What is the depot town?', a: 'Helios', word: 'town'}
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

  function shuffle(rand, list) {
    var copy = list.slice();
    var i;
    var j;
    var tmp;
    for (i = copy.length - 1; i > 0; i--) {
      j = Math.floor(rand() * (i + 1));
      tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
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

  function tree(rand) {
    var folders = shuffle(rand, POOLS.folders).slice(0, 3);
    var files = shuffle(rand, POOLS.files);
    return folders.map(function(name, i) {
      return {name: name, files: [files[i * 2], files[i * 2 + 1]]};
    });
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
      lines = [
        String(1000 + Math.floor(rand() * 8000)),
        String(10 + Math.floor(rand() * 80)),
        String(200 + Math.floor(rand() * 700))
      ];
    } else if (pool === 'date') {
      lines = ['14/03/1984', '08:45'];
    } else if (pool === 'symbol') {
      lines = ['@', '#', 'tea#1984'];
    } else if (pool === 'password') {
      lines = [
        pick(rand, ['Nana@Helios!', 'tea#1984', 'room_12!']),
        pick(rand, ['depot#7', 'lamp@night', 'tape!22'])
      ];
    }
    return {
      seed: seed,
      lines: lines,
      file: pick(rand, POOLS.files),
      folder: pick(rand, POOLS.folders),
      code: pick(rand, POOLS.codes),
      codes: shuffle(rand, POOLS.codes).slice(0, 3),
      question: pick(rand, POOLS.questions),
      tree: tree(rand),
      files: shuffle(rand, POOLS.files).slice(0, 6),
      spots: [0, 1, 2, 3, 4, 5, 6, 7].map(function() {
        return {x: 10 + rand() * 72, y: 28 + rand() * 52};
      }),
      // The small board keeps tile 4 for 3.1's single crack, so 3.2 never
      // replays the 3.1 board (make test-levels repetition check).
      cracks: shuffle(rand, job.wide ? [1, 2, 3, 4, 6, 7, 8, 9, 11, 12] : [1, 2, 3, 6, 7, 8, 9, 11, 12, 13, 14])
          .slice(0, job.tiles || 3)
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
