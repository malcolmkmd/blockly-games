/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Fix-it Bench ticket generator. Pure data, loadable in Node.
 * 1 KB = 1024 bytes. Nothing in a ticket names the answer.
 */
(function(root) {
  var KB = 1024;
  var MB = 1024 * KB;
  var GB = 1024 * MB;

  var NODES = {
    4: [
      {id: 'keyboard', label: 'Keys', role: 'INPUT'},
      {id: 'trackpad', label: 'Pad', role: 'INPUT'},
      {id: 'processor', label: 'Chip', role: 'PROCESS'},
      {id: 'screen', label: 'Screen', role: 'OUTPUT'},
      {id: 'speaker', label: 'Sound', role: 'OUTPUT'},
      {id: 'battery', label: 'Power', role: 'POWER'}
    ],
    5: [
      {id: 'keyboard', label: 'Keys', role: 'INPUT'},
      {id: 'processor', label: 'Processor', role: 'PROCESS'},
      {id: 'memory', label: 'Memory', role: 'MEMORY'},
      {id: 'screen', label: 'Screen', role: 'OUTPUT'},
      {id: 'storage', label: 'Storage', role: 'STORAGE'},
      {id: 'battery', label: 'Battery', role: 'POWER'}
    ],
    6: [
      {id: 'keyboard', label: 'Keys', role: 'INPUT'},
      {id: 'processor', label: 'Processor', role: 'PROCESS'},
      {id: 'memory', label: 'Memory', role: 'MEMORY'},
      {id: 'screen', label: 'Screen', role: 'OUTPUT'},
      {id: 'storage', label: 'Storage', role: 'STORAGE'},
      {id: 'jack', label: 'Jack', role: 'OUTPUT'}
    ],
    7: [
      {id: 'keyboard', label: 'Keyboard', role: 'INPUT'},
      {id: 'cpu', label: 'CPU', role: 'PROCESS'},
      {id: 'ram', label: 'RAM', role: 'MEMORY'},
      {id: 'gpu', label: 'GPU', role: 'PROCESS'},
      {id: 'display', label: 'Display', role: 'OUTPUT'},
      {id: 'ssd', label: 'SSD', role: 'STORAGE'}
    ]
  };

  function nodesFor(grade) {
    if (grade >= 7) {
      return NODES[7];
    }
    return NODES[grade] || NODES[5];
  }

  function pick(rand, list) {
    return list[Math.floor(rand() * list.length) % list.length];
  }

  function shuffle(rand, list) {
    var out = list.slice();
    var i;
    var j;
    var tmp;
    for (i = out.length - 1; i > 0; i--) {
      j = Math.floor(rand() * (i + 1));
      tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function person(rand, names) {
    var first = pick(rand, names.first);
    return {name: first, place: pick(rand, names.places), initial: first.charAt(0)};
  }

  function chainFixes(kind) {
    var all = [
      {id: 'replug-mouse', label: 'Plug the mouse back in', sub: 'Action', kind: 'action'},
      {id: 'unmute', label: 'Turn the sound on', sub: 'Setting', kind: 'setting'},
      {id: 'swap-speaker', label: 'Swap the speaker', sub: 'Part', kind: 'part'},
      {id: 'raise-bright', label: 'Turn brightness up', sub: 'Setting', kind: 'setting'},
      {id: 'seat-cable', label: 'Seat the screen cable', sub: 'Part', kind: 'part'},
      {id: 'charge', label: 'Plug in the charger', sub: 'Action', kind: 'action'},
      {id: 'swap-battery', label: 'Swap the battery', sub: 'Part', kind: 'part'},
      {id: 'save-file', label: 'Save the work', sub: 'Action', kind: 'action'},
      {id: 'close-apps', label: 'Close extra apps', sub: 'Action', kind: 'action'},
      {id: 'swap-memory', label: 'Swap memory', sub: 'Part', kind: 'part'},
      {id: 'swap-storage', label: 'Swap storage', sub: 'Part', kind: 'part'},
      {id: 'restart', label: 'Restart the laptop', sub: 'Action', kind: 'action'},
      {id: 'format-stick', label: 'Prepare the stick', sub: 'Action', kind: 'action'},
      {id: 'pick-jack', label: 'Choose the headphones', sub: 'Setting', kind: 'setting'},
      {id: 'reinstall-app', label: 'Repair the app', sub: 'Setting', kind: 'setting'},
      {id: 'end-task', label: 'End the runaway app', sub: 'Action', kind: 'action'},
      {id: 'clear-vents', label: 'Clear the vents', sub: 'Action', kind: 'action'},
      {id: 'fit-ssd', label: 'Fit a solid-state drive', sub: 'Part', kind: 'part'}
    ];
    return all.filter(function(row) {
      return kind.indexOf(row.id) !== -1;
    });
  }

  function chainTicket(rand, names, grade, spec) {
    var who = person(rand, names);
    var nodes = nodesFor(grade);
    var probes = {};
    var i;
    for (i = 0; i < nodes.length; i++) {
      probes[nodes[i].id] = spec.bad.indexOf(nodes[i].id) === -1 ? 'arrives' : 'stops';
    }
    return {
      id: spec.id,
      kind: 'chain',
      tier: spec.tier,
      who: who,
      prompt: spec.prompt,
      symptoms: spec.symptoms,
      nodes: nodes,
      probes: probes,
      budget: grade >= 7 ? 2 : 3,
      fixes: shuffle(rand, chainFixes(spec.fixIds)),
      answer: spec.answer,
      answers: spec.answers || [spec.answer],
      hintHalf: spec.hintHalf,
      hintArea: spec.hintArea,
      props: spec.props || [],
      cat: false
    };
  }

  var CHAIN = {
    4: [
      {id: 'mouse-out', tier: 1, prompt: 'The pointer will not move.',
        symptoms: [{id: 'keys', label: 'Keys', ok: true}, {id: 'screen', label: 'Screen', ok: true},
          {id: 'pad', label: 'Pad', ok: false}, {id: 'power', label: 'Power', ok: true}],
        bad: ['trackpad'], answer: 'replug-mouse',
        fixIds: ['replug-mouse', 'swap-speaker', 'raise-bright', 'restart'],
        hintHalf: ['trackpad', 'keyboard', 'battery'], hintArea: 'the pointing side',
        props: ['mouse']},
      {id: 'muted', tier: 2, prompt: 'The film plays. There is no sound.',
        symptoms: [{id: 'keys', label: 'Keys', ok: true}, {id: 'screen', label: 'Screen', ok: true},
          {id: 'sound', label: 'Sound', ok: false}, {id: 'power', label: 'Power', ok: true}],
        bad: ['speaker'], answer: 'unmute',
        fixIds: ['unmute', 'swap-speaker', 'raise-bright', 'restart'],
        hintHalf: ['speaker', 'screen', 'processor'], hintArea: 'the sound side'},
      {id: 'dim', tier: 2, prompt: 'The laptop is on. The screen looks black.',
        symptoms: [{id: 'keys', label: 'Keys', ok: true}, {id: 'screen', label: 'Screen', ok: false},
          {id: 'sound', label: 'Sound', ok: true}, {id: 'power', label: 'Power', ok: true}],
        bad: ['screen'], answer: 'raise-bright',
        fixIds: ['raise-bright', 'seat-cable', 'charge', 'restart'],
        hintHalf: ['screen', 'processor', 'speaker'], hintArea: 'the picture side'},
      {id: 'dead-power', tier: 3, prompt: 'It will not stay on, even on charge.',
        symptoms: [{id: 'keys', label: 'Keys', ok: false}, {id: 'screen', label: 'Screen', ok: false},
          {id: 'sound', label: 'Sound', ok: false}, {id: 'power', label: 'Power', ok: false}],
        bad: ['battery'], answer: 'charge', answers: ['charge', 'swap-battery'],
        fixIds: ['charge', 'swap-battery', 'restart', 'raise-bright'],
        hintHalf: ['battery', 'keyboard', 'trackpad'], hintArea: 'the power side'}
    ],
    5: [
      {id: 'unsaved', tier: 2, prompt: 'I typed my speech. The power went. It is gone.',
        symptoms: [{id: 'keys', label: 'Keys', ok: true}, {id: 'screen', label: 'Screen', ok: true},
          {id: 'power', label: 'Power', ok: true}, {id: 'file', label: 'Speech', ok: false}],
        bad: ['storage'], answer: 'save-file',
        fixIds: ['save-file', 'swap-memory', 'swap-storage', 'restart'],
        hintHalf: ['memory', 'storage', 'battery'], hintArea: 'between memory and storage'},
      {id: 'tabs', tier: 2, prompt: 'Fourteen tabs. Everything crawls.',
        symptoms: [{id: 'keys', label: 'Keys', ok: true}, {id: 'screen', label: 'Screen', ok: true},
          {id: 'speed', label: 'Speed', ok: false}, {id: 'power', label: 'Power', ok: true}],
        bad: ['memory'], answer: 'close-apps',
        fixIds: ['close-apps', 'swap-memory', 'swap-storage', 'restart'],
        hintHalf: ['memory', 'processor', 'storage'], hintArea: 'working memory'},
      {id: 'disk-full', tier: 3, prompt: 'It will not save. The drive light stays on.',
        symptoms: [{id: 'keys', label: 'Keys', ok: true}, {id: 'screen', label: 'Screen', ok: true},
          {id: 'file', label: 'Save', ok: false}, {id: 'power', label: 'Power', ok: true}],
        bad: ['storage'], answer: 'swap-storage',
        fixIds: ['swap-storage', 'save-file', 'close-apps', 'swap-memory'],
        hintHalf: ['storage', 'memory', 'battery'], hintArea: 'the storage side'},
      {id: 'blank-save', tier: 1, prompt: 'The keys work. The last picture never came back.',
        symptoms: [{id: 'keys', label: 'Keys', ok: true}, {id: 'screen', label: 'Screen', ok: true},
          {id: 'file', label: 'File', ok: false}, {id: 'power', label: 'Power', ok: true}],
        bad: ['storage'], answer: 'save-file',
        fixIds: ['save-file', 'swap-memory', 'restart', 'close-apps'],
        hintHalf: ['memory', 'storage', 'processor'], hintArea: 'between memory and storage'},
      {id: 'hot-lap', tier: 2, prompt: 'The keys lag after a long game.',
        symptoms: [{id: 'keys', label: 'Keys', ok: false}, {id: 'screen', label: 'Screen', ok: true},
          {id: 'speed', label: 'Speed', ok: false}, {id: 'power', label: 'Power', ok: true}],
        bad: ['processor'], answer: 'close-apps',
        fixIds: ['close-apps', 'restart', 'swap-memory', 'save-file'],
        hintHalf: ['processor', 'memory', 'keyboard'], hintArea: 'the processing side'}
    ],
    6: [
      {id: 'usb', tier: 2, prompt: 'The stick is in. The laptop does not list it.',
        symptoms: [{id: 'keys', label: 'Keys', ok: true}, {id: 'screen', label: 'Screen', ok: true},
          {id: 'stick', label: 'Stick', ok: false}, {id: 'power', label: 'Power', ok: true}],
        bad: ['storage'], answer: 'format-stick',
        fixIds: ['format-stick', 'swap-storage', 'restart', 'replug-mouse'],
        hintHalf: ['storage', 'keyboard', 'jack'], hintArea: 'the plug and the stick',
        props: ['usb']},
      {id: 'phones', tier: 2, prompt: 'Headphones in. Speakers were fine. Silence.',
        symptoms: [{id: 'keys', label: 'Keys', ok: true}, {id: 'screen', label: 'Screen', ok: true},
          {id: 'sound', label: 'Sound', ok: false}, {id: 'power', label: 'Power', ok: true}],
        bad: ['jack'], answer: 'pick-jack',
        fixIds: ['pick-jack', 'unmute', 'swap-speaker', 'restart'],
        hintHalf: ['jack', 'screen', 'processor'], hintArea: 'the headphone side'},
      {id: 'app-crash', tier: 3, prompt: 'One app crashes. The laptop itself is fine.',
        symptoms: [{id: 'keys', label: 'Keys', ok: true}, {id: 'screen', label: 'Screen', ok: true},
          {id: 'app', label: 'App', ok: false}, {id: 'power', label: 'Power', ok: true}],
        bad: ['processor'], answer: 'reinstall-app',
        fixIds: ['reinstall-app', 'swap-memory', 'restart', 'close-apps'],
        hintHalf: ['processor', 'memory', 'storage'], hintArea: 'software, not a part',
        decide: true}
    ],
    7: [
      {id: 'cpu-hot', tier: 2, prompt: 'The fan screams. One app is working the CPU (the brain) too hard.',
        symptoms: [{id: 'keys', label: 'Keys', ok: true}, {id: 'screen', label: 'Screen', ok: true},
          {id: 'speed', label: 'Speed', ok: false}, {id: 'heat', label: 'Heat', ok: false}],
        bad: ['cpu'], answer: 'end-task',
        fixIds: ['end-task', 'close-apps', 'clear-vents', 'restart'],
        hintHalf: ['cpu', 'ram', 'gpu'], hintArea: 'how hard the processor is working'},
      {id: 'ram-full', tier: 2, prompt: 'RAM (short-term memory) is 3.8 of 4 GB full. The disk light flickers.',
        symptoms: [{id: 'keys', label: 'Keys', ok: true}, {id: 'screen', label: 'Screen', ok: true},
          {id: 'speed', label: 'Speed', ok: false}, {id: 'power', label: 'Power', ok: true}],
        bad: ['ram'], answer: 'close-apps',
        fixIds: ['close-apps', 'swap-memory', 'end-task', 'restart'],
        hintHalf: ['ram', 'ssd', 'cpu'], hintArea: 'working memory'},
      {id: 'hdd-slow', tier: 3, prompt: 'The old spinning hard drive is busy at 100%. Everything waits.',
        symptoms: [{id: 'keys', label: 'Keys', ok: true}, {id: 'screen', label: 'Screen', ok: true},
          {id: 'speed', label: 'Speed', ok: false}, {id: 'save', label: 'Save', ok: false}],
        bad: ['ssd'], answer: 'fit-ssd',
        fixIds: ['fit-ssd', 'close-apps', 'swap-storage', 'restart'],
        hintHalf: ['ssd', 'ram', 'cpu'], hintArea: 'the storage side'},
      {id: 'vents', tier: 3, prompt: 'It sounds like a hairdryer. A jersey sits on the base.',
        symptoms: [{id: 'keys', label: 'Keys', ok: true}, {id: 'screen', label: 'Screen', ok: true},
          {id: 'heat', label: 'Heat', ok: false}, {id: 'power', label: 'Power', ok: true}],
        bad: ['cpu'], answer: 'clear-vents',
        fixIds: ['clear-vents', 'end-task', 'restart', 'close-apps'],
        hintHalf: ['cpu', 'gpu', 'ram'], hintArea: 'airflow under the laptop',
        props: ['jersey']}
    ]
  };

  function spaceTicket(rand, names, grade) {
    var who = person(rand, names);
    var files = [
      {id: 'holiday', name: 'holiday_2026.mp4', type: 'Video', bytes: Math.round(2.10 * GB),
        trap: 'not-yours', note: 'not yours: ask first'},
      {id: 'setup', name: 'StudioSetup_old.zip', type: 'Compressed', bytes: 1450 * MB, trap: '', note: ''},
      {id: 'cache', name: 'Temp / cache', type: 'Folder', bytes: 812 * MB, trap: '', note: '1 204 files'},
      {id: 'dup', name: 'installer (2).exe', type: 'Application', bytes: 640 * MB, trap: '', note: 'duplicate'},
      {id: 'essay', name: 'Copy of Copy of essay.docx', type: 'Document', bytes: Math.round(2.4 * MB), trap: '', note: ''},
      {id: 'pat', name: 'Gr8_PAT_final.xlsx', type: 'Spreadsheet', bytes: 340 * KB, trap: 'only-copy', note: 'only copy'},
      {id: 'hero', name: 'hero_sprite.png', type: 'Image', bytes: 48 * KB, trap: 'keep', note: ''}
    ];
    return {
      id: 'space-studio',
      kind: 'space',
      tier: 3,
      who: who,
      prompt: grade >= 8 ? 'Studio console will not install. Setup needs 6.0 GB free.' :
          'The drive is almost full. Free 6.0 GB.',
      freeBytes: Math.round(4.6 * GB),
      needBytes: Math.round(6.0 * GB),
      diskBytes: 128 * GB,
      files: files,
      trips: 2,
      cat: grade >= 8,
      props: files.map(function(row) { return row.name; })
    };
  }

  function fitTicket(rand, names) {
    var who = person(rand, names);
    return {
      id: 'space-photos',
      kind: 'space',
      mode: 'fit',
      tier: 2,
      who: who,
      prompt: 'Will 2 400 photos at 4 MB fit on an 8 GB stick?',
      photos: 2400,
      photoMb: 4,
      stickGb: 8,
      cat: true,
      props: ['stick']
    };
  }

  function filesTicket(rand, names) {
    var who = person(rand, names);
    var files = [
      {id: 'hero', name: 'hero.png', ext: '.png', folder: 'art'},
      {id: 'theme', name: 'theme.mp3', ext: '.mp3', folder: 'sound'},
      {id: 'manual', name: 'manual.docx', ext: '.docx', folder: 'docs'},
      {id: 'score', name: 'score.xlsx', ext: '.xlsx', folder: 'docs'},
      {id: 'pack', name: 'assets.zip', ext: '.zip', folder: 'pack'},
      {id: 'code', name: 'game.js', ext: '.js', folder: 'code'}
    ];
    return {
      id: 'files-tree',
      kind: 'files',
      tier: 2,
      who: who,
      prompt: 'Put each file in the matching project folder.',
      path: 'C:\\Users\\Thandi\\Documents\\Studio\\hero.png',
      files: shuffle(rand, files),
      folders: ['art', 'sound', 'docs', 'pack', 'code'],
      cat: true,
      props: files.map(function(row) { return row.name; })
    };
  }

  function specTicket(rand, names, grade) {
    var who = person(rand, names);
    return {
      id: 'spec-load',
      kind: 'spec',
      tier: 2,
      who: who,
      prompt: grade >= 8 ? 'Task view: CPU (brain) 12%, RAM (memory) 3.7 of 4.0 GB, disk 18%.' :
          'The readout shows memory almost full.',
      readout: {cpu: 12, ramUsed: 3.7, ramTotal: 4, disk: 18},
      answer: 'close-apps',
      fixes: chainFixes(['close-apps', 'swap-memory', 'end-task', 'restart']),
      cat: grade >= 8,
      props: []
    };
  }

  function netTicket(rand, names, which) {
    var who = person(rand, names);
    if (which === 'wan') {
      return {
        id: 'net-wan',
        kind: 'net',
        tier: 3,
        who: who,
        prompt: 'The class hub opens. The internet does not.',
        steps: [
          {id: 'wifi', label: 'Wi-Fi is on'},
          {id: 'lan', label: 'Joined the class network'},
          {id: 'hub', label: 'Hub answers'},
          {id: 'wan', label: 'Outside sites open'}
        ],
        broken: 'wan',
        answer: 'lan-ok',
        cat: true,
        props: ['hub']
      };
    }
    return {
      id: 'net-save',
      kind: 'net',
      tier: 2,
      who: who,
      prompt: 'This laptop says Not saving.',
      steps: [
        {id: 'wifi', label: 'Wi-Fi is on'},
        {id: 'lan', label: 'Joined the class network'},
        {id: 'hub', label: 'Hub answers'},
        {id: 'signin', label: 'Signed in'}
      ],
      broken: 'signin',
      answer: 'signin',
      cat: true,
      props: ['hub']
    };
  }

  function poolFor(grade) {
    if (grade <= 4) {
      return CHAIN[4].slice();
    }
    if (grade === 5) {
      return CHAIN[5].slice();
    }
    if (grade === 6) {
      return CHAIN[5].concat(CHAIN[6]);
    }
    return CHAIN[7].slice();
  }

  function kindsFor(grade) {
    if (grade <= 4) {
      return ['chain', 'chain', 'chain', 'chain', 'chain', 'chain'];
    }
    if (grade === 5) {
      return ['chain', 'chain', 'chain', 'chain', 'chain', 'space'];
    }
    if (grade === 6) {
      return ['chain', 'chain', 'chain', 'chain', 'chain', 'files'];
    }
    if (grade === 7) {
      return ['chain', 'chain', 'chain', 'spec', 'spec', 'spec'];
    }
    if (grade === 8) {
      return ['chain', 'chain', 'spec', 'space', 'space', 'files'];
    }
    return ['chain', 'chain', 'spec', 'net', 'net', 'space'];
  }

  function buildKind(kind, rand, names, grade, used) {
    var pool;
    var spec;
    var i;
    if (kind === 'space') {
      if (grade >= 8 && used.spaceFit) {
        return spaceTicket(rand, names, grade);
      }
      if (grade >= 8) {
        used.spaceFit = true;
        return fitTicket(rand, names);
      }
      return spaceTicket(rand, names, grade);
    }
    if (kind === 'files') {
      return filesTicket(rand, names);
    }
    if (kind === 'spec') {
      return specTicket(rand, names, grade);
    }
    if (kind === 'net') {
      used.net = (used.net || 0) + 1;
      return netTicket(rand, names, used.net > 1 ? 'wan' : 'save');
    }
    pool = poolFor(grade);
    for (i = 0; i < pool.length; i++) {
      spec = pool[(Math.floor(rand() * pool.length) + i) % pool.length];
      if (!used[spec.id]) {
        used[spec.id] = true;
        return chainTicket(rand, names, grade, spec);
      }
    }
    spec = pool[0];
    return chainTicket(rand, names, grade, spec);
  }

  function rngFrom(seed) {
    var state = (Number(seed) || 1) >>> 0;
    return function() {
      state |= 0;
      state = state + 0x6D2B79F5 | 0;
      var t = Math.imul(state ^ state >>> 15, 1 | state);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function shift(grade, seed, names) {
    var g = Number(grade) || 5;
    var rand = rngFrom(seed);
    var kinds = kindsFor(g);
    var used = {};
    var tickets = [];
    var i;
    names = names || root.ThinkaBenchNames;
    for (i = 0; i < kinds.length; i++) {
      tickets.push(buildKind(kinds[i], rand, names, g, used));
    }
    return tickets;
  }

  function next(grade, seed, n, names) {
    var tickets = shift(grade, (Number(seed) || 1) + (Number(n) || 0) * 97, names);
    return tickets[(Number(n) || 0) % tickets.length];
  }

  function ticket0(grade, names, seed) {
    var rand = rngFrom(seed || 1);
    var senior = Number(grade) >= 7;
    names = names || root.ThinkaBenchNames;
    return chainTicket(rand, names, Number(grade) || 5, {
      id: 'ticket0',
      tier: 1,
      prompt: 'Screen black. Fan spinning. Caps Lock light comes on.',
      symptoms: [
        {id: 'screen', label: 'Screen', ok: false},
        {id: 'fan', label: 'Fan', ok: true},
        {id: 'caps', label: 'Caps', ok: true},
        {id: 'power', label: 'Power', ok: true}
      ],
      bad: [senior ? 'display' : 'screen'],
      answer: 'raise-bright',
      fixIds: ['raise-bright', 'seat-cable', 'charge', 'restart'],
      hintHalf: senior ? ['display', 'cpu', 'gpu'] : ['screen', 'processor', 'keyboard'],
      hintArea: 'the picture side'
    });
  }

  function bytesLabel(bytes) {
    if (bytes >= GB) {
      return (bytes / GB).toFixed(2) + ' GB';
    }
    if (bytes >= MB) {
      return Math.round(bytes / MB) + ' MB';
    }
    return Math.round(bytes / KB) + ' KB';
  }

  function spaceSolved(ticket, picked) {
    var freed = 0;
    var i;
    var file;
    for (i = 0; i < picked.length; i++) {
      file = ticket.files.filter(function(row) { return row.id === picked[i]; })[0];
      if (!file) {
        return {ok: false, reason: 'missing'};
      }
      if (file.trap === 'only-copy' || file.trap === 'not-yours' || file.trap === 'keep') {
        return {ok: false, reason: file.trap, file: file};
      }
      freed += file.bytes;
    }
    return {
      ok: ticket.freeBytes + freed >= ticket.needBytes,
      freed: freed,
      freeAfter: ticket.freeBytes + freed
    };
  }

  function fitAnswer(ticket) {
    var need = ticket.photos * ticket.photoMb * MB;
    var have = ticket.stickGb * GB;
    return need <= have;
  }

  // Thinka Bot's Fix-it Shop (Grades 1–3): one clear problem per friend,
  // three big part pictures (lessons/art/w1), one right part. Short words:
  // the friend's story, one question, one hint per wrong part, one cheer.
  var SHOP = [
    {id: 'milo', friend: 'milo', label: 'Milo’s screen', problem: 'screen',
      story: 'My screen went dark before story time!',
      ask: 'Which part shows pictures?',
      answer: 'screen', options: ['keyboard', 'screen', 'speakers'],
      yay: 'Yay! Now I can read my story!',
      hints: {keyboard: 'That one types letters.', speakers: 'That one plays sound.'}},
    {id: 'zara', friend: 'zara', label: 'Zara’s music', problem: 'sound',
      story: 'I can’t hear my music!',
      ask: 'Which part plays sound?',
      answer: 'speakers', options: ['speakers', 'screen', 'trackpad'],
      yay: 'Yay! Now I can dance!',
      hints: {screen: 'That one shows pictures.', trackpad: 'That one moves the arrow.'}},
    {id: 'leo', friend: 'leo', label: 'Leo’s battery', problem: 'battery',
      story: 'My battery is sleepy!',
      ask: 'Which part gives it power?',
      answer: 'power', options: ['trackpad', 'keyboard', 'power'],
      yay: 'Yay! Now I can draw!',
      hints: {trackpad: 'That one moves the arrow.', keyboard: 'That one types letters.'}}
  ];

  function shopJobs() {
    return SHOP.map(function(job) {
      return {id: job.id, friend: job.friend, label: job.label, problem: job.problem, story: job.story,
        ask: job.ask, answer: job.answer, options: job.options.slice(), yay: job.yay,
        hints: Object.assign({}, job.hints)};
    });
  }

  root.BenchFaults = {
    shopJobs: shopJobs,
    KB: KB,
    MB: MB,
    GB: GB,
    nodesFor: nodesFor,
    shift: shift,
    next: next,
    ticket0: ticket0,
    kindsFor: kindsFor,
    bytesLabel: bytesLabel,
    spaceSolved: spaceSolved,
    fitAnswer: fitAnswer,
    chainFixes: chainFixes
  };
})(typeof window !== 'undefined' ? window : globalThis);
