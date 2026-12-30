/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Puzzle Warm-Up — 5-Round Phaser 3 SA Animals & Tech Matching Game.
 *
 * Wired into appengine/puzzle.html (with ?phaser=0 fallback to Classic Puzzle):
 *   Round 1: South African Animals (Lion, African Penguin, Pangolin, Ostrich)
 *   Round 2: Computer Parts (Camera, Mic, Keyboard, Speaker — g1w1 sprites)
 *   Round 3: Robots & Sensors (Light Sensor, Wheel Motor, Battery, Screen)
 *   Round 4: Inputs vs Outputs (sort into Sensing vs Acting bins)
 *   Round 5: Speed Round (45-second lightning mix; answer them all for 3 stars)
 *
 * 100% offline, Canvas 2D renderer, Signal & Paper palette (jacaranda #8B6CF6
 * for gentle try-again — NEVER red). Fits 1366x768 with zero scrolling.
 */
(function(root) {
  'use strict';

  var W = 1366;
  var H = 716;

  var ROUNDS = [
    {
      id: 'sa-animals',
      num: 1,
      title: 'Round 1 · South African Animals',
      mission: ['🦁', 'Match each animal to its clue'],
      shortTitle: 'SA Animals',
      mode: 'match',
      prompt: 'Tap or drag each South African animal onto its matching clue card!',
      hints: [
        'Read each clue. Which animal does it describe?',
        'Look at the legs and the home on each card.',
        'Start with the Lion. It has a loud roar.'
      ],
      accent: 0xFF5A1F,
      accentCss: '#FF5A1F',
      items: [
        {
          id: 'lion',
          label: 'Lion',
          sub: '',
          icon: 'lion',
          art: 'pz-lion',
          color: 0xFFC233,
          targetLabel: 'Loud roar',
          targetSub: 'Savanna pride',
          scene: 'savanna',
          hint: 'Think of the big cat with a fluffy mane and 4 strong legs!'
        },
        {
          id: 'penguin',
          label: 'African Penguin',
          sub: '',
          icon: 'penguin',
          art: 'pz-penguin',
          color: 0x3FA9F5,
          targetLabel: 'Swims fast',
          targetSub: 'Rocky beach',
          scene: 'beach',
          hint: 'Which black-and-white bird loves swimming near Cape Town?'
        },
        {
          id: 'pangolin',
          label: 'Pangolin',
          sub: '',
          icon: 'pangolin',
          art: 'pz-pangolin',
          color: 0x14B8A6,
          targetLabel: 'Rolls in a ball',
          targetSub: 'Eats ants',
          scene: 'scales',
          hint: 'This shy South African mammal wears shiny scales for armour!'
        },
        {
          id: 'ostrich',
          label: 'Ostrich',
          sub: '',
          icon: 'ostrich',
          art: 'pz-ostrich',
          color: 0x8B6CF6,
          targetLabel: 'Fastest bird',
          targetSub: 'Dry Karoo',
          scene: 'karoo',
          hint: 'Look for the tall bird with 2 super-long running legs!'
        }
      ]
    },
    {
      id: 'computer-parts',
      num: 2,
      title: 'Round 2 · Computer Parts',
      mission: ['💻', 'Match each part to its job'],
      shortTitle: 'Computer Parts',
      mode: 'match',
      prompt: 'Match each computer part to what it helps you do!',
      hints: [
        'What does each computer part do?',
        'Think: which part sees, hears, types or plays sound?',
        'The camera has a round glass lens.'
      ],
      accent: 0x3FA9F5,
      accentCss: '#3FA9F5',
      items: [
        {
          id: 'camera',
          label: 'Camera',
          sub: '',
          sprite: 'part-camera',
          color: 0x3FA9F5,
          targetLabel: 'Sees you',
          targetSub: 'Takes photos',
          scene: 'see',
          hint: 'Which part has a round glass lens that sees your face?'
        },
        {
          id: 'mic',
          label: 'Microphone',
          sub: '',
          sprite: 'part-mic',
          color: 0x8B6CF6,
          targetLabel: 'Hears you',
          targetSub: 'Listens in',
          scene: 'hear',
          hint: 'Which part hears your voice when you speak to the computer?'
        },
        {
          id: 'keyboard',
          label: 'Keyboard',
          sub: '',
          sprite: 'part-keyboard',
          color: 0xFF5A1F,
          targetLabel: 'Types letters',
          targetSub: 'Press the keys',
          scene: 'type',
          hint: 'Which part is covered in letter and number keys?'
        },
        {
          id: 'speaker',
          label: 'Speaker',
          sub: '',
          sprite: 'part-speaker',
          color: 0x1FA463,
          targetLabel: 'Plays sound',
          targetSub: 'Music and beeps',
          scene: 'sound',
          hint: 'Which part lets you hear music and game sounds?'
        }
      ]
    },
    {
      id: 'robots-sensors',
      num: 3,
      title: 'Round 3 · Robots & Sensors',
      mission: ['🤖', 'Snap robot parts onto their jobs'],
      shortTitle: 'Robots & Sensors',
      mode: 'match',
      prompt: 'Snap each robot part onto the job it does inside Thinka Bot!',
      hints: [
        'What job does each robot part do?',
        'Sensors check the world. Motors move. Batteries give power.',
        'Start with the battery. A robot needs power first.'
      ],
      accent: 0x14B8A6,
      accentCss: '#14B8A6',
      items: [
        {
          id: 'light-sensor',
          label: 'Light Sensor',
          sub: '',
          icon: 'sensor',
          art: 'pz-sensor',
          color: 0xFFC233,
          targetLabel: 'Spots light',
          targetSub: 'Bright or dark',
          scene: 'light',
          hint: 'A sensor checks the world — which one measures sunshine and shade?'
        },
        {
          id: 'wheel-motor',
          label: 'Wheel Motor',
          sub: '',
          icon: 'motor',
          art: 'pz-motor',
          color: 0xFF5A1F,
          targetLabel: 'Makes it roll',
          targetSub: 'Spins the wheels',
          scene: 'roll',
          hint: 'Which spinning part makes the robot roll across the floor?'
        },
        {
          id: 'battery',
          label: 'Battery Pack',
          sub: '',
          icon: 'battery',
          art: 'pz-battery',
          color: 0x1FA463,
          targetLabel: 'Gives power',
          targetSub: 'Wakes the bot',
          scene: 'power',
          hint: 'Without stored power, the robot cannot turn on!'
        },
        {
          id: 'screen',
          label: 'LED Screen',
          sub: '',
          icon: 'screen',
          art: 'pz-screen',
          color: 0x3FA9F5,
          targetLabel: 'Shows pictures',
          targetSub: 'Lights up',
          scene: 'show',
          hint: 'Which part glows to show you words, smiles, and stars?'
        }
      ]
    },
    {
      id: 'inputs-outputs',
      num: 4,
      title: 'Round 4 · Inputs or Outputs?',
      mission: ['🔀', 'Sort cards into Inputs and Outputs'],
      shortTitle: 'Inputs or Outputs',
      mode: 'sort',
      prompt: 'Sort each card: Inputs bring things IN (sensing). Outputs send things OUT (acting).',
      hints: [
        'Does the part take something in, or send something out?',
        'Inputs bring things IN. Outputs send things OUT.',
        'A microphone hears you. So it brings sound in.'
      ],
      accent: 0x8B6CF6,
      accentCss: '#8B6CF6',
      bins: [
        {
          id: 'input',
          title: 'INPUTS · Sensing',
          sub: 'Brings info INTO the computer or robot',
          color: 0x3FA9F5,
          bg: 0xDDF0FE
        },
        {
          id: 'output',
          title: 'OUTPUTS · Acting',
          sub: 'Sends sound, light, or motion OUT',
          color: 0xFF5A1F,
          bg: 0xFFE3D6
        }
      ],
      items: [
        {id: 'io-cam', label: 'Camera', sub: 'Sees pictures', bin: 'input', sprite: 'part-camera', color: 0x3FA9F5, hint: 'A camera takes light IN so the computer can see — that is an Input!'},
        {id: 'io-spk', label: 'Speaker', sub: 'Plays sound', bin: 'output', sprite: 'part-speaker', color: 0x1FA463, hint: 'A speaker sends sound OUT to your ears — that is an Output!'},
        {id: 'io-mic', label: 'Microphone', sub: 'Hears voice', bin: 'input', sprite: 'part-mic', color: 0x8B6CF6, hint: 'A microphone listens and brings your voice IN — Input!'},
        {id: 'io-motor', label: 'Wheel Motor', sub: '', bin: 'output', icon: 'motor', art: 'pz-motor', color: 0xFF5A1F, hint: 'A motor makes the robot move OUT in the world — Output!'},
        {id: 'io-sensor', label: 'Light Sensor', sub: '', bin: 'input', icon: 'sensor', art: 'pz-sensor', color: 0xFFC233, hint: 'A sensor checks the world and sends info IN — Input!'},
        {id: 'io-screen', label: 'LED Screen', sub: '', bin: 'output', icon: 'screen', art: 'pz-screen', color: 0x14B8A6, hint: 'A screen shines pictures OUT to your eyes — Output!'}
      ]
    },
    {
      id: 'speed-round',
      num: 5,
      title: 'Round 5 · 45-Second Speed Round',
      mission: ['⏱️', 'Answer every question in 45 seconds'],
      shortTitle: 'Speed Round',
      mode: 'speed',
      durationSec: 45,
      prompt: 'Speed round! Answer every question before the 45 seconds run out!',
      hints: [
        'What is the question asking? Read it first.',
        'You learned these in Rounds 1 to 4.',
        'Not sure? Think back to the matching cards.'
      ],
      accent: 0xFFC233,
      accentCss: '#FFC233',
      questions: [
        {q: 'Which SA animal rolls into a scaly armoured ball?', choices: ['Pangolin', 'Lion', 'Ostrich'], answer: 0, hint: 'Pangolins have protective scales!'},
        {q: 'Which computer part listens to your voice?', choices: ['Speaker', 'Microphone', 'Screen'], answer: 1, hint: 'A microphone hears your voice.'},
        {q: 'Is a Camera an Input or an Output?', choices: ['Input (Sensing)', 'Output (Acting)'], answer: 0, hint: 'Cameras take pictures IN, so they are Inputs.'},
        {q: 'Which robot part spins to drive forward?', choices: ['Battery', 'Light Sensor', 'Wheel Motor'], answer: 2, hint: 'Wheel motors spin to make the bot roll!'},
        {q: 'Which bird swims fast at Boulders Beach?', choices: ['African Penguin', 'Ostrich', 'Lion'], answer: 0, hint: 'African Penguins use flippers to swim!'},
        {q: 'Is a Speaker an Input or an Output?', choices: ['Input (Sensing)', 'Output (Acting)'], answer: 1, hint: 'Speakers send sound OUT, so they are Outputs.'},
        {q: 'Which computer part types letters and code?', choices: ['Camera', 'Keyboard', 'Speaker'], answer: 1, hint: 'You press keys on a keyboard to type!'},
        {q: 'Which robot part stores energy to wake up the bot?', choices: ['Battery Pack', 'LED Screen', 'Light Sensor'], answer: 0, hint: 'A battery pack stores power for the robot.'}
      ]
    }
  ];

  function loadProgress() {
    var data = {completed: {}, stars: 0, bestSpeed: 0};
    try {
      var raw = root.localStorage && localStorage.getItem('thinka_puzzle_rounds');
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          data.completed = parsed.completed || {};
          data.stars = Number(parsed.stars) || 0;
          data.bestSpeed = Number(parsed.bestSpeed) || 0;
        }
      }
    } catch (e) {}
    return data;
  }

  function saveProgress(roundId, earnedStars, speedScore) {
    var data = loadProgress();
    var prev = Number(data.completed[roundId]) || 0;
    if (earnedStars > prev) {
      data.completed[roundId] = earnedStars;
    }
    var total = 0;
    Object.keys(data.completed).forEach(function(k) {
      total += Number(data.completed[k]) || 0;
    });
    data.stars = total;
    if (speedScore && speedScore > data.bestSpeed) {
      data.bestSpeed = speedScore;
    }
    try {
      localStorage.setItem('thinka_puzzle_rounds', JSON.stringify(data));
      localStorage.setItem('thinka_puzzle_stars', String(total));
      // Keep standard Blockly Games completion key so Hub & Parent Report show Puzzle done!
      if (!localStorage.getItem('puzzle1')) localStorage.setItem('puzzle1', '<xml></xml>');
    } catch (e) {}
    try {
      if (root.ThinkaClass && typeof root.ThinkaClass.report === 'function') {
        root.ThinkaClass.report('puzzle', {round: roundId, stars: earnedStars, totalStars: total});
      }
    } catch (e2) {}
    return data;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function(ch) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[ch];
    });
  }

  function drawVectorIcon(g, icon, cx, cy, accent) {
    g.clear();
    if (icon === 'lion') {
      g.fillStyle(0xE07A22, 1);
      for (var i = 0; i < 12; i++) {
        var a = (i / 12) * Math.PI * 2;
        g.fillCircle(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20, 8);
      }
      g.fillStyle(0xFFC233, 1);
      g.fillCircle(cx, cy, 17);
      g.fillStyle(0x241C35, 1);
      g.fillCircle(cx - 6, cy - 3, 2.5);
      g.fillCircle(cx + 6, cy - 3, 2.5);
      g.fillTriangle(cx - 4, cy + 2, cx + 4, cy + 2, cx, cy + 7);
    } else if (icon === 'penguin') {
      g.fillStyle(0x241C35, 1);
      g.fillEllipse(cx, cy + 2, 30, 38);
      g.fillStyle(0xFFFFFF, 1);
      g.fillEllipse(cx, cy + 6, 18, 26);
      g.fillStyle(0x241C35, 1);
      g.fillCircle(cx - 5, cy - 8, 2.3);
      g.fillCircle(cx + 5, cy - 8, 2.3);
      g.fillStyle(0xFF5A1F, 1);
      g.fillTriangle(cx - 4, cy - 4, cx + 4, cy - 4, cx, cy + 2);
    } else if (icon === 'pangolin') {
      g.fillStyle(0x14B8A6, 1);
      g.fillEllipse(cx, cy + 4, 40, 26);
      g.lineStyle(2, 0x0B7A6E, 1);
      g.strokeEllipse(cx, cy + 4, 40, 26);
      for (var row = -1; row <= 1; row++) {
        for (var col = -1; col <= 1; col++) {
          g.fillStyle(0x0D9488, 1);
          g.fillTriangle(cx + col * 10 - 5, cy + row * 7 + 4, cx + col * 10 + 5, cy + row * 7 + 4, cx + col * 10, cy + row * 7 + 10);
        }
      }
      g.fillStyle(0x241C35, 1);
      g.fillCircle(cx + 15, cy + 1, 2.5);
    } else if (icon === 'ostrich') {
      g.lineStyle(4, 0x5B5170, 1);
      g.lineBetween(cx - 5, cy + 4, cx - 7, cy + 22);
      g.lineBetween(cx + 5, cy + 4, cx + 7, cy + 22);
      g.fillStyle(0x241C35, 1);
      g.fillEllipse(cx, cy + 2, 28, 20);
      g.fillStyle(0xF2EADB, 1);
      g.fillRoundedRect(cx + 5, cy - 20, 7, 20, 3);
      g.fillCircle(cx + 9, cy - 21, 7);
      g.fillStyle(0xFF5A1F, 1);
      g.fillTriangle(cx + 15, cy - 23, cx + 15, cy - 18, cx + 23, cy - 20);
      g.fillStyle(0x241C35, 1);
      g.fillCircle(cx + 11, cy - 22, 2);
    } else if (icon === 'sensor') {
      g.fillStyle(0xFFC233, 0.25);
      g.fillCircle(cx, cy, 24);
      g.fillStyle(0xFFC233, 1);
      g.fillCircle(cx, cy, 13);
      g.lineStyle(3, 0xFF5A1F, 1);
      for (var r = 0; r < 8; r++) {
        var ang = (r / 8) * Math.PI * 2;
        g.lineBetween(cx + Math.cos(ang) * 16, cy + Math.sin(ang) * 16, cx + Math.cos(ang) * 23, cy + Math.sin(ang) * 23);
      }
    } else if (icon === 'motor') {
      g.fillStyle(0x241C35, 1);
      g.fillCircle(cx, cy, 22);
      g.lineStyle(4, 0xFF5A1F, 1);
      g.strokeCircle(cx, cy, 18);
      g.fillStyle(0xFFC233, 1);
      g.fillCircle(cx, cy, 8);
    } else if (icon === 'battery') {
      g.fillStyle(0x1FA463, 1);
      g.fillRoundedRect(cx - 18, cy - 13, 34, 26, 5);
      g.fillStyle(0x241C35, 1);
      g.fillRect(cx + 16, cy - 6, 5, 12);
      g.fillStyle(0xFFFFFF, 1);
      g.fillRect(cx - 12, cy - 8, 6, 16);
      g.fillRect(cx - 3, cy - 8, 6, 16);
      g.fillRect(cx + 6, cy - 8, 6, 16);
    } else if (icon === 'screen') {
      g.fillStyle(0x241C35, 1);
      g.fillRoundedRect(cx - 22, cy - 16, 44, 30, 6);
      g.fillStyle(0x3FA9F5, 1);
      g.fillRoundedRect(cx - 17, cy - 11, 34, 20, 4);
      g.fillStyle(0xFFFFFF, 1);
      g.fillCircle(cx - 6, cy - 2, 2.5);
      g.fillCircle(cx + 6, cy - 2, 2.5);
      g.fillRect(cx - 5, cy + 4, 10, 2.5);
    } else {
      g.fillStyle(accent || 0x14B8A6, 1);
      g.fillCircle(cx, cy, 18);
    }
  }

  function artKey(it) {
    if (it.art) return it.art;
    if (it.sprite) return it.sprite;
    return '';
  }

  function addArt(scene, parent, it, x, y, size) {
    var key = artKey(it);
    if (key && scene.textures.exists(key)) {
      var img = scene.add.image(x, y, key).setDisplaySize(size, size);
      parent.add(img);
      return img;
    }
    var g = scene.add.graphics();
    drawVectorIcon(g, it.icon, x, y, it.color);
    parent.add(g);
    return g;
  }

  function drawClueScene(scene, parent, kind, x, y) {
    var g = scene.add.graphics();
    if (kind === 'savanna') {
      g.fillStyle(0xFFE08A, 1); g.fillRoundedRect(x - 46, y - 28, 92, 56, 12);
      g.fillStyle(0xFFC233, 1); g.fillCircle(x + 24, y - 12, 10);
      g.fillStyle(0xC9772B, 1); g.fillRect(x - 46, y + 10, 92, 18);
      g.fillStyle(0x1FA463, 1); g.fillTriangle(x - 28, y + 10, x - 16, y - 8, x - 4, y + 10);
    } else if (kind === 'beach') {
      g.fillStyle(0xDDF0FE, 1); g.fillRoundedRect(x - 46, y - 28, 92, 56, 12);
      g.fillStyle(0x3FA9F5, 1); g.fillEllipse(x, y + 8, 70, 18);
      g.fillStyle(0xF2EADB, 1); g.fillEllipse(x, y + 18, 80, 14);
    } else if (kind === 'scales') {
      g.fillStyle(0xF6E4D0, 1); g.fillRoundedRect(x - 46, y - 28, 92, 56, 12);
      g.fillStyle(0xC9772B, 1); g.fillCircle(x, y, 18);
      g.lineStyle(3, 0x241C35, 1); g.strokeCircle(x, y, 18);
    } else if (kind === 'karoo') {
      g.fillStyle(0xF6E4D0, 1); g.fillRoundedRect(x - 46, y - 28, 92, 56, 12);
      g.lineStyle(4, 0x5B5170, 1);
      g.lineBetween(x - 10, y - 6, x - 16, y + 18);
      g.lineBetween(x + 8, y - 6, x + 16, y + 18);
      g.fillStyle(0xFFC233, 1); g.fillCircle(x + 26, y - 14, 8);
    } else if (kind === 'see') {
      g.fillStyle(0xDDF0FE, 1); g.fillRoundedRect(x - 46, y - 28, 92, 56, 12);
      g.fillStyle(0x241C35, 1); g.fillCircle(x, y, 14);
      g.fillStyle(0x3FA9F5, 1); g.fillCircle(x, y, 8);
    } else if (kind === 'hear') {
      g.fillStyle(0xECE6FF, 1); g.fillRoundedRect(x - 46, y - 28, 92, 56, 12);
      g.lineStyle(4, 0x8B6CF6, 1); g.strokeCircle(x, y, 12); g.strokeCircle(x, y, 20);
    } else if (kind === 'type') {
      g.fillStyle(0xFFE3D6, 1); g.fillRoundedRect(x - 46, y - 28, 92, 56, 12);
      g.fillStyle(0xFFFFFF, 1); g.fillRoundedRect(x - 28, y - 12, 56, 24, 6);
    } else if (kind === 'sound') {
      g.fillStyle(0xDAF5E6, 1); g.fillRoundedRect(x - 46, y - 28, 92, 56, 12);
      g.fillStyle(0x1FA463, 1); g.fillCircle(x - 6, y, 12);
      g.lineStyle(3, 0x1FA463, 1); g.strokeCircle(x + 10, y, 10);
    } else if (kind === 'light') {
      g.fillStyle(0xFFF3CC, 1); g.fillRoundedRect(x - 46, y - 28, 92, 56, 12);
      g.fillStyle(0xFFC233, 1); g.fillCircle(x, y, 14);
    } else if (kind === 'roll') {
      g.fillStyle(0xFFE3D6, 1); g.fillRoundedRect(x - 46, y - 28, 92, 56, 12);
      g.fillStyle(0x241C35, 1); g.fillCircle(x, y, 16);
      g.fillStyle(0xFFC233, 1); g.fillCircle(x, y, 6);
    } else if (kind === 'power') {
      g.fillStyle(0xDAF5E6, 1); g.fillRoundedRect(x - 46, y - 28, 92, 56, 12);
      g.fillStyle(0x1FA463, 1); g.fillRoundedRect(x - 18, y - 12, 36, 24, 6);
    } else if (kind === 'show') {
      g.fillStyle(0xDDF0FE, 1); g.fillRoundedRect(x - 46, y - 28, 92, 56, 12);
      g.fillStyle(0x3FA9F5, 1); g.fillRoundedRect(x - 20, y - 14, 40, 28, 6);
    } else {
      g.fillStyle(0xFFF3CC, 1); g.fillRoundedRect(x - 46, y - 28, 92, 56, 12);
    }
    parent.add(g);
  }

  function playMatchLife(scene, cardObj) {
    if (!scene || !cardObj || !cardObj.art) return;
    var id = cardObj.id;
    if (id === 'pangolin') {
      scene.tweens.add({targets: cardObj.art, angle: 360, scaleX: 0.72, scaleY: 0.72, duration: 420, yoyo: true, ease: 'Back.easeOut'});
    } else if (id === 'ostrich') {
      scene.tweens.add({targets: cardObj.container, x: cardObj.container.x + 18, duration: 120, yoyo: true, repeat: 3});
    } else if (id === 'penguin') {
      scene.tweens.add({targets: cardObj.art, angle: 12, duration: 140, yoyo: true, repeat: 3});
    } else if (id === 'lion') {
      scene.tweens.add({targets: cardObj.art, scaleX: 1.12, scaleY: 1.12, duration: 160, yoyo: true, repeat: 1});
    } else {
      scene.tweens.add({targets: cardObj.art, y: cardObj.art.y - 8, duration: 140, yoyo: true});
    }
    if (root.ThinkaSfx && root.ThinkaSfx.play) {
      try { root.ThinkaSfx.play(id === 'lion' ? 'whoosh' : 'snap'); } catch (e) {}
    }
  }

  function mount(hostEl, opts) {
    opts = opts || {};
    var TP = root.ThinkaPhaser;
    if (!TP || !hostEl) {
      if (opts.onFail) opts.onFail('no-phaser');
      return null;
    }
    var C = TP.C;
    var CSS = TP.CSS;
    var FONTS = TP.FONTS;

    var handle = null;
    var sceneRef = null;
    var roundIdx = 0;
    var progress = loadProgress();
    var ready = false;
    var state = {
      roundIdx: 0,
      roundId: ROUNDS[0].id,
      matchedCount: 0,
      totalCount: ROUNDS[0].items.length,
      mistakes: 0,
      selectedCardId: null,
      speedIdx: 0,
      speedScore: 0,
      speedTimeLeft: 45,
      speedActive: false,
      completedRounds: Object.keys(progress.completed).length,
      totalStars: progress.stars
    };

    var roundLayer = null;
    var botImg = null;
    var botSpeech = null;
    var headerBadge = null;
    var starsText = null;
    var roundProgressText = null;
    var speedTimerEvent = null;
    var speedTimerText = null;
    var cards = [];
    var slots = [];

    function notifyHeader() {
      if (typeof opts.onStateChange === 'function') {
        opts.onStateChange(getState());
      }
    }

    function getState() {
      return {
        ready: ready,
        roundIdx: state.roundIdx,
        roundId: state.roundId,
        roundCount: ROUNDS.length,
        matchedCount: state.matchedCount,
        totalCount: state.totalCount,
        mistakes: state.mistakes,
        speedScore: state.speedScore,
        speedTimeLeft: Math.ceil(state.speedTimeLeft),
        completedRounds: Object.keys(progress.completed).length,
        totalStars: progress.stars,
        completedMap: Object.assign({}, progress.completed)
      };
    }

    function burstStars(scene, x, y, color) {
      if (TP.reduced()) return;
      for (var i = 0; i < 12; i++) {
        var ang = (i / 12) * Math.PI * 2 + Math.random() * 0.3;
        var dist = 36 + Math.random() * 48;
        var dot = scene.add.star(x, y, 5, 4, 9, i % 2 === 0 ? C.sun : (color || C.fyn));
        dot.setDepth(80);
        scene.tweens.add({
          targets: dot,
          x: x + Math.cos(ang) * dist,
          y: y + Math.sin(ang) * dist,
          alpha: 0,
          scale: 0.2,
          angle: 180,
          duration: 460,
          ease: 'Cubic.easeOut',
          onComplete: function(tw, targets) {
            if (targets && targets[0]) targets[0].destroy();
          }
        });
      }
    }

    function cheerBot(msg, tint) {
      if (botSpeech) {
        botSpeech.setText(msg);
      }
      if (botImg && sceneRef && !TP.reduced()) {
        sceneRef.tweens.killTweensOf(botImg);
        botImg.y = 112;
        sceneRef.tweens.add({
          targets: botImg,
          y: 96,
          duration: 140,
          yoyo: true,
          ease: 'Quad.easeOut'
        });
      }
    }

    /**
     * One star rule (common/thinka-tutorial.js), counted in tries: the fewest
     * is one try per piece (or question). Each wrong drop, and in the speed
     * round each question left when the clock ends, is one more try.
     */
    function roundTries() {
      var par = state.totalCount || 1;
      var extra = (state.mistakes || 0) + Math.max(0, par - (state.matchedCount || 0));
      return {blocks: par + extra, par: par};
    }

    function roundStars() {
      var t = roundTries();
      var TT = root.ThinkaTutorial;
      return TT && TT.efficiencyStars ? TT.efficiencyStars(t.blocks, t.par) : 3;
    }

    function showRoundCompleteBanner(scene, round, earnedStars, extraMsg) {
      progress = saveProgress(round.id, earnedStars, state.speedScore);
      state.completedRounds = Object.keys(progress.completed).length;
      state.totalStars = progress.stars;
      if (starsText) starsText.setText('★ ' + progress.stars + ' Stars');
      TP.sfx('win');
      burstStars(scene, W / 2, H / 2 - 20, C.fyn);
      notifyHeader();

      // Guided flow: the shared win card (stars, cheer, 2.8 s countdown to
      // the next round) replaces the old in-canvas banner, so the two never stack.
      var TT = root.ThinkaTutorial;
      if (TT && TT.showWinAutoAdvance) {
        var idx = roundIdx;
        var last = idx >= ROUNDS.length - 1;
        TT.clearRunHighlights();
        cheerBot(round.shortTitle + ' complete! ' + (extraMsg || 'Awesome matching!'));
        var tr = roundTries();
        TT.showWinAutoAdvance({
          level: round.num, nextLevel: last ? null : ROUNDS[idx + 1].num, isFinal: last, unit: 'Round',
          stars: earnedStars, blocks: tr.blocks, par: tr.par, measure: {one: 'try', many: 'tries'},
          // No Run button here: First try! means every piece went in right the first time.
          firstTry: tr.blocks <= tr.par,
          cheer: last ? 'You finished every warm-up round! ' + (extraMsg || '') :
            'Awesome! You finished Round ' + round.num + '!',
          finalNote: last ? 'Every round done. Pick a new game next!' : null,
          onNext: last ? null : function() { buildRound(idx + 1); }
        });
        return;
      }

      var overlay = scene.add.container(W / 2, H / 2 + 20).setDepth(90);
      roundLayer.add(overlay);
      var shade = scene.add.rectangle(0, 0, 560, 250, C.paper1, 0.98).setStrokeStyle(5, C.fyn);
      var starStr = earnedStars >= 3 ? '★ ★ ★' : (earnedStars === 2 ? '★ ★ ☆' : '★ ☆ ☆');
      var t1 = scene.add.text(0, -76, starStr, {
        fontFamily: FONTS.display, fontSize: '42px', fontStyle: '800', color: CSS.sun
      }).setOrigin(0.5);
      var t2 = scene.add.text(0, -24, round.shortTitle + ' Complete!', {
        fontFamily: FONTS.display, fontSize: '30px', fontStyle: '800', color: CSS.ink
      }).setOrigin(0.5);
      var t3 = scene.add.text(0, 18, extraMsg || 'Awesome matching! Ready for the next round?', {
        fontFamily: FONTS.text, fontSize: '18px', fontStyle: '700', color: CSS.ink2, align: 'center'
      }).setOrigin(0.5);

      var hasNext = roundIdx < ROUNDS.length - 1;
      var btnBg = scene.add.rectangle(0, 78, 260, 54, hasNext ? C.ember : C.fyn).setStrokeStyle(3, C.ink);
      btnBg.setInteractive({useHandCursor: true});
      var btnTxt = scene.add.text(0, 78, hasNext ? 'Next Round →' : 'Play Again from Round 1', {
        fontFamily: FONTS.display, fontSize: '20px', fontStyle: '800', color: CSS.paper1
      }).setOrigin(0.5);
      btnBg.on('pointerdown', function() {
        TP.sfx('click');
        buildRound(hasNext ? roundIdx + 1 : 0);
      });

      overlay.add([shade, t1, t2, t3, btnBg, btnTxt]);
      if (!TP.reduced()) {
        overlay.setScale(0.82);
        scene.tweens.add({targets: overlay, scale: 1, duration: 220, ease: 'Back.easeOut'});
      }
    }

    /** Jacaranda "why + what to try" strip above the board (never red). */
    function wrongNudge(message, tip) {
      var TT = root.ThinkaTutorial;
      if (!TT || !TT.showFailureNudge) return;
      TT.showFailureNudge({panel: 'body', before: '#puzzlePhaserStage', message: message, tip: tip});
    }

    function clearRound() {
      if (speedTimerEvent) {
        speedTimerEvent.remove(false);
        speedTimerEvent = null;
      }
      state.speedActive = false;
      state.selectedCardId = null;
      cards = [];
      slots = [];
      if (roundLayer) {
        roundLayer.removeAll(true);
      }
    }

    function tryMatch(cardObj, slotObj) {
      if (!cardObj || !slotObj || cardObj.matched || slotObj.filled) return false;
      var scene = sceneRef;
      var isCorrect = cardObj.matchKey === slotObj.matchKey;
      if (isCorrect) {
        cardObj.matched = true;
        slotObj.filled = true;
        state.selectedCardId = null;
        state.matchedCount++;
        TP.sfx('pop');
        burstStars(scene, slotObj.x, slotObj.y, C.fyn);
        slotObj.bg.setFillStyle(C.fynTint, 1).setStrokeStyle(4, C.fyn);
        cardObj.bg.setFillStyle(C.fynTint, 1).setStrokeStyle(4, C.fyn);
        cardObj.container.disableInteractive();
        if (!TP.reduced()) {
          scene.tweens.add({
            targets: cardObj.container,
            x: slotObj.snapX,
            y: slotObj.snapY,
            scale: 0.48,
            duration: 280,
            ease: 'Back.easeOut'
          });
        } else {
          cardObj.container.setPosition(slotObj.snapX, slotObj.snapY).setScale(0.48);
        }
        cardObj.container.setPosition(slotObj.snapX, slotObj.snapY);
        playMatchLife(scene, cardObj);
        cheerBot('Yes! ' + cardObj.item.label + ' snaps right in!');
        if (roundProgressText) {
          roundProgressText.setText('Matched: ' + state.matchedCount + ' / ' + state.totalCount);
        }
        notifyHeader();
        if (state.matchedCount >= state.totalCount) {
          if (roundIdx === 0 && root.ThinkaTutorial) root.ThinkaTutorial.win();
          var earned = roundStars();
          scene.time.delayedCall(320, function() {
            showRoundCompleteBanner(scene, ROUNDS[roundIdx], earned);
          });
        }
        return true;
      } else {
        state.mistakes++;
        state.selectedCardId = null;
        TP.sfx('miss');
        // Jacaranda purple gentle try-again — NEVER red!
        cardObj.bg.setFillStyle(C.jacTint, 1).setStrokeStyle(4, C.jac);
        slotObj.bg.setStrokeStyle(4, C.jac);
        cheerBot('Try again! ' + cardObj.item.hint);
        wrongNudge('Not quite! The ' + cardObj.item.label + ' piece goes in a different spot. ' + cardObj.item.hint,
            'Tap the piece again, then tap the clue that matches it.');
        if (!TP.reduced()) {
          scene.tweens.add({
            targets: cardObj.container,
            x: cardObj.homeX,
            y: cardObj.homeY,
            duration: 260,
            ease: 'Back.easeOut'
          });
        } else {
          cardObj.container.setPosition(cardObj.homeX, cardObj.homeY);
        }
        scene.time.delayedCall(550, function() {
          if (!cardObj.matched) cardObj.bg.setFillStyle(C.paper1, 1).setStrokeStyle(3, cardObj.item.color || C.ink);
          if (!slotObj.filled) slotObj.bg.setStrokeStyle(3, C.ink3);
        });
        notifyHeader();
        return false;
      }
    }

    function trySort(cardObj, binObj) {
      if (!cardObj || !binObj || cardObj.matched) return false;
      var scene = sceneRef;
      if (cardObj.item.bin === binObj.id) {
        cardObj.matched = true;
        state.selectedCardId = null;
        state.matchedCount++;
        binObj.count++;
        TP.sfx('pop');
        burstStars(scene, binObj.x, binObj.y - 30, C.fyn);
        cardObj.bg.setFillStyle(C.fynTint, 1).setStrokeStyle(4, C.fyn);
        cardObj.container.disableInteractive();
        var targetX = binObj.x + (binObj.count % 2 === 1 ? -115 : 115);
        var targetY = binObj.y + 18 + Math.floor((binObj.count - 1) / 2) * 76;
        if (!TP.reduced()) {
          scene.tweens.add({
            targets: cardObj.container,
            x: targetX,
            y: targetY,
            scale: 0.78,
            duration: 240,
            ease: 'Back.easeOut'
          });
        } else {
          cardObj.container.setPosition(targetX, targetY).setScale(0.78);
        }
        cheerBot('Spot on! ' + cardObj.item.label + ' belongs in ' + (binObj.id === 'input' ? 'Inputs!' : 'Outputs!'));
        if (roundProgressText) {
          roundProgressText.setText('Sorted: ' + state.matchedCount + ' / ' + state.totalCount);
        }
        notifyHeader();
        if (state.matchedCount >= state.totalCount) {
          var earned = roundStars();
          scene.time.delayedCall(320, function() {
            showRoundCompleteBanner(scene, ROUNDS[roundIdx], earned, 'You know Inputs (Sensing) from Outputs (Acting)!');
          });
        }
        return true;
      } else {
        state.mistakes++;
        state.selectedCardId = null;
        TP.sfx('miss');
        cardObj.bg.setFillStyle(C.jacTint, 1).setStrokeStyle(4, C.jac);
        binObj.bg.setStrokeStyle(5, C.jac);
        cheerBot('Almost! ' + cardObj.item.hint);
        wrongNudge('Almost there! ' + cardObj.item.label + ' belongs in the other box. ' + cardObj.item.hint,
            'Tap the card again, then tap the other box.');
        if (!TP.reduced()) {
          scene.tweens.add({targets: cardObj.container, x: cardObj.homeX, y: cardObj.homeY, duration: 240, ease: 'Back.easeOut'});
        } else {
          cardObj.container.setPosition(cardObj.homeX, cardObj.homeY);
        }
        scene.time.delayedCall(550, function() {
          if (!cardObj.matched) cardObj.bg.setFillStyle(C.paper1, 1).setStrokeStyle(3, cardObj.item.color || C.ink);
          binObj.bg.setStrokeStyle(4, binObj.def.color);
        });
        notifyHeader();
        return false;
      }
    }

    function buildMatchRound(scene, round) {
      var items = round.items;
      // Deterministic non-trivial shuffle for target slots so items don't sit directly across
      var order = [2, 0, 3, 1];
      var cardW = 360;
      var cardH = 118;
      var slotW = 560;
      var slotH = 118;
      var startY = 214;
      var rowGap = 126;
      var pieceX = 230;
      var clueX = 980;

      order.forEach(function(itemIdx, rowIdx) {
        var it = items[itemIdx];
        var sx = clueX;
        var sy = startY + rowIdx * rowGap;
        var bg = scene.add.rectangle(sx, sy, slotW, slotH, C.paper1, 1).setStrokeStyle(4, C.ink);
        bg.setInteractive({useHandCursor: true});
        var notch = scene.add.circle(sx - slotW / 2, sy, 16, C.paper2).setStrokeStyle(3, C.ink);
        var sceneHost = scene.add.container(sx - slotW / 2 + 62, sy);
        drawClueScene(scene, sceneHost, it.scene, 0, 0);
        var title = scene.add.text(sx - slotW / 2 + 124, sy - 16, it.targetLabel, {
          fontFamily: FONTS.display, fontSize: '24px', fontStyle: '800', color: CSS.ink
        }).setOrigin(0, 0.5);
        var sub = scene.add.text(sx - slotW / 2 + 124, sy + 18, it.targetSub || '', {
          fontFamily: FONTS.text, fontSize: '18px', fontStyle: '700', color: CSS.ink2
        }).setOrigin(0, 0.5);
        var snapZone = scene.add.rectangle(sx + slotW / 2 - 78, sy, 132, 96, C.paper2, 0.95).setStrokeStyle(3, C.ink3);
        roundLayer.add([bg, notch, sceneHost, title, sub, snapZone]);

        var slotObj = {
          id: it.id,
          matchKey: it.id,
          label: it.targetLabel,
          x: sx,
          y: sy,
          w: slotW,
          h: slotH,
          snapX: sx + slotW / 2 - 92,
          snapY: sy,
          bg: bg,
          filled: false
        };
        bg.on('pointerdown', function() {
          if (state.selectedCardId) {
            var chosen = cards.find(function(c) { return c.id === state.selectedCardId; });
            if (chosen) tryMatch(chosen, slotObj);
          }
        });
        slots.push(slotObj);
      });

      // Draggable/tappable cards on left
      items.forEach(function(it, idx) {
        var cx = pieceX;
        var cy = startY + idx * rowGap;
        var container = scene.add.container(cx, cy).setDepth(30);
        var bg = scene.add.rectangle(0, 0, cardW, cardH, C.paper1, 1).setStrokeStyle(4, it.color || C.ember);
        var tab = scene.add.circle(cardW / 2, 0, 16, it.color || C.ember).setStrokeStyle(3, C.ink);
        container.add([bg, tab]);
        var art = addArt(scene, container, it, -cardW / 2 + 62, 0, 88);

        var lbl = scene.add.text(-cardW / 2 + 118, 0, it.label, {
          fontFamily: FONTS.display, fontSize: '24px', fontStyle: '800', color: CSS.ink
        }).setOrigin(0, 0.5);
        container.add(lbl);

        container.setSize(cardW, cardH);
        container.setInteractive({useHandCursor: true, draggable: true});
        scene.input.setDraggable(container);
        roundLayer.add(container);

        var cardObj = {
          id: it.id,
          matchKey: it.id,
          item: it,
          container: container,
          bg: bg,
          art: art && art.setDisplaySize ? art : null,
          homeX: cx,
          homeY: cy,
          w: cardW,
          h: cardH,
          matched: false
        };

        container.on('pointerdown', function() {
          if (cardObj.matched) return;
          TP.sfx('click');
          cards.forEach(function(c) {
            if (!c.matched) c.bg.setFillStyle(C.paper1, 1).setStrokeStyle(3, c.item.color || C.ember);
          });
          state.selectedCardId = cardObj.id;
          bg.setFillStyle(C.sunTint, 1).setStrokeStyle(5, C.ember);
          container.setDepth(50);
          if (!TP.reduced()) scene.tweens.add({targets: container, y: cy - 10, duration: 120, yoyo: true});
          cheerBot('Now tap or drop "' + it.label + '" onto its matching clue!');
        });

        container.on('drag', function(pointer, dragX, dragY) {
          if (cardObj.matched) return;
          container.x = dragX;
          container.y = dragY;
        });

        container.on('dragend', function() {
          if (cardObj.matched) return;
          var hit = null;
          for (var s = 0; s < slots.length; s++) {
            var sl = slots[s];
            if (!sl.filled && Math.abs(container.x - sl.x) < sl.w / 2 + 30 && Math.abs(container.y - sl.y) < sl.h / 2 + 20) {
              hit = sl;
              break;
            }
          }
          if (hit) {
            tryMatch(cardObj, hit);
          } else if (Math.hypot(container.x - cardObj.homeX, container.y - cardObj.homeY) > 14) {
            scene.tweens.add({targets: container, x: cardObj.homeX, y: cardObj.homeY, duration: 200, ease: 'Quad.easeOut'});
          }
        });

        cards.push(cardObj);
      });
    }

    function buildSortRound(scene, round) {
      var bins = [];
      round.bins.forEach(function(b, idx) {
        var bx = idx === 0 ? 370 : 996;
        var by = 528;
        var bw = 540;
        var bh = 310;
        var bg = scene.add.rectangle(bx, by, bw, bh, b.bg, 0.92).setStrokeStyle(4, b.color);
        bg.setInteractive({useHandCursor: true});
        var hdr = scene.add.rectangle(bx, by - bh / 2 + 28, bw, 56, b.color, 1);
        var title = scene.add.text(bx, by - bh / 2 + 20, b.title, {
          fontFamily: FONTS.display, fontSize: '22px', fontStyle: '800', color: CSS.paper1
        }).setOrigin(0.5);
        var sub = scene.add.text(bx, by - bh / 2 + 44, b.sub, {
          fontFamily: FONTS.text, fontSize: '14px', fontStyle: '700', color: CSS.paper1
        }).setOrigin(0.5);
        roundLayer.add([bg, hdr, title, sub]);
        var binObj = {id: b.id, def: b, x: bx, y: by, w: bw, h: bh, bg: bg, count: 0};
        bg.on('pointerdown', function() {
          if (state.selectedCardId) {
            var chosen = cards.find(function(c) { return c.id === state.selectedCardId; });
            if (chosen) trySort(chosen, binObj);
          }
        });
        bins.push(binObj);
        slots.push(binObj);
      });

      // 6 cards in a neat top tray (2 rows x 3 cols)
      var cardW = 240;
      var cardH = 74;
      round.items.forEach(function(it, idx) {
        var col = idx % 3;
        var row = Math.floor(idx / 3);
        var cx = 403 + col * 280;
        var cy = 224 + row * 88;
        var container = scene.add.container(cx, cy).setDepth(30);
        var bg = scene.add.rectangle(0, 0, cardW, cardH, C.paper1, 1).setStrokeStyle(3, it.color || C.ink);
        container.add(bg);
        addArt(scene, container, it, -cardW / 2 + 40, 0, 52);
        container.add(scene.add.text(-cardW / 2 + 74, 0, it.label, {
          fontFamily: FONTS.display, fontSize: '18px', fontStyle: '800', color: CSS.ink
        }).setOrigin(0, 0.5));
        container.setSize(cardW, cardH);
        container.setInteractive({useHandCursor: true, draggable: true});
        scene.input.setDraggable(container);
        roundLayer.add(container);

        var cardObj = {id: it.id, matchKey: it.bin, item: it, container: container, bg: bg, homeX: cx, homeY: cy, matched: false};
        container.on('pointerdown', function() {
          if (cardObj.matched) return;
          TP.sfx('click');
          cards.forEach(function(c) { if (!c.matched) c.bg.setFillStyle(C.paper1, 1).setStrokeStyle(3, c.item.color || C.ink); });
          state.selectedCardId = cardObj.id;
          bg.setFillStyle(C.sunTint, 1).setStrokeStyle(5, C.ember);
          container.setDepth(50);
          cheerBot('Is "' + it.label + '" an Input (Sensing) or an Output (Acting)?');
        });
        container.on('drag', function(p, dx, dy) {
          if (cardObj.matched) return;
          container.x = dx; container.y = dy;
        });
        container.on('dragend', function() {
          if (cardObj.matched) return;
          var hit = null;
          for (var b = 0; b < bins.length; b++) {
            var bn = bins[b];
            if (Math.abs(container.x - bn.x) < bn.w / 2 && Math.abs(container.y - bn.y) < bn.h / 2) {
              hit = bn; break;
            }
          }
          if (hit) trySort(cardObj, hit);
          else if (Math.hypot(container.x - cardObj.homeX, container.y - cardObj.homeY) > 12) {
            scene.tweens.add({targets: container, x: cardObj.homeX, y: cardObj.homeY, duration: 200, ease: 'Quad.easeOut'});
          }
        });
        cards.push(cardObj);
      });
    }

    function buildSpeedRound(scene, round) {
      state.speedIdx = 0;
      state.speedScore = 0;
      state.speedTimeLeft = round.durationSec || 45;
      state.speedActive = true;
      state.totalCount = round.questions.length;
      state.matchedCount = 0;

      var panel = scene.add.rectangle(W / 2, 430, 960, 440, C.paper1, 1).setStrokeStyle(4, C.sun);
      var timerBg = scene.add.rectangle(W / 2, 246, 220, 48, C.ink, 1).setStrokeStyle(3, C.sun);
      speedTimerText = scene.add.text(W / 2, 246, '⏱ 45s · Score 0', {
        fontFamily: FONTS.display, fontSize: '21px', fontStyle: '800', color: CSS.sun
      }).setOrigin(0.5);
      var qText = scene.add.text(W / 2, 326, '', {
        fontFamily: FONTS.display, fontSize: '28px', fontStyle: '800', color: CSS.ink,
        wordWrap: {width: 860}, align: 'center'
      }).setOrigin(0.5);
      roundLayer.add([panel, timerBg, speedTimerText, qText]);

      var btnGroup = [];
      function finishSpeed() {
        if (!state.speedActive) return;
        state.speedActive = false;
        if (speedTimerEvent) { speedTimerEvent.remove(false); speedTimerEvent = null; }
        var earned = roundStars();
        showRoundCompleteBanner(scene, round, earned, 'Speed round: ' + state.speedScore + ' / ' + round.questions.length + ' right!');
      }

      function paintQuestion() {
        btnGroup.forEach(function(o) { o.destroy(); });
        btnGroup = [];
        slots = [];
        if (state.speedIdx >= round.questions.length) {
          finishSpeed();
          return;
        }
        var item = round.questions[state.speedIdx];
        qText.setText('Q' + (state.speedIdx + 1) + ' of ' + round.questions.length + ': ' + item.q);
        var count = item.choices.length;
        var bw = count === 2 ? 360 : 270;
        var gap = 28;
        var totalW = count * bw + (count - 1) * gap;
        var startX = W / 2 - totalW / 2 + bw / 2;

        item.choices.forEach(function(label, cIdx) {
          var bx = startX + cIdx * (bw + gap);
          var by = 468;
          var bg = scene.add.rectangle(bx, by, bw, 84, C.paper0, 1).setStrokeStyle(3, C.ink);
          bg.setInteractive({useHandCursor: true});
          var txt = scene.add.text(bx, by, label, {
            fontFamily: FONTS.display, fontSize: '21px', fontStyle: '800', color: CSS.ink,
            wordWrap: {width: bw - 24}, align: 'center'
          }).setOrigin(0.5);
          roundLayer.add([bg, txt]);
          btnGroup.push(bg, txt);

          var choiceObj = {
            index: cIdx,
            isAnswer: cIdx === item.answer,
            trigger: function() {
              if (!state.speedActive) return;
              if (cIdx === item.answer) {
                state.speedScore++;
                state.matchedCount++;
                TP.sfx('pop');
                bg.setFillStyle(C.fynTint, 1).setStrokeStyle(4, C.fyn);
                burstStars(scene, bx, by, C.fyn);
                cheerBot('Zoom! +1 bonus point!');
                state.speedIdx++;
                if (roundProgressText) roundProgressText.setText('Right: ' + state.speedScore + ' / ' + round.questions.length);
                speedTimerText.setText('⏱ ' + Math.ceil(state.speedTimeLeft) + 's · Score ' + state.speedScore);
                notifyHeader();
                scene.time.delayedCall(220, paintQuestion);
              } else {
                state.mistakes++;
                TP.sfx('miss');
                bg.setFillStyle(C.jacTint, 1).setStrokeStyle(4, C.jac);
                cheerBot('Try again! ' + item.hint);
                wrongNudge('Not quite! ' + item.hint, 'Tap another answer before the clock runs out.');
                notifyHeader();
              }
            }
          };
          bg.on('pointerdown', choiceObj.trigger);
          slots.push(choiceObj);
        });
      }

      speedTimerEvent = scene.time.addEvent({
        delay: 250,
        loop: true,
        callback: function() {
          if (!state.speedActive) return;
          state.speedTimeLeft = Math.max(0, state.speedTimeLeft - 0.25);
          if (speedTimerText) {
            speedTimerText.setText('⏱ ' + Math.ceil(state.speedTimeLeft) + 's · Score ' + state.speedScore);
          }
          if (state.speedTimeLeft <= 0) {
            finishSpeed();
          }
        }
      });

      paintQuestion();
    }

    function buildRound(idx) {
      if (!sceneRef) return;
      if (root.ThinkaTutorial && root.ThinkaTutorial.cancelAutoAdvance) {
        root.ThinkaTutorial.cancelAutoAdvance();
        root.ThinkaTutorial.clearRunHighlights();
      }
      roundIdx = Math.max(0, Math.min(ROUNDS.length - 1, idx));
      var round = ROUNDS[roundIdx];
      clearRound();
      state.roundIdx = roundIdx;
      state.roundId = round.id;
      state.matchedCount = 0;
      state.mistakes = 0;
      state.totalCount = round.mode === 'speed' ? round.questions.length : round.items.length;

      if (headerBadge) headerBadge.setText(round.title);
      if (roundProgressText) {
        roundProgressText.setText((round.mode === 'sort' ? 'Sorted: 0 / ' : (round.mode === 'speed' ? 'Right: 0 / ' : 'Matched: 0 / ')) + state.totalCount);
      }
      cheerBot(round.mission[1]);

      if (round.mode === 'match') {
        buildMatchRound(sceneRef, round);
      } else if (round.mode === 'sort') {
        buildSortRound(sceneRef, round);
      } else {
        buildSpeedRound(sceneRef, round);
      }
      notifyHeader();
    }

    // Page rect of a game-space box centred on (x, y), for the tutorial coach.
    function pageRect(x, y, w, h) {
      var a = TP.toPage && TP.toPage(handle, x - w / 2, y - h / 2);
      var b = TP.toPage && TP.toPage(handle, x + w / 2, y + h / 2);
      if (!a || !b) return null;
      return {left: a.x, top: a.y, width: b.x - a.x, height: b.y - a.y};
    }

    var api = {
      getState: getState,
      /** Pieces and clues of a match round with their page rects (tutorial coach, tests). */
      tutorialView: function() {
        return {
          roundIdx: state.roundIdx,
          mode: ROUNDS[roundIdx].mode,
          selected: state.selectedCardId,
          cards: cards.map(function(c) {
            return {id: c.id, label: c.item.label, matched: !!c.matched,
              rect: c.w ? pageRect(c.container.x, c.container.y, c.w, c.h) : null};
          }),
          slots: slots.map(function(sl) {
            return {id: sl.id, label: sl.label, filled: !!sl.filled,
              rect: sl.w ? pageRect(sl.x, sl.y, sl.w, sl.h) : null};
          })
        };
      },
      selectRound: function(idx) { buildRound(idx); },
      solveNext: function() {
        var round = ROUNDS[roundIdx];
        if (!round) return false;
        if (round.mode === 'speed') {
          var ans = slots.find(function(s) { return s.isAnswer; });
          if (ans) { ans.trigger(); return true; }
          return false;
        }
        var nextCard = cards.find(function(c) { return !c.matched; });
        if (!nextCard) return false;
        if (round.mode === 'match') {
          var slot = slots.find(function(s) { return s.matchKey === nextCard.matchKey && !s.filled; });
          return slot ? tryMatch(nextCard, slot) : false;
        } else {
          var bin = slots.find(function(b) { return b.id === nextCard.item.bin; });
          return bin ? trySort(nextCard, bin) : false;
        }
      },
      completeRound: function() {
        var guard = 0;
        while (guard++ < 12 && state.matchedCount < state.totalCount) {
          if (!api.solveNext()) break;
        }
      },
      triggerWrong: function() {
        var round = ROUNDS[roundIdx];
        if (!round) return false;
        if (round.mode === 'speed') {
          var bad = slots.find(function(s) { return !s.isAnswer; });
          if (bad) { bad.trigger(); return true; }
          return false;
        }
        var nextCard = cards.find(function(c) { return !c.matched; });
        if (!nextCard) return false;
        if (round.mode === 'match') {
          var wrongSlot = slots.find(function(s) { return s.matchKey !== nextCard.matchKey && !s.filled; });
          return wrongSlot ? tryMatch(nextCard, wrongSlot) : false;
        } else {
          var wrongBin = slots.find(function(b) { return b.id !== nextCard.item.bin; });
          return wrongBin ? trySort(nextCard, wrongBin) : false;
        }
      },
      destroy: function() {
        clearRound();
        if (handle) { handle.destroy(); handle = null; }
      }
    };

    TP.load(function(Phaser) {
      var sceneConfig = {
        key: 'ThinkaPuzzleScene',
        preload: function() {
          this.load.image('thinka-bot', 'thinka-art/bot/thinka-bot.png');
          this.load.image('part-camera', 'thinka-art/g1w1/part-camera.png');
          this.load.image('part-mic', 'thinka-art/g1w1/part-mic.png');
          this.load.image('part-keyboard', 'thinka-art/g1w1/part-keyboard.png');
          this.load.image('part-speaker', 'thinka-art/g1w1/part-speaker.png');
          this.load.image('pz-lion', 'thinka-art/puzzle/lion.png');
          this.load.image('pz-penguin', 'thinka-art/puzzle/penguin.png');
          this.load.image('pz-pangolin', 'thinka-art/puzzle/pangolin.png');
          this.load.image('pz-ostrich', 'thinka-art/puzzle/ostrich.png');
          this.load.image('pz-sensor', 'thinka-art/puzzle/sensor.png');
          this.load.image('pz-motor', 'thinka-art/puzzle/motor.png');
          this.load.image('pz-battery', 'thinka-art/puzzle/battery.png');
          this.load.image('pz-screen', 'thinka-art/puzzle/screen.png');
        },
        create: function() {
          sceneRef = this;
          // Warm Signal & Paper background with subtle craft dots
          this.add.rectangle(W / 2, H / 2, W, H, C.paper0, 1);
          var dots = this.add.graphics();
          dots.fillStyle(C.paper3, 0.55);
          for (var gx = 36; gx < W; gx += 48) {
            for (var gy = 36; gy < H; gy += 48) {
              dots.fillCircle(gx, gy, 2.2);
            }
          }

          // Top Thinka Bot coach bar
          this.add.rectangle(W / 2, 70, W - 36, 96, C.paper1, 1).setStrokeStyle(3, C.ink);
          if (this.textures.exists('thinka-bot')) {
            botImg = this.add.image(78, 70, 'thinka-bot').setDisplaySize(78, 78).setDepth(10);
          } else {
            botImg = this.add.circle(78, 70, 32, C.tide).setStrokeStyle(3, C.ink).setDepth(10);
          }

          headerBadge = this.add.text(132, 52, ROUNDS[0].title, {
            fontFamily: FONTS.display, fontSize: '22px', fontStyle: '800', color: CSS.ink
          }).setOrigin(0, 0.5);

          botSpeech = this.add.text(132, 84, ROUNDS[0].prompt, {
            fontFamily: FONTS.text, fontSize: '18px', fontStyle: '700', color: CSS.ink2,
            wordWrap: {width: 860}
          }).setOrigin(0, 0.5);

          this.add.rectangle(1228, 70, 200, 64, C.paper2, 1).setStrokeStyle(3, C.ink);
          roundProgressText = this.add.text(1228, 56, 'Matched: 0 / 4', {
            fontFamily: FONTS.display, fontSize: '16px', fontStyle: '800', color: CSS.ink
          }).setOrigin(0.5);
          starsText = this.add.text(1228, 84, '★ ' + progress.stars, {
            fontFamily: FONTS.display, fontSize: '18px', fontStyle: '800', color: CSS.ember
          }).setOrigin(0.5);

          roundLayer = this.add.container(0, 0);
          ready = true;
          buildRound(opts.startRound || 0);
        }
      };

      handle = TP.mount(hostEl, {
        width: W,
        height: H,
        backgroundColor: CSS.paper0,
        scene: sceneConfig
      });
      if (!handle && opts.onFail) {
        opts.onFail('mount-failed');
      }
    }, function(reason) {
      if (opts.onFail) opts.onFail(reason);
    });

    root.ThinkaPuzzlePhaser.current = api;
    return api;
  }

  /**
   * Build the full 1366x768 zero-scroll page shell on puzzle.html and mount
   * the 5-round Phaser 3 warm-up. Returns true if mounted, false to fall back
   * to Classic Blockly Puzzle (?phaser=0).
   */
  function bootPage(fallbackFn) {
    var search = String((root.location && root.location.search) || '');
    if (/[?&]phaser=0/.test(search)) {
      return false;
    }
    var session = root.ThinkaClass && root.ThinkaClass.session;
    var playerChip = session && session.name
      ? '<span style="background:#3A2F5E;color:#FFC233;padding:5px 12px;border-radius:999px;font-weight:800;font-size:13px;">' + esc(session.name) + '</span>'
      : '';

    document.documentElement.style.cssText = 'height:100%;overflow:hidden;';
    document.body.style.cssText = 'margin:0;height:100%;overflow:hidden;background:#FBF6EC;display:flex;flex-direction:column;font-family:"Bricolage Grotesque","Andika",system-ui,sans-serif;';

    var roundBtns = ROUNDS.map(function(r, idx) {
      return '<button type="button" data-puz-round="' + idx + '" style="min-height:36px;padding:4px 10px;border-radius:12px;border:2px solid #241C35;background:#FFFFFF;color:#241C35;font-weight:800;font-size:13px;cursor:pointer;white-space:nowrap;">' +
        r.num + '. ' + esc(r.shortTitle) + '</button>';
    }).join('');

    document.body.innerHTML =
      '<header style="height:56px;min-height:56px;display:flex;align-items:center;justify-content:space-between;padding:0 12px;background:#FFF8E8;border-bottom:3px solid #241C35;color:#241C35;box-sizing:border-box;gap:8px;overflow:hidden;">' +
        '<div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">' +
          '<a href="games.html" style="color:#241C35;text-decoration:none;font-weight:800;font-size:14px;padding:7px 12px;border-radius:12px;background:#FFC233;border:2px solid #241C35;">← Games</a>' +
          '<strong style="font-size:18px;color:#241C35;">Puzzle Warm-Up</strong>' +
          playerChip +
        '</div>' +
        '<nav id="puzzleRoundNav" style="display:flex;align-items:center;gap:6px;flex-wrap:nowrap;min-width:0;">' + roundBtns + '</nav>' +
        '<button type="button" id="pzHintBtn" style="flex-shrink:0;min-height:38px;padding:4px 14px;border-radius:12px;border:2px solid #241C35;background:#FFF3CC;color:#241C35;font-weight:800;font-size:15px;cursor:pointer;">Hint</button>' +
      '</header>' +
      '<div id="pzMissionBar" style="flex:0 0 auto;display:flex;align-items:center;padding:4px 16px 0;box-sizing:border-box;"></div>' +
      '<main id="puzzlePhaserStage" style="flex:1;min-height:0;width:100%;position:relative;overflow:hidden;"></main>';

    var host = document.getElementById('puzzlePhaserStage');
    function paintNav(st) {
      var btns = document.querySelectorAll('[data-puz-round]');
      btns.forEach(function(btn) {
        var idx = Number(btn.getAttribute('data-puz-round'));
        var r = ROUNDS[idx];
        var done = st && st.completedMap && st.completedMap[r.id];
        var active = st && st.roundIdx === idx;
        btn.style.background = active ? '#FF5A1F' : (done ? '#1FA463' : '#FFFFFF');
        btn.style.color = active || done ? '#FFFFFF' : '#241C35';
        btn.style.borderColor = '#241C35';
        btn.textContent = r.num + '. ' + r.shortTitle + (done ? ' ★' : '');
      });
      // One-line mission for the round (Cycle 6).
      var round = ROUNDS[st && st.roundIdx != null ? st.roundIdx : 0];
      if (round && root.ThinkaTutorial && root.ThinkaTutorial.missionLine) {
        var line = root.ThinkaTutorial.missionLine(round.mission[0], round.mission[1], {into: '#pzMissionBar', id: 'puzzle'});
        if (line) line.style.margin = '0';
      }
    }

    var inst = mount(host, {
      onStateChange: paintNav,
      onFail: function() {
        document.documentElement.style.cssText = '';
        document.body.style.cssText = '';
        if (typeof fallbackFn === 'function') fallbackFn();
      }
    });

    document.querySelectorAll('[data-puz-round]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        if (inst) inst.selectRound(Number(btn.getAttribute('data-puz-round')));
      });
    });
    if (inst) mountRoundOneCoach(inst);
    // Three-step hints (Cycle 5): a question, the idea, then one match to
    // start with. Never every answer.
    if (inst && root.ThinkaTutorial && root.ThinkaTutorial.hintButton) {
      var roundNow = function() {
        try { var v = inst.tutorialView(); return v ? v.roundIdx : 0; } catch (e) { return 0; }
      };
      root.ThinkaTutorial.hintButton({button: '#pzHintBtn',
        level: function() { return roundNow() + 1; },
        hints: function() { return ROUNDS[roundNow()].hints; }});
      // "?" Show me how again (Cycle 6): the round's tutorial or New rule! card again.
      if (root.ThinkaTutorial.helpButton) {
        root.ThinkaTutorial.helpButton({near: '#pzHintBtn',
          level: function() { return roundNow() + 1; },
          howTo: {title: 'How to play Puzzle Warm-Up', steps: [
            {icon: '👆', text: 'Tap a piece to pick it up.'},
            {icon: '🧩', text: 'Tap the clue it matches (or drag it there).'},
            {icon: '⭐', text: 'Match them all to win the round!'}
          ]}});
      }
    }

    return true;
  }

  /**
   * Round 1 coach: tap the Lion, tap its clue, then match the other three
   * animals the same way. Every match is checked at once, so no Run step.
   */
  function mountRoundOneCoach(inst) {
    var TT = root.ThinkaTutorial;
    if (!TT || !inst || !inst.tutorialView) return null;
    function view() {
      try { return inst.tutorialView(); } catch (e) { return null; }
    }
    function card(id) {
      var v = view();
      return v ? v.cards.filter(function(c) { return c.id === id; })[0] : null;
    }
    function slot(id) {
      var v = view();
      return v ? v.slots.filter(function(sl) { return sl.id === id; })[0] : null;
    }
    function first() {
      var v = view();
      return v && v.cards.length ? v.cards[0] : null;
    }
    function matched(id) { var c = card(id); return !!(c && c.matched); }
    // The next thing to tap: the chosen piece's clue, or the next piece.
    function nextTarget() {
      var v = view();
      if (!v) return null;
      if (v.selected) {
        var sl = slot(v.selected);
        if (sl && !sl.filled) return sl.rect;
      }
      var c = v.cards.filter(function(x) { return !x.matched; })[0];
      return c ? c.rect : null;
    }
    // A see-through box over the two sort boxes, so the "New rule!" card
    // can spotlight them (they are drawn on the canvas).
    var spot = document.getElementById('pzSpot');
    if (!spot) {
      spot = document.createElement('div');
      spot.id = 'pzSpot';
      spot.setAttribute('aria-hidden', 'true');
      spot.style.cssText = 'position:fixed;pointer-events:none;border-radius:16px;z-index:5;';
      document.body.appendChild(spot);
    }
    function sortBoxes() {
      var v = view();
      if (!v || v.mode !== 'sort') { spot.style.display = 'none'; return []; }
      var rs = v.slots.map(function(sl) { return sl.rect; }).filter(Boolean);
      if (!rs.length) return [];
      var l = Math.min.apply(null, rs.map(function(r) { return r.left; }));
      var t = Math.min.apply(null, rs.map(function(r) { return r.top; }));
      var r = Math.max.apply(null, rs.map(function(q) { return q.left + q.width; }));
      var b = Math.max.apply(null, rs.map(function(q) { return q.top + q.height; }));
      spot.style.display = 'block';
      spot.style.left = Math.round(l) + 'px';
      spot.style.top = Math.round(t) + 'px';
      spot.style.width = Math.round(r - l) + 'px';
      spot.style.height = Math.round(b - t) + 'px';
      return [spot];
    }
    var PUZZLE_MECHANICS = {
      4: {badge: 'New rule!', icon: 'sort', title: 'Sort into two boxes',
          diagram: [{i: 'eye'}, {b: 'Inputs', c: '#3FA9F5'}, 'bring things IN', '+', {i: 'sun'}, {b: 'Outputs', c: '#1FA463'}, 'send things OUT'],
          target: sortBoxes, tip: 'Tap a card, then tap its box!'},
      5: {badge: 'New rule!', icon: 'clock', title: 'Beat the clock',
          diagram: [{i: 'clock'}, '45 seconds', '→', 'tap the right answer', '= more stars'], target: null}
    };
    return TT.mount({
      id: 'puzzle',
      title: 'Round 1 tutorial',
      // Direct mode (Cycle 11): the bubble sits under the board, so Thinka
      // Bot's goal line at the top stays readable.
      stageBarAt: 'bottom',
      panel: 'body',
      before: '#puzzlePhaserStage',
      stripClass: 'tt-coach--bar',
      run: false,
      // Guided flow: goal line, "New rule!" cards, nudges, win card.
      level: function() { var v = view(); return v ? v.roundIdx + 1 : null; },
      goalPreview: {icon: 'star', text: 'Goal: Match each animal to its clue'},
      mechanics: PUZZLE_MECHANICS,
      stage: '#puzzlePhaserStage',
      levelNav: '#puzzleRoundNav',
      active: function() {
        var v = view();
        return !!(v && v.roundIdx === 0 && v.mode === 'match' && v.cards.length);
      },
      steps: [
        {
          say: function() { var c = first(); return 'Tap the ' + (c ? c.label : 'first') + ' piece to pick it up.'; },
          cue: function() { var c = first(); return 'Pick up the ' + (c ? c.label : 'first piece'); },
          target: function() { var c = first(); return c && !c.matched ? c.rect : null; },
          done: function() { var c = first(); var v = view(); return !!(c && (c.matched || (v && v.selected === c.id))); }
        },
        {
          say: function() {
            var c = first();
            var sl = c ? slot(c.id) : null;
            return 'Now tap its clue: “' + (sl ? sl.label : '') + '”.';
          },
          cue: 'Now tap its clue',
          target: function() { var c = first(); var sl = c ? slot(c.id) : null; return sl ? sl.rect : null; },
          done: function() { var c = first(); return !!(c && matched(c.id)); }
        },
        {
          say: 'Your turn! Match the other animals the same way: tap a piece, then its clue.',
          cue: 'Your turn! Match the rest',
          target: nextTarget,
          done: function() { var v = view(); return !!(v && v.cards.length && v.cards.every(function(c) { return c.matched; })); }
        }
      ],
      next: {target: '[data-puz-round="1"]', say: '🎉 You did it! Every animal found its clue. Tap Round 2 when you are ready.'},
      signature: function() {
        var v = view();
        return v ? v.roundIdx + ':' + v.cards.filter(function(c) { return c.matched; }).length : '';
      }
    });
  }

  root.ThinkaPuzzlePhaser = {
    mount: mount,
    bootPage: bootPage,
    ROUNDS: ROUNDS,
    current: null
  };
  root['ThinkaPuzzlePhaser'] = root.ThinkaPuzzlePhaser;
})(typeof window !== 'undefined' ? window : this);
