/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Thinka Bot — one SVG character, pose classes tb--{pose}.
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

  function svg(id, pose) {
    var name = poseName(pose);
    var ident = id ? ' id="' + id + '"' : '';
    return '<svg' + ident + ' class="tb tb--' + name + '" viewBox="0 -8 120 158" role="img" aria-label="Thinka Bot">' +
      '<g class="tb-move">' +
        '<g class="tb-sparks" aria-hidden="true">' +
          '<path d="M14 40l2.2 4.4 4.8.4-3.6 3.2 1.1 4.7L14 50.2 9.5 52.7l1.1-4.7-3.6-3.2 4.8-.4z" fill="var(--sun)"/>' +
          '<path d="M106 34l2.4 4.8 5.2.4-3.9 3.5 1.2 5.1L106 45.2l-4.9 2.6 1.2-5.1-3.9-3.5 5.2-.4z" fill="var(--sun)"/>' +
        '</g>' +
        '<circle cx="60" cy="134" r="13" fill="var(--ink)"/>' +
        '<circle cx="60" cy="134" r="5" fill="var(--sun)"/>' +
        '<path class="tb-arm tb-arm-l" d="M31 100 Q19 106 17 118" fill="none" stroke="var(--ink)" stroke-width="10" stroke-linecap="round"/>' +
        '<path class="tb-arm tb-arm-l-fill" d="M31 100 Q19 106 17 118" fill="none" stroke="var(--ember)" stroke-width="6" stroke-linecap="round"/>' +
        '<path d="M31 86Q31 77 41 77H79Q89 77 89 86V112Q89 128 73 128H47Q31 128 31 112Z" fill="var(--ember)" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round"/>' +
        '<rect x="43" y="92" width="34" height="25" rx="12" fill="var(--ember-belly)"/>' +
        '<path d="M52 99H68M60 99V111" stroke="var(--sun)" stroke-width="4" stroke-linecap="round"/>' +
        '<path class="tb-arm tb-arm-r" d="M89 100 Q101 106 103 118" fill="none" stroke="var(--ink)" stroke-width="10" stroke-linecap="round"/>' +
        '<path class="tb-arm tb-arm-r-fill" d="M89 100 Q101 106 103 118" fill="none" stroke="var(--ember)" stroke-width="6" stroke-linecap="round"/>' +
        '<g class="tb-card" aria-hidden="true"><rect x="96" y="50" width="22" height="26" rx="4" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="2.5" transform="rotate(10 107 63)"/><path d="M103 58h9M103 64h9M103 70h5" stroke="var(--jac)" stroke-width="2.5" stroke-linecap="round" transform="rotate(10 107 63)"/></g>' +
        '<path d="M60 26V12" stroke="var(--ink)" stroke-width="3.5" stroke-linecap="round"/>' +
        '<g class="tb-spark"><path d="M60 -2l3.2 6.4 7 .6-5.2 4.6 1.6 6.8L60 12.2l-6.6 3.2 1.6-6.8-5.2-4.6 7-.6z" fill="var(--sun)" stroke="var(--ink)" stroke-width="1.6"/></g>' +
        '<g class="tb-bulb" aria-hidden="true"><circle cx="60" cy="6" r="8" fill="var(--sun)" stroke="var(--ink)" stroke-width="2.5"/></g>' +
        '<rect x="19" y="25" width="82" height="58" rx="19" fill="var(--paper-1)" stroke="var(--ink)" stroke-width="3"/>' +
        '<rect x="27" y="33" width="66" height="42" rx="12" fill="var(--paper-2)"/>' +
        '<g class="tb-eyes tb-eyes-normal"><rect x="43" y="44" width="10" height="16" rx="5" fill="var(--ink)"/><rect x="67" y="44" width="10" height="16" rx="5" fill="var(--ink)"/><circle cx="50" cy="48" r="2" fill="var(--paper-1)"/><circle cx="74" cy="48" r="2" fill="var(--paper-1)"/></g>' +
        '<g class="tb-eyes tb-eyes-shut"><path d="M41 54h14M65 54h14" stroke="var(--ink)" stroke-width="4" stroke-linecap="round"/></g>' +
        '<g class="tb-eyes tb-eyes-happy"><path d="M41 56q7-10 14 0M65 56q7-10 14 0" fill="none" stroke="var(--ink)" stroke-width="4" stroke-linecap="round"/></g>' +
        '<g class="tb-eyes tb-eyes-look"><rect x="47" y="45" width="9" height="15" rx="4.5" fill="var(--ink)"/><rect x="71" y="45" width="9" height="15" rx="4.5" fill="var(--ink)"/></g>' +
        '<g class="tb-eyes tb-eyes-up"><rect x="40" y="41" width="9" height="13" rx="4.5" fill="var(--ink)"/><rect x="64" y="41" width="9" height="13" rx="4.5" fill="var(--ink)"/></g>' +
        '<g class="tb-eyes tb-eyes-wide"><rect x="42" y="42" width="12" height="18" rx="6" fill="var(--ink)"/><rect x="66" y="42" width="12" height="18" rx="6" fill="var(--ink)"/><path d="M41 38l12-2M67 36l12 2" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/></g>' +
        '<g class="tb-eyes tb-eyes-squish"><path d="M43 46l9 6.5-9 6.5M77 46l-9 6.5 9 6.5" fill="none" stroke="var(--ink)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g>' +
        '<g class="tb-eyes tb-eyes-star"><path d="M48 44l2.4 4.8 5.2.4-3.9 3.5 1.2 5.1L48 55.2l-4.9 2.6 1.2-5.1-3.9-3.5 5.2-.4z" fill="var(--sun)"/><path d="M72 44l2.4 4.8 5.2.4-3.9 3.5 1.2 5.1L72 55.2l-4.9 2.6 1.2-5.1-3.9-3.5 5.2-.4z" fill="var(--sun)"/></g>' +
        '<path class="tb-mouth tb-mouth-smile" d="M52 65q8 7 16 0" fill="none" stroke="var(--ink)" stroke-width="3.5" stroke-linecap="round"/>' +
        '<path class="tb-mouth tb-mouth-line" d="M56 67h8" stroke="var(--ink)" stroke-width="3.2" stroke-linecap="round"/>' +
        '<circle class="tb-mouth tb-mouth-o" cx="60" cy="67" r="3.4" fill="var(--ink)"/>' +
        '<path class="tb-mouth tb-mouth-wobble" d="M51 68q4.5-3 9 0t9 0" fill="none" stroke="var(--ink)" stroke-width="3.2" stroke-linecap="round"/>' +
        '<path class="tb-mouth tb-mouth-open" d="M50 64q10 12 20 0z" fill="var(--ink)"/>' +
        '<g class="tb-dots" aria-hidden="true"><circle cx="82" cy="40" r="2.6" fill="var(--jac)"/><circle cx="88" cy="46" r="2.6" fill="var(--jac)" opacity=".7"/><circle cx="84" cy="53" r="2.6" fill="var(--jac)" opacity=".45"/></g>' +
        '<g class="tb-zzz" aria-hidden="true"><text x="80" y="10" font-family="Andika, sans-serif" font-weight="700" font-size="16" fill="var(--jac)">z</text><text x="92" y="-2" font-family="Andika, sans-serif" font-weight="700" font-size="12" fill="var(--jac)">z</text></g>' +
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
