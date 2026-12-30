/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Layered Bright Toybox pictures for Grades 1–3 tap cards. The picture
 * itself moves: hands rub, a snack bounces away, the laptop lifts, a
 * finger presses a key. Offline SVG only. Reduced motion skips the play.
 */
(function(root) {
  var INK = '#243044';

  function svg(inner, label) {
    return '<svg class="kc-play-art" viewBox="0 0 320 240" role="img" aria-label="' +
        String(label || '').replace(/"/g, '') + '">' + inner + '</svg>';
  }

  var ART = {
    hands: svg(
        '<rect x="18" y="168" width="284" height="46" rx="16" fill="#F4E4C8" stroke="' + INK + '" stroke-width="5"/>' +
        '<g class="kc-play-drop"><ellipse cx="92" cy="58" rx="8" ry="12" fill="#7EC8F8" stroke="' + INK + '" stroke-width="3"/>' +
        '<ellipse cx="228" cy="50" rx="7" ry="11" fill="#7EC8F8" stroke="' + INK + '" stroke-width="3"/></g>' +
        '<g class="kc-play-hand kc-play-hand-l">' +
          '<ellipse cx="118" cy="128" rx="38" ry="46" fill="#F6C7A1" stroke="' + INK + '" stroke-width="5"/>' +
          '<rect x="96" y="78" width="16" height="42" rx="8" fill="#F6C7A1" stroke="' + INK + '" stroke-width="4"/>' +
          '<rect x="116" y="70" width="16" height="50" rx="8" fill="#F6C7A1" stroke="' + INK + '" stroke-width="4"/>' +
          '<rect x="136" y="78" width="16" height="42" rx="8" fill="#F6C7A1" stroke="' + INK + '" stroke-width="4"/>' +
        '</g>' +
        '<g class="kc-play-hand kc-play-hand-r">' +
          '<ellipse cx="202" cy="128" rx="38" ry="46" fill="#F0B890" stroke="' + INK + '" stroke-width="5"/>' +
          '<rect x="168" y="78" width="16" height="42" rx="8" fill="#F0B890" stroke="' + INK + '" stroke-width="4"/>' +
          '<rect x="188" y="70" width="16" height="50" rx="8" fill="#F0B890" stroke="' + INK + '" stroke-width="4"/>' +
          '<rect x="208" y="78" width="16" height="42" rx="8" fill="#F0B890" stroke="' + INK + '" stroke-width="4"/>' +
        '</g>',
        'Two hands washing and drying'),
    food: svg(
        '<rect x="70" y="78" width="180" height="112" rx="14" fill="#E8EEF6" stroke="' + INK + '" stroke-width="5"/>' +
        '<rect x="86" y="92" width="148" height="78" rx="8" fill="#7EC8F8" stroke="' + INK + '" stroke-width="4"/>' +
        '<rect x="58" y="188" width="204" height="18" rx="8" fill="#D9D3C7" stroke="' + INK + '" stroke-width="4"/>' +
        '<g class="kc-play-snack">' +
          '<rect x="214" y="128" width="54" height="70" rx="12" fill="#F6C445" stroke="' + INK + '" stroke-width="5"/>' +
          '<rect x="226" y="112" width="30" height="20" rx="6" fill="#FF8A3D" stroke="' + INK + '" stroke-width="4"/>' +
        '</g>',
        'A drink bouncing away from the laptop'),
    carry: svg(
        '<g class="kc-play-laptop">' +
          '<rect x="78" y="78" width="164" height="108" rx="14" fill="#E8EEF6" stroke="' + INK + '" stroke-width="5"/>' +
          '<rect x="96" y="94" width="128" height="72" rx="8" fill="#7EC8F8" stroke="' + INK + '" stroke-width="4"/>' +
        '</g>' +
        '<g class="kc-play-hand kc-play-hand-l">' +
          '<ellipse cx="62" cy="168" rx="28" ry="22" fill="#F6C7A1" stroke="' + INK + '" stroke-width="5"/>' +
        '</g>' +
        '<g class="kc-play-hand kc-play-hand-r">' +
          '<ellipse cx="258" cy="168" rx="28" ry="22" fill="#F0B890" stroke="' + INK + '" stroke-width="5"/>' +
        '</g>',
        'Two hands lifting and settling a laptop'),
    gentle: svg(
        '<rect x="36" y="118" width="248" height="78" rx="14" fill="#F4E4C8" stroke="' + INK + '" stroke-width="5"/>' +
        '<g class="kc-play-key"><rect x="132" y="136" width="56" height="42" rx="8" fill="#FFFDF8" stroke="' + INK + '" stroke-width="4"/></g>' +
        '<g class="kc-play-finger">' +
          '<rect x="146" y="42" width="28" height="92" rx="14" fill="#F6C7A1" stroke="' + INK + '" stroke-width="5"/>' +
          '<ellipse cx="160" cy="42" rx="16" ry="14" fill="#F6C7A1" stroke="' + INK + '" stroke-width="5"/>' +
        '</g>',
        'A finger pressing a key gently'),
    screen: svg(
        '<rect x="48" y="28" width="224" height="150" rx="16" fill="#E8EEF6" stroke="' + INK + '" stroke-width="5"/>' +
        '<g class="kc-play-glow"><rect x="66" y="44" width="188" height="118" rx="10" fill="#7EC8F8" stroke="' + INK + '" stroke-width="4"/>' +
        '<circle cx="214" cy="78" r="16" fill="#F6C445"/><path d="M66 140l48-36 32 24 28-18 50 30v12H66z" fill="#7ED67A"/></g>' +
        '<rect x="132" y="178" width="56" height="16" rx="6" fill="#243044"/>',
        'A laptop screen showing a picture'),
    keyboard: svg(
        '<rect x="28" y="70" width="264" height="110" rx="16" fill="#F4E4C8" stroke="' + INK + '" stroke-width="5"/>' +
        '<g class="kc-play-key"><rect x="52" y="92" width="36" height="28" rx="6" fill="#FFFDF8" stroke="' + INK + '" stroke-width="3"/></g>' +
        '<rect x="100" y="92" width="36" height="28" rx="6" fill="#FFFDF8" stroke="' + INK + '" stroke-width="3"/>' +
        '<rect x="148" y="92" width="36" height="28" rx="6" fill="#FFFDF8" stroke="' + INK + '" stroke-width="3"/>' +
        '<rect x="196" y="92" width="36" height="28" rx="6" fill="#FFFDF8" stroke="' + INK + '" stroke-width="3"/>' +
        '<rect x="76" y="132" width="168" height="28" rx="8" fill="#FFFDF8" stroke="' + INK + '" stroke-width="3"/>',
        'A laptop keyboard'),
    trackpad: svg(
        '<rect x="48" y="48" width="224" height="150" rx="18" fill="#FFE8A3" stroke="' + INK + '" stroke-width="5"/>' +
        '<g class="kc-play-finger"><circle cx="160" cy="118" r="22" fill="#F6C7A1" stroke="' + INK + '" stroke-width="5"/></g>',
        'A finger sliding on a trackpad'),
    power: svg(
        '<circle class="kc-play-glow" cx="160" cy="120" r="62" fill="#FF8A3D" stroke="' + INK + '" stroke-width="6"/>' +
        '<path d="M136 108a28 28 0 1 0 48 0M160 78v36" fill="none" stroke="' + INK + '" stroke-width="8" stroke-linecap="round"/>',
        'A power button waking the laptop'),
    speakers: svg(
        '<path d="M70 96h36l48-36v120l-48-36H70z" fill="#F6C445" stroke="' + INK + '" stroke-width="5"/>' +
        '<g class="kc-play-wave"><path d="M196 92c18 18 18 38 0 56" fill="none" stroke="' + INK + '" stroke-width="6"/>' +
        '<path d="M222 74c30 30 30 62 0 92" fill="none" stroke="' + INK + '" stroke-width="6"/></g>',
        'Speakers playing sound'),
    move: svg(
        '<rect x="40" y="150" width="240" height="36" rx="12" fill="#F4E4C8" stroke="' + INK + '" stroke-width="5"/>' +
        '<g class="kc-play-finger"><path d="M70 92l28 18-10 4 8 16-10 4-8-16-10 8z" fill="#FFFDF8" stroke="' + INK + '" stroke-width="4"/></g>',
        'An arrow moving on the screen'),
    click: svg(
        '<rect x="118" y="70" width="84" height="110" rx="28" fill="#E8EEF6" stroke="' + INK + '" stroke-width="5"/>' +
        '<g class="kc-play-key"><rect x="128" y="80" width="30" height="36" rx="8" fill="#7EC8F8" stroke="' + INK + '" stroke-width="4"/></g>',
        'A mouse button being clicked'),
    drag: svg(
        '<rect x="48" y="150" width="224" height="28" rx="10" fill="#F4E4C8" stroke="' + INK + '" stroke-width="4"/>' +
        '<g class="kc-play-snack"><rect x="70" y="78" width="70" height="54" rx="12" fill="#7EC8F8" stroke="' + INK + '" stroke-width="5"/></g>' +
        '<g class="kc-play-finger"><circle cx="104" cy="104" r="16" fill="#F6C7A1" stroke="' + INK + '" stroke-width="4"/></g>',
        'A picture being dragged'),
    keys: svg(
        '<rect x="28" y="70" width="264" height="110" rx="16" fill="#F4E4C8" stroke="' + INK + '" stroke-width="5"/>' +
        '<g class="kc-play-key"><rect x="70" y="100" width="48" height="48" rx="8" fill="#FFFDF8" stroke="' + INK + '" stroke-width="4"/>' +
        '<text x="94" y="132" text-anchor="middle" font-size="28" font-weight="800">F</text></g>' +
        '<g class="kc-play-key"><rect x="202" y="100" width="48" height="48" rx="8" fill="#FFFDF8" stroke="' + INK + '" stroke-width="4"/>' +
        '<text x="226" y="132" text-anchor="middle" font-size="28" font-weight="800">J</text></g>',
        'The F and J keys'),
    shift: svg(
        '<g class="kc-play-key"><path d="M160 48l70 70h-36v70H126v-70H90z" fill="#F6C445" stroke="' + INK + '" stroke-width="5"/></g>',
        'The Shift key'),
    order: svg(
        '<g class="kc-play-snack"><rect x="48" y="78" width="70" height="70" rx="12" fill="#7EC8F8" stroke="' + INK + '" stroke-width="5"/></g>' +
        '<g class="kc-play-key"><rect x="202" y="78" width="70" height="70" rx="12" fill="#F6C445" stroke="' + INK + '" stroke-width="5"/></g>' +
        '<path d="M130 112h60" stroke="' + INK + '" stroke-width="8" stroke-linecap="round"/>',
        'Two steps in order'),
    plan: svg(
        '<rect x="86" y="36" width="148" height="176" rx="12" fill="#FFFDF8" stroke="' + INK + '" stroke-width="5"/>' +
        '<g class="kc-play-glow"><path d="M112 84h96M112 116h96M112 148h64" stroke="' + INK + '" stroke-width="8" stroke-linecap="round"/></g>',
        'A plan written on paper'),
    loop: svg(
        '<g class="kc-play-wave"><path d="M210 78a62 62 0 1 0 10 78" fill="none" stroke="' + INK + '" stroke-width="12"/>' +
        '<path d="M188 52l40 18-34 28" fill="' + INK + '"/></g>',
        'A loop arrow going round'),
    bug: svg(
        '<g class="kc-play-snack"><ellipse cx="160" cy="128" rx="54" ry="40" fill="#7ED67A" stroke="' + INK + '" stroke-width="5"/>' +
        '<circle cx="142" cy="120" r="6" fill="' + INK + '"/><circle cx="178" cy="120" r="6" fill="' + INK + '"/></g>',
        'A bug to find and fix')
  };

  function picture(id, label) {
    return ART[id] || ART.screen;
  }

  function reduced() {
    try {
      return root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (err) {
      return false;
    }
  }

  function play(host, id) {
    if (!host) {
      return;
    }
    host.classList.remove('is-playing');
    void host.offsetWidth;
    if (!reduced()) {
      host.classList.add('is-playing');
    }
    host.setAttribute('data-play', id || '');
  }

  root.ThinkaCareAnim = {picture: picture, play: play, ART: ART};
})(typeof window !== 'undefined' ? window : globalThis);
