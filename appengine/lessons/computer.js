/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Week 1 — Knowing Your Computer. The Workshop.
 * Hands-on explainer, then a 10-round Workshop Hunt on a cut-paper laptop.
 */
(function(root) {
  function cap(band, young, mid, older) {
    if (band === 'senior') {
      return older;
    }
    if (band === 'intermediate') {
      return mid;
    }
    return young;
  }

  function sfx(name) {
    if (root.ThinkaSfx) {
      ThinkaSfx.play(name);
    }
  }

  function bump(ctx, text) {
    ctx.recordAttempt(false);
    ctx.hint(text || 'Try again');
    ctx.setFace('bump');
    sfx('bonk');
    root.setTimeout(function() {
      ctx.setFace('encourage');
    }, 600);
  }

  function okFace(ctx, pose) {
    ctx.setFace(pose || 'cheer');
    sfx('snap');
  }

  var PARTS = [
    {id: 'webcam', young: 'Camera', mid: 'Webcam', job: 'Sees you'},
    {id: 'screen', young: 'Screen', mid: 'Screen', job: 'Shows pictures'},
    {id: 'speaker', young: 'Speaker', mid: 'Speaker', job: 'Plays sound'},
    {id: 'keyboard', young: 'Keys', mid: 'Keyboard', job: 'You press these'},
    {id: 'trackpad', young: 'Pad', mid: 'Trackpad', job: 'Moves the pointer'},
    {id: 'power', young: 'Power', mid: 'Power button', job: 'Wakes the laptop'},
    {id: 'charger', young: 'Charger', mid: 'Charger port', job: 'Feeds power'},
    {id: 'usb', young: 'USB', mid: 'USB port', job: 'Plugs in extras'},
    {id: 'jack', young: 'Headphones', mid: 'Headphone jack', job: 'Private sound'},
    {id: 'vents', young: 'Vents', mid: 'Vents', job: 'Lets heat out'},
    {id: 'lid', young: 'Lid', mid: 'Lid', job: 'Opens the laptop'}
  ];

  function partById(id) {
    var i;
    for (i = 0; i < PARTS.length; i++) {
      if (PARTS[i].id === id) {
        return PARTS[i];
      }
    }
    return PARTS[1];
  }

  function labelOf(part, band) {
    return band === 'foundation' ? part.young : part.mid;
  }

  function laptopSvg(opts) {
    opts = opts || {};
    var lid = opts.lid == null ? 1 : opts.lid;
    var open = Math.max(0.12, Math.min(1, lid));
    var hinge = 318;
    var lidH = 56 + open * 230;
    var lidTop = hinge - lidH;
    var screenY = lidTop + 28;
    var screenH = Math.max(28, lidH - 52);
    var portsOpen = open >= 0.92;
    return '<svg class="ws-laptop" viewBox="0 0 1040 620" role="img" aria-label="Laptop">' +
      '<rect x="40" y="548" width="900" height="48" rx="10" fill="var(--paper-3)" stroke="var(--ink)" stroke-width="4"/>' +
      '<g class="ws-lid-group">' +
        '<rect x="168" y="' + lidTop + '" width="644" height="' + lidH + '" rx="18" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="5"/>' +
        '<g class="ws-hot ws-webcam" data-part="webcam">' +
          '<rect x="454" y="' + (lidTop + 4) + '" width="72" height="28" rx="10" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="3"/>' +
          '<circle cx="490" cy="' + (lidTop + 18) + '" r="10" fill="var(--ink)" stroke="var(--ember)" stroke-width="3"/>' +
          '<circle cx="494" cy="' + (lidTop + 15) + '" r="3" fill="var(--paper-1)"/>' +
        '</g>' +
        '<rect class="ws-hot" data-part="screen" x="196" y="' + screenY + '" width="588" height="' + screenH + '" rx="8" fill="var(--sky-tint)" stroke="var(--ink)" stroke-width="4"/>' +
        '<g class="ws-screen-art" pointer-events="none">' +
          '<rect x="230" y="' + (screenY + 18) + '" width="160" height="18" rx="6" fill="var(--ember)" opacity="' + (0.25 + open * 0.75) + '"/>' +
          '<rect x="230" y="' + (screenY + 46) + '" width="240" height="12" rx="4" fill="var(--ink-3)" opacity="' + open + '"/>' +
          '<circle cx="690" cy="' + (screenY + Math.min(90, screenH - 24)) + '" r="22" fill="var(--sun)" opacity="' + open + '"/>' +
        '</g>' +
        '<rect class="ws-hot" data-part="speaker" x="214" y="' + (hinge - 28) + '" width="70" height="10" rx="4" fill="var(--paper-2)" stroke="var(--ink)" stroke-width="2"/>' +
        '<rect class="ws-hot" data-part="speaker" x="696" y="' + (hinge - 28) + '" width="70" height="10" rx="4" fill="var(--paper-2)" stroke="var(--ink)" stroke-width="2"/>' +
      '</g>' +
      '<rect x="120" y="318" width="740" height="214" rx="20" fill="var(--paper-2)" stroke="var(--ink)" stroke-width="5"/>' +
      keysHtml() +
      '<rect class="ws-hot" data-part="trackpad" x="392" y="430" width="196" height="78" rx="12" fill="var(--sun-tint)" stroke="var(--ink)" stroke-width="4"/>' +
      '<circle class="ws-hot" data-part="power" cx="812" cy="348" r="20" fill="var(--ember)" stroke="var(--ink)" stroke-width="4"/>' +
      '<rect class="ws-hot" data-part="usb" x="118" y="384" width="42" height="20" rx="4" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="3"/>' +
      '<rect class="ws-hot" data-part="usb" x="118" y="412" width="42" height="20" rx="4" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="3"/>' +
      '<circle class="ws-hot" data-part="jack" cx="140" cy="458" r="16" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="4"/>' +
      (portsOpen ? '<g class="ws-hot ws-charger" data-part="charger">' +
        '<rect x="792" y="468" width="52" height="44" rx="8" fill="var(--ember-tint)" stroke="var(--ink)" stroke-width="4"/>' +
        '<rect x="844" y="480" width="62" height="20" rx="5" fill="var(--ember)" stroke="var(--ink)" stroke-width="3"/>' +
        '<rect x="906" y="468" width="34" height="44" rx="8" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="3"/>' +
        '<rect x="940" y="478" width="28" height="24" rx="4" fill="var(--sun)" stroke="var(--ink)" stroke-width="3"/>' +
        '<text x="868" y="458" text-anchor="middle" font-size="16" font-weight="800" fill="var(--ink)">Charger</text>' +
      '</g>' : '') +
      '<g class="ws-hot" data-part="vents">' +
        '<rect x="300" y="512" width="18" height="8" rx="2" fill="var(--ink-3)"/>' +
        '<rect x="326" y="512" width="18" height="8" rx="2" fill="var(--ink-3)"/>' +
        '<rect x="352" y="512" width="18" height="8" rx="2" fill="var(--ink-3)"/>' +
        '<rect x="610" y="512" width="18" height="8" rx="2" fill="var(--ink-3)"/>' +
        '<rect x="636" y="512" width="18" height="8" rx="2" fill="var(--ink-3)"/>' +
        '<rect x="662" y="512" width="18" height="8" rx="2" fill="var(--ink-3)"/>' +
      '</g>' +
      '<path class="ws-hot ws-lid-edge" data-part="lid" d="M168 318 H812" stroke="var(--ink)" stroke-width="10" fill="none"/>' +
      '<path class="ws-signal" d="M300 400 C 360 360, 420 250, 490 180" fill="none" stroke="var(--ember)" stroke-width="5" stroke-linecap="round" opacity="0"/>' +
      '</svg>';
  }

  function keysHtml() {
    var html = '<g class="ws-hot" data-part="keyboard">';
    var row;
    var col;
    var x;
    var y;
    for (row = 0; row < 3; row++) {
      for (col = 0; col < 12; col++) {
        x = 188 + col * 50;
        y = 338 + row * 28;
        html += '<rect x="' + x + '" y="' + y + '" width="42" height="22" rx="4" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="2"/>';
      }
    }
    html += '<rect x="338" y="422" width="304" height="18" rx="4" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="2"/>';
    html += '</g>';
    return html;
  }

  function stageHtml(inner, side) {
    return '<div class="ws-stage">' +
      '<aside class="ws-side ws-side--bot">' + (side && side.bot ? side.bot : '') +
        (side && side.prompt ? '<p class="ws-prompt">' + side.prompt + '</p>' : '') +
      '</aside>' +
      '<div class="ws-bench">' + inner + '</div>' +
      '<aside class="ws-side ws-side--tools"' + (side && side.tools ? '' : ' hidden') + '>' +
        (side && side.tools ? side.tools : '') + '</aside>' +
    '</div>';
  }

  function bindHot(scope, onPart) {
    scope.querySelectorAll('.ws-hot').forEach(function(node) {
      node.addEventListener('click', function(ev) {
        ev.preventDefault();
        onPart(node.getAttribute('data-part'), node);
      });
    });
  }

  function markHot(scope, part, cls) {
    scope.querySelectorAll('.ws-hot').forEach(function(node) {
      node.classList.remove('is-hit', 'is-miss', 'is-want');
    });
    if (!part) {
      return;
    }
    scope.querySelectorAll('.ws-hot[data-part="' + part + '"]').forEach(function(node) {
      node.classList.add(cls);
    });
  }

  function enableDrag(scope, onDrop) {
    var drag = null;
    function down(ev) {
      var chip = ev.target.closest && ev.target.closest('.ws-chip');
      if (!chip) {
        return;
      }
      drag = {id: chip.getAttribute('data-part'), chip: chip, x: ev.clientX, y: ev.clientY};
      chip.classList.add('is-drag');
      chip.setPointerCapture && chip.setPointerCapture(ev.pointerId);
      ev.preventDefault();
    }
    function move(ev) {
      if (!drag) {
        return;
      }
      drag.chip.style.transform = 'translate(' + (ev.clientX - drag.x) + 'px,' + (ev.clientY - drag.y) + 'px)';
    }
    function up(ev) {
      var under;
      var hot;
      if (!drag) {
        return;
      }
      drag.chip.classList.remove('is-drag');
      drag.chip.style.transform = '';
      under = document.elementFromPoint(ev.clientX, ev.clientY);
      hot = under && under.closest && under.closest('.ws-hot, .ws-slot');
      onDrop(drag.id, hot, drag.chip);
      drag = null;
    }
    scope.addEventListener('pointerdown', down);
    scope.addEventListener('pointermove', move);
    scope.addEventListener('pointerup', up);
    scope.addEventListener('pointercancel', up);
  }

  function huntTray(item, band, index, total) {
    var part = partById(item.part);
    var html = '<p class="ws-tray-kicker">Round ' + (index + 1) + ' of ' + total + '</p>';
    html += '<div class="ws-progress" aria-hidden="true">';
    var i;
    for (i = 0; i < total; i++) {
      html += '<span class="ws-pip' + (i < index ? ' is-done' : (i === index ? ' is-now' : '')) + '"></span>';
    }
    html += '</div>';
    if (item.type === 'label' || item.type === 'match') {
      html += chipsHtml([item.part, item.part === 'screen' ? 'keyboard' : 'screen'], band);
    } else {
      html += '<div class="ws-hint-card"><span class="ws-hint-job">' +
          (band === 'foundation' ? part.young : part.mid) + '</span>' +
          '<span class="ws-hint-do">' + part.job + '</span></div>';
      html += '<p class="ws-tray-help">Tap the glowing part on the laptop.</p>';
    }
    return html;
  }

  function chipsHtml(ids, band) {
    var html = '<div class="ws-chips">';
    ids.forEach(function(id) {
      var part = partById(id);
      html += '<button type="button" class="ws-chip tk-btn" data-part="' + id + '">' +
          labelOf(part, band) + '</button>';
    });
    return html + '</div>';
  }

  function scenes(band) {
    var list = [
      {
        id: 'wake',
        caption: cap(band, 'Tap Thinka Bot', 'Wake Thinka Bot', 'Tap the sleeping bot to open the workshop.'),
        setup: function(ctx) {
          ctx.root.innerHTML = stageHtml(
              laptopSvg({lid: 0.42}),
              {
                bot: '<button type="button" class="ws-wake" id="xpWake">' + ctx.robot() + '</button>',
                prompt: cap(band, 'Tap me', 'The laptop is asleep.', 'Shared laptops wait for a tap.')
              });
          ctx.setFace('asleep');
          ctx.root.querySelector('#xpWake').onclick = function() {
            ctx.setFace('wave');
            sfx('tap');
            ctx.recordAttempt(true);
            ctx.done();
          };
        }
      },
      {
        id: 'build',
        caption: cap(band, 'Build it', 'Drag the parts onto the laptop', 'Drop each cut-out on the matching place.'),
        setup: function(ctx) {
          var need = band === 'foundation' ? ['screen', 'keyboard'] : ['screen', 'keyboard', 'trackpad'];
          var placed = {};
          var selected = '';
          ctx.root.innerHTML = stageHtml(
              laptopSvg({lid: 1}),
              {
                bot: ctx.robot(),
                prompt: cap(band, 'Drag a part', 'Drag each piece onto the laptop.', 'Match screen, keys and trackpad.'),
                tools: chipsHtml(need.concat(band === 'foundation' ? [] : []), band)
              });
          ctx.setFace('point');
          function place(id, hot) {
            var slot = hot && (hot.getAttribute('data-part') === id);
            if (need.indexOf(id) === -1) {
              bump(ctx, cap(band, 'Not yet', 'That part comes later.', 'Leave that part for now.'));
              return;
            }
            if (!slot) {
              bump(ctx, cap(band, 'On the laptop', 'Drop it on the matching place.', 'The cut-out belongs on its outline.'));
              return;
            }
            placed[id] = true;
            markHot(ctx.root, id, 'is-hit');
            var chip = ctx.root.querySelector('.ws-chip[data-part="' + id + '"]');
            if (chip) {
              chip.classList.add('is-on');
              chip.disabled = true;
            }
            ctx.recordAttempt(true);
            okFace(ctx, 'point');
            if (need.every(function(part) { return placed[part]; })) {
              ctx.done();
            }
          }
          enableDrag(ctx.root, place);
          ctx.root.querySelectorAll('.ws-chip').forEach(function(chip) {
            chip.onclick = function() {
              selected = chip.getAttribute('data-part');
              ctx.root.querySelectorAll('.ws-chip').forEach(function(other) {
                other.classList.toggle('is-pick', other === chip);
              });
              sfx('tap');
            };
          });
          bindHot(ctx.root, function(part) {
            if (selected) {
              place(selected, ctx.root.querySelector('.ws-hot[data-part="' + part + '"]'));
            }
          });
        }
      },
      {
        id: 'which',
        caption: cap(band, 'Which part?', 'Tap the part Thinka Bot names', 'Match the named part on the laptop.'),
        setup: function(ctx) {
          var ask = band === 'senior' ? 'keyboard' : 'screen';
          var part = partById(ask);
          ctx.root.innerHTML = stageHtml(
              laptopSvg({lid: 1}),
              {
                bot: ctx.robot(),
                prompt: cap(band, 'Tap the ' + part.young, 'Tap the ' + part.mid, 'Thinka Bot needs the ' + part.mid + '.')
              });
          ctx.setFace('point');
          markHot(ctx.root, '', '');
          bindHot(ctx.root, function(id) {
            var ok = id === ask;
            ctx.recordAttempt(ok);
            if (!ok) {
              markHot(ctx.root, id, 'is-miss');
              bump(ctx, cap(band, 'Try again', 'Try the part Thinka Bot named.', 'That is not the part.'));
              return;
            }
            markHot(ctx.root, id, 'is-hit');
            okFace(ctx, 'cheer');
            ctx.done();
          });
        }
      },
      {
        id: 'care',
        caption: cap(band, 'Gentle', 'Sort the care cards', 'Two hands carry. Juice stays away.'),
        setup: function(ctx) {
          ctx.root.innerHTML = stageHtml(
              '<div class="ws-care-row">' +
                '<button type="button" class="ws-care-card is-good" id="wsCareGood"><span>🙌</span><strong>' +
                  cap(band, 'Two hands', 'Two hands carry', 'Carry with two hands') + '</strong></button>' +
                '<button type="button" class="ws-care-card is-bad" id="wsCareBad"><span>🧃</span><strong>' +
                  cap(band, 'Juice', 'Juice beside it', 'A drink next to the laptop') + '</strong></button>' +
              '</div>' + laptopSvg({lid: 1}),
              {bot: ctx.robot(), prompt: cap(band, 'Pick the kind one', 'Tap the safe card.', 'Choose the safe habit.')});
          ctx.setFace('think');
          ctx.root.querySelector('#wsCareGood').onclick = function() {
            ctx.recordAttempt(true);
            okFace(ctx, 'encourage');
            ctx.done();
          };
          ctx.root.querySelector('#wsCareBad').onclick = function() {
            bump(ctx, cap(band, 'Try again', 'Keep drinks away.', 'A spill can stop the laptop.'));
          };
        }
      },
      {
        id: 'lid',
        caption: cap(band, 'Open slowly', 'Open the lid slowly', 'Drag the lid. Fast is a bump.'),
        setup: function(ctx) {
          var last = 0;
          var lastT = Date.now();
          ctx.root.innerHTML = stageHtml(
              '<div class="ws-lid-play">' + laptopSvg({lid: 0.18}) +
              '<label class="ws-lid">Lid <input id="wsLid" type="range" min="0" max="100" value="18"></label></div>',
              {bot: ctx.robot(), prompt: cap(band, 'Slow', 'Slide the lid open slowly.', 'Open past 90 without a rush.')});
          ctx.setFace('idle');
          function onLid(ev) {
            var value = Number(ev.target.value);
            var now = Date.now();
            var speed = Math.abs(value - last) / Math.max(16, now - lastT);
            var play = ctx.root.querySelector('.ws-lid-play');
            last = value;
            lastT = now;
            play.innerHTML = laptopSvg({lid: value / 100}) +
                '<label class="ws-lid">Lid <input id="wsLid" type="range" min="0" max="100" value="' + value + '"></label>';
            ctx.root.querySelector('#wsLid').oninput = onLid;
            if (speed > 0.35 && !ctx.fast) {
              bump(ctx, cap(band, 'Slow', 'Too fast. Try slowly.', 'A fast lid makes Thinka Bot wobble.'));
              return;
            }
            if (value >= 90) {
              ctx.recordAttempt(true);
              okFace(ctx, 'proud');
              if (band === 'foundation') {
                ctx.finish();
              } else {
                ctx.done();
              }
            }
          }
          ctx.root.querySelector('#wsLid').oninput = onLid;
        }
      }
    ];
    if (band !== 'foundation') {
      list.push({
        id: 'signal',
        caption: cap(band, 'Signal', 'Press a key and follow the signal', 'Watch input travel to the screen.'),
        setup: function(ctx) {
          ctx.root.innerHTML = stageHtml(
              laptopSvg({lid: 1}),
              {bot: ctx.robot(), prompt: cap(band, 'Press a key', 'Press any key on the real keyboard.', 'Input → process → output.')});
          ctx.setFace('point');
          function go() {
            var path = ctx.root.querySelector('.ws-signal');
            if (path) {
              path.style.opacity = '1';
              path.classList.add('is-run');
            }
            markHot(ctx.root, 'keyboard', 'is-hit');
            sfx('whoosh');
            ctx.recordAttempt(true);
            root.setTimeout(function() {
              markHot(ctx.root, 'screen', 'is-hit');
              okFace(ctx, 'cheer');
              ctx.finish();
            }, ctx.fast ? 40 : 700);
            root.removeEventListener('keydown', go);
          }
          root.addEventListener('keydown', go);
          ctx.onCleanup(function() {
            root.removeEventListener('keydown', go);
          });
          bindHot(ctx.root, function(id) {
            if (id === 'keyboard') {
              go();
            }
          });
        }
      });
    }
    return list;
  }

  function huntBank(band) {
    if (band === 'senior') {
      return [
        {type: 'tap', part: 'screen', prompt: 'Tap the output that shows the picture.'},
        {type: 'label', part: 'keyboard', prompt: 'Drag the Keyboard label onto the keys.'},
        {type: 'point', part: 'trackpad', prompt: 'Thinka Bot points. Tap that part.'},
        {type: 'port', part: 'charger', prompt: 'Find the port that feeds power.'},
        {type: 'care', part: 'vents', prompt: 'A cloth is covering the vents. Tap the blocked part.'},
        {type: 'function', part: 'usb', prompt: 'Where do you plug in a mouse stick?'},
        {type: 'sort', part: 'keyboard', prompt: 'Tap an input device.'},
        {type: 'signal', part: 'screen', prompt: 'Press a key, then tap where the picture appears.'},
        {type: 'match', part: 'webcam', prompt: 'Drag Webcam onto the camera.'},
        {type: 'practice', part: 'power', prompt: 'Safe stop: tap Power after you save.'}
      ];
    }
    if (band === 'intermediate') {
      return [
        {type: 'tap', part: 'screen', prompt: 'Tap the screen.'},
        {type: 'label', part: 'keyboard', prompt: 'Drag Keyboard onto the keys.'},
        {type: 'point', part: 'trackpad', prompt: 'Tap the part Thinka Bot points at.'},
        {type: 'port', part: 'usb', prompt: 'Find a USB port.'},
        {type: 'care', part: 'jack', prompt: 'Headphones go here. Tap the jack.'},
        {type: 'function', part: 'speaker', prompt: 'Which part plays the sound?'},
        {type: 'sort', part: 'screen', prompt: 'Tap an output.'},
        {type: 'signal', part: 'screen', prompt: 'Press a key, then tap the screen.'},
        {type: 'match', part: 'charger', prompt: 'Drag Charger onto the power port.'},
        {type: 'practice', part: 'power', prompt: 'Tap Power to finish the hunt.'}
      ];
    }
    return [
      {type: 'tap', part: 'screen', prompt: 'Tap the screen'},
      {type: 'label', part: 'keyboard', prompt: 'Put Keys on the laptop'},
      {type: 'point', part: 'trackpad', prompt: 'Tap the pad'},
      {type: 'port', part: 'charger', prompt: 'Find the charger'},
      {type: 'care', part: 'lid', prompt: 'Tap the lid'},
      {type: 'function', part: 'webcam', prompt: 'Which part sees you?'},
      {type: 'sort', part: 'keyboard', prompt: 'You press these'},
      {type: 'signal', part: 'screen', prompt: 'Press a key, then tap the picture'},
      {type: 'match', part: 'power', prompt: 'Put Power on the button'},
      {type: 'practice', part: 'trackpad', prompt: 'Tap the pad, then you can finish'}
    ];
  }

  function exercise(band) {
    var rounds = huntBank(band);
    return rounds.map(function(item, index) {
      return {
        id: 'hunt' + (index + 1),
        caption: cap(band, item.prompt, item.prompt, item.prompt),
        setup: function(ctx) {
          setupHunt(ctx, band, item, index, rounds.length);
        }
      };
    });
  }

  function setupHunt(ctx, band, item, index, total) {
    var part = partById(item.part);
    var tools = huntTray(item, band, index, total);
    var first = true;
    ctx.root.innerHTML = stageHtml(
        laptopSvg({lid: 1}),
        {
          bot: ctx.robot(),
          prompt: item.prompt + '<span class="ws-round tk-small">Round ' + (index + 1) +
              ' of ' + total + '</span>',
          tools: tools
        });
    ctx.root.setAttribute('data-round-type', item.type);
    ctx.root.setAttribute('data-answer', item.part);
    ctx.setFace(item.type === 'point' ? 'point' : 'think');
    markHot(ctx.root, item.part, 'is-want');
    ctx.root.querySelectorAll('.ws-hot[data-part="' + item.part + '"]').forEach(function(node) {
      node.classList.add('is-target');
    });

    function succeed() {
      markHot(ctx.root, item.part, 'is-hit');
      ctx.recordAttempt(true, {partsCorrectFirstTry: first ? 1 : 0, roundType: item.type});
      okFace(ctx, index >= total - 1 ? 'proud' : 'cheer');
      if (index >= total - 1) {
        if (root.ThinkaPlayer && ThinkaPlayer.finishExercise) {
          ThinkaPlayer.finishExercise();
        }
        return;
      }
      ctx.done();
    }

    function fail(id) {
      first = false;
      markHot(ctx.root, id, 'is-miss');
      bump(ctx, cap(band, 'Try again', 'Try again', 'Look at the job, then the part.'));
    }

    if (item.type === 'label' || item.type === 'match') {
      var selected = '';
      enableDrag(ctx.root, function(id, hot) {
        if (id === item.part && hot && hot.getAttribute('data-part') === item.part) {
          succeed();
          return;
        }
        fail(id);
      });
      ctx.root.querySelectorAll('.ws-chip').forEach(function(chip) {
        chip.onclick = function() {
          selected = chip.getAttribute('data-part');
          sfx('tap');
        };
      });
      bindHot(ctx.root, function(id) {
        if (selected === item.part && id === item.part) {
          succeed();
          return;
        }
        if (selected) {
          fail(id);
        }
      });
      return;
    }

    if (item.type === 'signal') {
      var armed = false;
      function arm() {
        armed = true;
        var path = ctx.root.querySelector('.ws-signal');
        if (path) {
          path.style.opacity = '1';
        }
        markHot(ctx.root, 'keyboard', 'is-want');
        sfx('whoosh');
        root.removeEventListener('keydown', arm);
      }
      root.addEventListener('keydown', arm);
      ctx.onCleanup(function() {
        root.removeEventListener('keydown', arm);
      });
      bindHot(ctx.root, function(id) {
        if (!armed && id === 'keyboard') {
          arm();
          return;
        }
        if (armed && id === item.part) {
          succeed();
          return;
        }
        fail(id);
      });
      return;
    }

    bindHot(ctx.root, function(id) {
      if (id === item.part) {
        succeed();
        return;
      }
      fail(id);
    });
  }

  root.ThinkaModules = root.ThinkaModules || {};
  root.ThinkaModules.computer = {
    id: 'computer',
    scenes: scenes,
    exercise: exercise
  };
  root.ThinkaComputer = {scenes: scenes, exercise: exercise, laptopSvg: laptopSvg};
})(typeof window !== 'undefined' ? window : globalThis);
