/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Teacher code boxes that never trigger "Save password" or autofill.
 *
 * Shared student laptops must never offer to remember the teacher code, so
 * every teacher code box in Thinka is:
 *   - a plain text input (never type="password"), never inside a <form>;
 *   - autocomplete/autocorrect/autocapitalize/spellcheck off, and ignored by
 *     1Password / LastPass (data-1p-ignore, data-lpignore);
 *   - masked with CSS -webkit-text-security: disc. Browsers without it get a
 *     small JS mask that keeps the real value off screen.
 *
 *   ThinkaTeacherCode.ask({title, copy, action, onOk, onCancel})
 *       A Signal & Paper role="dialog" that checks the code with ThinkaConfig.
 *   ThinkaTeacherCode.input(id, label)  HTML for one masked code box.
 *   ThinkaTeacherCode.value(el)         The real typed value.
 *   ThinkaTeacherCode.clear(el)         Empty the box.
 *   ThinkaTeacherCode.mask(el)          Wire the fallback mask on a box.
 */
(function(root) {
  var ATTRS = 'type="text" inputmode="text" autocomplete="off" autocorrect="off" ' +
      'autocapitalize="off" spellcheck="false" data-1p-ignore data-lpignore="true" ' +
      'data-form-type="other"';

  var native = null;

  function supportsMask() {
    if (native !== null) {
      return native;
    }
    try {
      native = !!(root.CSS && CSS.supports && (CSS.supports('-webkit-text-security', 'disc') ||
          CSS.supports('text-security', 'disc')));
    } catch (e) {
      native = false;
    }
    return native;
  }

  function ensureCss() {
    if (!root.document || document.getElementById('thinkaTeacherCodeCss')) {
      return;
    }
    var style = document.createElement('style');
    style.id = 'thinkaTeacherCodeCss';
    style.textContent =
      '.tk-code-input{-webkit-text-security:disc;text-security:disc;letter-spacing:.12em;' +
        'font:700 20px/1.2 var(--f-text,system-ui);min-height:48px;padding:0 14px;' +
        'border:var(--stroke,2.5px) solid var(--ink,#241C35);border-radius:var(--r-chip,10px);' +
        'background:var(--paper-2,#F2EADB);color:var(--ink,#241C35);box-sizing:border-box;width:100%;}' +
      '.tk-code-input:focus{outline:3px solid var(--sky,#3FA9F5);outline-offset:2px;}' +
      '.tk-code-dialog{position:fixed;inset:0;z-index:200;display:grid;place-items:center;' +
        'background:rgba(36,28,53,.4);}' +
      '.tk-code-dialog[hidden]{display:none;}' +
      '.tk-code-card{width:min(420px,92vw);display:flex;flex-direction:column;gap:12px;padding:22px 24px;' +
        'background:var(--paper-1,#fff);border:var(--stroke,2.5px) solid var(--ink,#241C35);' +
        'border-radius:var(--r-card,16px);box-shadow:0 var(--lift,4px) 0 var(--ink,#241C35);' +
        'font-family:var(--f-text,system-ui);color:var(--ink,#241C35);}' +
      '.tk-code-card h2{margin:0;font:800 24px/1.2 var(--f-display,system-ui);}' +
      '.tk-code-card p{margin:0;}' +
      '.tk-code-card label{font-weight:700;}' +
      '.tk-code-msg{min-height:1.3em;font-weight:700;color:var(--jac-deep,#6E4FE0);}' +
      '.tk-code-actions{display:flex;gap:10px;justify-content:flex-end;}';
    (document.head || document.documentElement).appendChild(style);
  }

  function esc(text) {
    return String(text == null ? '' : text).replace(/[&<>"]/g, function(ch) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[ch];
    });
  }

  function input(id, label) {
    return (label ? '<label for="' + esc(id) + '">' + esc(label) + '</label>' : '') +
        '<input id="' + esc(id) + '" class="tk-code-input" ' + ATTRS + ' aria-label="' +
        esc(label || 'Teacher code') + '">';
  }

  /** Fallback mask: the box shows dots, the real value lives on the element. */
  function mask(el) {
    if (!el || el._tkMasked) {
      return el;
    }
    el._tkMasked = true;
    el._tkReal = '';
    if (supportsMask()) {
      return el;
    }
    el.addEventListener('input', function() {
      var shown = el.value;
      var real = el._tkReal || '';
      var dots = 0;
      var i;
      for (i = 0; i < shown.length && shown.charAt(i) === '•'; i++) {
        dots++;
      }
      // Kept the leading dots, typed new characters after them.
      real = real.slice(0, dots) + shown.slice(dots);
      el._tkReal = real;
      el.value = new Array(real.length + 1).join('•');
    });
    return el;
  }

  function value(el) {
    if (!el) {
      return '';
    }
    if (el._tkMasked && !supportsMask()) {
      return el._tkReal || '';
    }
    return el.value || '';
  }

  function clear(el) {
    if (!el) {
      return;
    }
    el.value = '';
    el._tkReal = '';
  }

  function check(code) {
    if (!root.ThinkaConfig || !ThinkaConfig.checkTeacherPassword) {
      // No config loaded: fail closed. A teacher code is never skipped.
      return false;
    }
    return !!ThinkaConfig.checkTeacherPassword(code);
  }

  function codeOn() {
    return !!(root.ThinkaConfig && ThinkaConfig.isTeacherPasswordOn &&
        ThinkaConfig.isTeacherPasswordOn());
  }

  var host = null;

  /**
   * Ask for the teacher code in a dialog (never window.prompt).
   * @param {{title: string, copy: string, action: string, confirmOnly: boolean,
   *   onOk: function(code), onCancel: function()}} opts
   *       onOk gets the typed code ('' when the code is off), so the page can
   *       send it to the server for a server-checked action.
   */
  function ask(opts) {
    opts = opts || {};
    ensureCss();
    if (!codeOn() && !opts.confirmOnly && !opts.always) {
      if (opts.onOk) opts.onOk('');
      return;
    }
    var needCode = codeOn();
    if (!host) {
      host = document.createElement('div');
      host.id = 'thinkaCodeDialog';
      host.className = 'tk-code-dialog';
      host.hidden = true;
      document.body.appendChild(host);
    }
    host.innerHTML = '<div class="tk-code-card" role="dialog" aria-modal="true" aria-labelledby="thinkaCodeTitle">' +
        '<h2 id="thinkaCodeTitle">' + esc(opts.title || 'Teacher code') + '</h2>' +
        '<p>' + esc(opts.copy || 'Type the teacher code.') + '</p>' +
        (needCode ? input('thinkaCodeInput', 'Teacher code') : '') +
        '<p class="tk-code-msg" id="thinkaCodeMsg" role="status"></p>' +
        '<div class="tk-code-actions">' +
          '<button type="button" class="tk-btn" id="thinkaCodeCancel">Cancel</button>' +
          '<button type="button" class="tk-btn tk-btn--go" id="thinkaCodeOk">' + esc(opts.action || 'OK') + '</button>' +
        '</div></div>';
    host.hidden = false;
    var box = document.getElementById('thinkaCodeInput');
    var msg = document.getElementById('thinkaCodeMsg');
    mask(box);
    function close() {
      host.hidden = true;
      host.innerHTML = '';
      document.removeEventListener('keydown', onKey, true);
    }
    function go() {
      if (needCode && !check(value(box))) {
        msg.textContent = 'Not that code. Try again.';
        clear(box);
        box.focus();
        return;
      }
      var typed = needCode ? value(box) : '';
      close();
      if (opts.onOk) opts.onOk(typed);
    }
    function cancel() {
      close();
      if (opts.onCancel) opts.onCancel();
    }
    function onKey(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        cancel();
      } else if (event.key === 'Enter' && (event.target === box || !needCode)) {
        event.preventDefault();
        go();
      }
    }
    document.getElementById('thinkaCodeOk').onclick = go;
    document.getElementById('thinkaCodeCancel').onclick = cancel;
    if (box) {
      box.addEventListener('input', function() { msg.textContent = ''; });
    }
    document.addEventListener('keydown', onKey, true);
    (box || document.getElementById('thinkaCodeOk')).focus();
  }

  root.ThinkaTeacherCode = {
    ATTRS: ATTRS,
    input: input,
    mask: mask,
    value: value,
    clear: clear,
    check: check,
    codeOn: codeOn,
    ensureCss: ensureCss,
    ask: ask
  };
  if (root.document) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', ensureCss);
    } else {
      ensureCss();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
