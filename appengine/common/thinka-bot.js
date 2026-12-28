/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Thinka Bot — one SVG character, pose classes tb--{pose}.
 * Bright Toybox art: a cream toy head with a teal screen face, coral body,
 * teal ears, sunny mittens and antenna, berry feet and pink cheeks.
 * Existing setFace names stay as aliases.
 */
(function(root) {
  var POSES = {
    idle: 1, asleep: 1, wave: 1, point: 1, think: 1,
    hint: 1, bump: 1, encourage: 1, cheer: 1, proud: 1
  };
  var ALIAS = {
    happy: 'idle',
    asleep: 'asleep',
    wave: 'wave',
    bump: 'bump',
    cheer: 'cheer'
  };
  var lastAt = 0;

  function poseName(name) {
    var key = String(name || 'idle');
    if (ALIAS[key]) {
      key = ALIAS[key];
    }
    return POSES[key] ? key : 'idle';
  }

  // Colours come from theme tokens (thinka-themes.css: --bot-*), with the
  // Bright Toybox values as fallbacks. Flat fills only (no gradient ids), so
  // any number of bots can share a page.
  var C = {
    head: 'var(--bot-head, #FFF6E6)',
    headLine: 'var(--bot-head-line, #E8C79C)',
    screen: 'var(--bot-screen, #1D4A53)',
    face: 'var(--bot-face, #8AF3E3)',
    body: 'var(--bot-body, #FF6F5C)',
    bodyLip: 'var(--bot-body-lip, #D9493A)',
    ear: 'var(--bot-ear, #1DB7A6)',
    foot: 'var(--bot-foot, #C5467E)',
    hand: 'var(--bot-hand, #FFC83D)',
    cheek: 'var(--bot-cheek, #FF8D7B)',
    violet: 'var(--jac, #8A63E0)',
    stem: '#5B3A70'
  };

  function star(cx, cy, r, fill, extra) {
    var pts = [];
    var i;
    for (i = 0; i < 10; i++) {
      var rad = (i % 2 ? r * 0.45 : r);
      var a = Math.PI / 5 * i - Math.PI / 2;
      pts.push((cx + rad * Math.cos(a)).toFixed(1) + ' ' + (cy + rad * Math.sin(a)).toFixed(1));
    }
    return '<path d="M' + pts.join('L') + 'Z" fill="' + fill + '" stroke-linejoin="round"' + (extra || '') + '/>';
  }

  // One arm: a darker outer stroke, the coral sleeve and a sunny mitten at
  // the end (a single dash at 99.9% of a pathLength-100 path, so it follows
  // the arm when a pose changes its `d` in thinka-bot.css).
  function arm(side, d) {
    var cls = 'tb-arm tb-arm-' + side;
    return '<path class="' + cls + '" d="' + d + '" fill="none" stroke="' + C.bodyLip + '" stroke-width="11" stroke-linecap="round"/>' +
      '<path class="tb-arm tb-arm-' + side + '-fill" d="' + d + '" fill="none" stroke="' + C.body + '" stroke-width="7" stroke-linecap="round"/>' +
      '<path class="tb-arm tb-arm-' + side + '-fill tb-hand" d="' + d + '" pathLength="100" fill="none" stroke="' + C.hand +
        '" stroke-width="15" stroke-linecap="round" stroke-dasharray="0.1 400" stroke-dashoffset="-99.9"/>';
  }

  function eyes(cls, inner) {
    return '<g class="tb-eyes ' + cls + '">' + inner + '</g>';
  }

  function eyePair(lx, rx, cy, ex, ey, px, py) {
    // Glowing screen eyes with a dark pupil and a tiny glint.
    var out = '';
    [lx, rx].forEach(function(x) {
      out += '<ellipse cx="' + x + '" cy="' + cy + '" rx="' + ex + '" ry="' + ey + '" fill="' + C.face + '"/>' +
        '<ellipse cx="' + (x - ex * 0.3) + '" cy="' + (cy - ey * 0.35) + '" rx="' + (ex * 0.45) + '" ry="' + (ey * 0.3) + '" fill="#E9FFFB" opacity=".75"/>' +
        '<ellipse cx="' + (x + px) + '" cy="' + (cy + py) + '" rx="' + (ex * 0.48) + '" ry="' + (ey * 0.5) + '" fill="#0E3138"/>' +
        '<circle cx="' + (x + px + 1.6) + '" cy="' + (cy + py - 2.4) + '" r="1.6" fill="#FFFFFF"/>';
    });
    return out;
  }

  function svg(id, pose) {
    var name = poseName(pose);
    var ident = id ? ' id="' + id + '"' : '';
    var line = function(d, w) {
      return '<path d="' + d + '" fill="none" stroke="' + C.face + '" stroke-width="' + (w || 4) + '" stroke-linecap="round" stroke-linejoin="round"/>';
    };
    return '<svg' + ident + ' class="tb tb--' + name + '" data-art="toybox" viewBox="0 -8 120 158" role="img" aria-label="Thinka Bot">' +
      '<g class="tb-move">' +
        '<ellipse cx="60" cy="143" rx="31" ry="5" fill="#6B3A12" opacity=".16"/>' +
        '<g class="tb-sparks" aria-hidden="true">' +
          star(10, 30, 7, 'var(--sun, #FFC83D)') + star(111, 26, 8, 'var(--sun, #FFC83D)') +
          '<circle cx="20" cy="14" r="2.4" fill="' + C.cheek + '"/><circle cx="102" cy="8" r="2.4" fill="' + C.ear + '"/>' +
        '</g>' +
        // Feet.
        '<rect x="34" y="121" width="22" height="20" rx="9" fill="' + C.foot + '"/>' +
        '<rect x="64" y="121" width="22" height="20" rx="9" fill="' + C.foot + '"/>' +
        '<rect x="38" y="123.5" width="11" height="4" rx="2" fill="#FFFFFF" opacity=".35"/>' +
        '<rect x="68" y="123.5" width="11" height="4" rx="2" fill="#FFFFFF" opacity=".35"/>' +
        // Arms sit behind the body.
        arm('l', 'M31 100 Q19 106 17 118') +
        arm('r', 'M89 100 Q101 106 103 118') +
        // Body.
        '<rect x="30" y="80" width="60" height="50" rx="21" fill="' + C.bodyLip + '"/>' +
        '<rect x="30" y="78" width="60" height="48" rx="21" fill="' + C.body + '"/>' +
        '<rect x="37" y="83" width="21" height="6" rx="3" fill="#FFFFFF" opacity=".35"/>' +
        '<rect x="43" y="94" width="34" height="22" rx="10" fill="#FFF5E2"/>' +
        '<circle cx="53" cy="105" r="4.5" fill="' + C.ear + '"/>' +
        '<circle cx="67" cy="105" r="4.5" fill="' + C.hand + '"/>' +
        // Neck and antenna.
        '<rect x="49" y="73" width="22" height="9" rx="4" fill="' + C.bodyLip + '"/>' +
        '<path d="M60 28V15" stroke="' + C.stem + '" stroke-width="4.5" stroke-linecap="round"/>' +
        '<g class="tb-spark"><circle cx="60" cy="12" r="7.5" fill="' + C.hand + '"/><circle cx="57.5" cy="9.5" r="2.4" fill="#FFFFFF" opacity=".9"/></g>' +
        '<g class="tb-bulb" aria-hidden="true"><circle cx="60" cy="10" r="13" fill="' + C.hand + '" opacity=".3"/><circle cx="60" cy="10" r="8.5" fill="' + C.hand + '"/><path d="M56 8.5q4-5 8 0" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/></g>' +
        // Ears, head, screen.
        '<rect x="9" y="42" width="14" height="26" rx="7" fill="' + C.ear + '"/>' +
        '<rect x="97" y="42" width="14" height="26" rx="7" fill="' + C.ear + '"/>' +
        '<rect x="17" y="23" width="86" height="58" rx="27" fill="' + C.head + '" stroke="' + C.headLine + '" stroke-width="1.5"/>' +
        '<path d="M22 66Q24 79 44 80H76Q96 79 98 66" fill="none" stroke="' + C.headLine + '" stroke-width="3" opacity=".55" stroke-linecap="round"/>' +
        '<rect x="27" y="31" width="66" height="41" rx="18" fill="' + C.screen + '"/>' +
        '<rect x="31" y="34" width="40" height="6" rx="3" fill="#FFFFFF" opacity=".12"/>' +
        '<ellipse cx="22.5" cy="64" rx="4" ry="3" fill="' + C.cheek + '" opacity=".8"/>' +
        '<ellipse cx="97.5" cy="64" rx="4" ry="3" fill="' + C.cheek + '" opacity=".8"/>' +
        '<path d="M30 30Q40 24.5 56 25" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" fill="none" opacity=".9"/>' +
        // Faces (one shows per pose, see thinka-bot.css).
        eyes('tb-eyes-normal', eyePair(48, 72, 50, 7.5, 9, 1.8, 1)) +
        eyes('tb-eyes-shut', line('M41 53h13M66 53h13')) +
        eyes('tb-eyes-happy', line('M41 55q7-10 14 0M65 55q7-10 14 0', 4.2)) +
        eyes('tb-eyes-look', eyePair(51, 75, 50, 7, 8.6, 3, 0.5)) +
        eyes('tb-eyes-up', eyePair(46, 70, 48, 7, 8.4, -1.6, -2.6)) +
        eyes('tb-eyes-wide', eyePair(48, 72, 51, 8.4, 10, 0.5, 0.5) + line('M40 37.5l11-2M69 35.5l11 2', 2.6)) +
        eyes('tb-eyes-squish', line('M42 45l10 6.5-10 6.5M78 45l-10 6.5 10 6.5')) +
        eyes('tb-eyes-star', star(48, 50, 9, 'var(--sun, #FFC83D)') + star(72, 50, 9, 'var(--sun, #FFC83D)')) +
        '<path class="tb-mouth tb-mouth-smile" d="M53 63Q60 68.5 67 63" fill="none" stroke="' + C.face + '" stroke-width="3.4" stroke-linecap="round"/>' +
        '<path class="tb-mouth tb-mouth-line" d="M56 65h8" stroke="' + C.face + '" stroke-width="3.2" stroke-linecap="round"/>' +
        '<circle class="tb-mouth tb-mouth-o" cx="60" cy="65" r="3.2" fill="' + C.face + '"/>' +
        '<path class="tb-mouth tb-mouth-wobble" d="M51 65q4.5-3 9 0t9 0" fill="none" stroke="' + C.face + '" stroke-width="3.2" stroke-linecap="round"/>' +
        '<path class="tb-mouth tb-mouth-open" d="M52 62q8 9.5 16 0z" fill="' + C.face + '"/>' +
        // Hint card held up by the right mitten.
        '<g class="tb-card" aria-hidden="true"><rect x="95" y="50" width="22" height="27" rx="5" fill="#FFFDF8" stroke="#F0D3A0" stroke-width="2.5" transform="rotate(10 106 63)"/><path d="M101 58h10M101 64h10M101 70h6" stroke="' + C.violet + '" stroke-width="2.5" stroke-linecap="round" transform="rotate(10 106 63)"/></g>' +
        '<g class="tb-dots" aria-hidden="true"><circle cx="103" cy="24" r="2.6" fill="' + C.violet + '"/><circle cx="109" cy="15" r="3.1" fill="' + C.violet + '" opacity=".75"/><circle cx="114" cy="4" r="3.6" fill="' + C.violet + '" opacity=".5"/></g>' +
        '<g class="tb-zzz" aria-hidden="true"><text x="82" y="16" font-family="Arial Rounded MT Bold, Nunito, sans-serif" font-weight="700" font-size="16" fill="' + C.violet + '">z</text><text x="95" y="3" font-family="Arial Rounded MT Bold, Nunito, sans-serif" font-weight="700" font-size="12" fill="' + C.violet + '">z</text></g>' +
      '</g></svg>';
  }

  function setPose(target, name) {
    var el = typeof target === 'string' ? document.getElementById(target) : target;
    var pose = poseName(name);
    var now = Date.now();
    if (!el) {
      return pose;
    }
    if (now - lastAt < 400 && el.getAttribute('data-pose') && el.getAttribute('data-pose') !== pose) {
      return el.getAttribute('data-pose');
    }
    lastAt = now;
    el.setAttribute('class', 'tb tb--' + pose);
    el.setAttribute('data-pose', pose);
    if (pose === 'bump') {
      root.setTimeout(function() {
        if (el.getAttribute('data-pose') === 'bump') {
          setPose(el, 'encourage');
        }
      }, 600);
    }
    return pose;
  }

  function mount(host, opts) {
    opts = opts || {};
    if (!host) {
      return null;
    }
    host.innerHTML = svg(opts.id || '', opts.pose || 'idle');
    return host.querySelector('.tb');
  }

  root.ThinkaBot = {
    svg: svg,
    mount: mount,
    setPose: setPose,
    poseName: poseName,
    POSES: Object.keys(POSES)
  };
})(typeof window !== 'undefined' ? window : globalThis);
