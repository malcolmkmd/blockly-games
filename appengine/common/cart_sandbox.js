/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * ThinkaSandbox: runs a child's cart code (TIC(), twist(), score(),
 * chase()) inside JS-Interpreter (third-party/JS-Interpreter, the same
 * engine Pond uses), never with eval or new Function on the page.
 *
 * Why: in Week 8's Play-Swap a laptop plays a classmate's cart. The code
 * in that cart came over class sync, so it must not reach the page, its
 * storage or the network. JS-Interpreter keeps its own global object; the
 * only things the code can touch are the console calls listed in `api`
 * (cls, spr, rect, circ, print, btn, hit, sfx, rnd) and plain numbers.
 * Every call runs on a step budget, so a loop that never stops is caught
 * in one frame, and regular expressions are switched off.
 *
 * Studio Crew code uses let and const (ES2015). JS-Interpreter reads ES5,
 * so es5() swaps them for var in place, keeping every character position,
 * which keeps line numbers right for step mode and error lines.
 *
 * Works in the browser (window.Interpreter from compressed.js) and in Node
 * (build/test_launch.js loads compressed.js into a vm realm first).
 */
(function(root) {
  var STEP_BUDGET = 60000;
  var BOOT_BUDGET = 120000;
  var MAX_SRC = 16 * 1024;
  var MAX_TEXT = 64;

  function Interp() {
    return root.Interpreter || null;
  }

  /**
   * let / const → var (same length), skipping strings and comments.
   * Template strings are refused: the console never needed them.
   */
  function es5(src) {
    var s = String(src || '');
    var out = '';
    var i = 0;
    var n = s.length;
    while (i < n) {
      var ch = s.charAt(i);
      var next = s.charAt(i + 1);
      if (ch === '/' && next === '/') {
        var end = s.indexOf('\n', i);
        end = end === -1 ? n : end;
        out += s.slice(i, end);
        i = end;
        continue;
      }
      if (ch === '/' && next === '*') {
        var close = s.indexOf('*/', i + 2);
        close = close === -1 ? n : close + 2;
        out += s.slice(i, close);
        i = close;
        continue;
      }
      if (ch === '"' || ch === "'") {
        var j = i + 1;
        while (j < n && s.charAt(j) !== ch && s.charAt(j) !== '\n') {
          j += s.charAt(j) === '\\' ? 2 : 1;
        }
        out += s.slice(i, j + 1);
        i = j + 1;
        continue;
      }
      if (ch === '`') {
        return {ok: false, why: 'Use "quotes" for text: the console does not read `back-ticks`.', index: i};
      }
      if (/[A-Za-z_$]/.test(ch)) {
        var k = i;
        while (k < n && /[\w$]/.test(s.charAt(k))) {
          k++;
        }
        var word = s.slice(i, k);
        var prev = out.replace(/\s+$/, '').slice(-1);
        if (prev !== '.' && word === 'let') {
          out += 'var';
        } else if (prev !== '.' && word === 'const') {
          out += 'var  ';
        } else {
          out += word;
        }
        i = k;
        continue;
      }
      out += ch;
      i++;
    }
    return {ok: true, text: out};
  }

  function lineAt(text, index) {
    if (!(index >= 0)) {
      return -1;
    }
    return String(text).slice(0, index).split('\n').length - 1;
  }

  var MAX_VALUE = 8 * 1024;

  /**
   * A plain value from inside the sandbox: objects come out as a small
   * JSON copy (functions dropped). Anything circular (the interpreter's
   * own global, say) or bigger than 8 KB comes out as null, so a hostile
   * cart can never hand the page a live or huge object.
   */
  function toNative(interp, value) {
    if (value === null || value === undefined || typeof value !== 'object') {
      return value;
    }
    try {
      if (value.class === 'Function') {
        return null;
      }
      var out = interp.pseudoToNative(value);
      if (typeof out === 'function') {
        return null;
      }
      var text = JSON.stringify(out);
      if (typeof text !== 'string' || text.length > MAX_VALUE) {
        return null;
      }
      return JSON.parse(text);
    } catch (err) {
      return null;
    }
  }

  function errName(err) {
    var msg = String(err && err.message || err || 'error');
    var name = String(err && err.name || '');
    if (name && name !== 'Error' && msg.indexOf(name) !== 0) {
      return name + ': ' + msg;
    }
    return msg;
  }

  function friendly(err) {
    var msg = errName(err);
    var m = /Cannot read propert(?:y|ies) .*?['"]?([A-Za-z_$][\w$]*)['"]? of undefined/.exec(msg) ||
        /TypeError: .*?undefined.*?['"]([A-Za-z_$][\w$]*)['"]/.exec(msg);
    if (/undefined/.test(msg) && /propert/i.test(msg)) {
      return 'Crash: something was undefined when the code read .' + (m ? m[1] : 'x') + '. An index past the end of the array?';
    }
    if (/is not defined/.test(msg)) {
      return 'Crash: ' + msg.replace(/^ReferenceError: /, '') + '. Check the spelling.';
    }
    return 'Crash: ' + msg.replace(/^Error: /, '');
  }

  /**
   * Boot a program. opts: {consts: {NAME: number|string}, api: {name: fn},
   * budget, bootBudget}. api functions receive plain values (objects come
   * through as {x, y, …} copies) and must return plain values.
   * Returns {ok, why, line, frame(), call(name, args), get(name), has(name), trace()}.
   */
  function boot(src, opts) {
    var o = opts || {};
    var I = Interp();
    if (!I) {
      return {ok: false, why: 'The safe runner is missing (JS-Interpreter).', line: -1};
    }
    var text = String(src || '');
    if (text.length > MAX_SRC) {
      return {ok: false, why: 'The program is too long for the console.', line: -1};
    }
    var conv = es5(text);
    if (!conv.ok) {
      return {ok: false, why: conv.why, line: lineAt(text, conv.index)};
    }
    var api = o.api || {};
    var consts = o.consts || {};
    var budget = Number(o.budget) || STEP_BUDGET;
    var interp;
    function init(it, global) {
      Object.keys(api).forEach(function(name) {
        if (!/^[A-Za-z_$][\w$]*$/.test(name) || typeof api[name] !== 'function') {
          return;
        }
        var fn = api[name];
        it.setProperty(global, name, it.createNativeFunction(function() {
          var args = [];
          for (var a = 0; a < arguments.length; a++) {
            args.push(toNative(it, arguments[a]));
          }
          var res = fn.apply(null, args);
          if (res === null || res === undefined || typeof res === 'number' || typeof res === 'boolean') {
            return res;
          }
          if (typeof res === 'string') {
            return res.slice(0, MAX_TEXT);
          }
          return it.nativeToPseudo(JSON.parse(JSON.stringify(res)));
        }));
      });
      Object.keys(consts).forEach(function(name) {
        var v = consts[name];
        if (/^[A-Za-z_$][\w$]*$/.test(name) && (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean')) {
          it.setProperty(global, name, v);
        }
      });
    }
    try {
      interp = new I(conv.text, init);
    } catch (err) {
      var pos = err && err.pos;
      return {ok: false, why: 'The console can\'t read it: ' + String(err.message || err).replace(/\s*\(\d+:\d+\)$/, ''),
        line: pos >= 0 ? lineAt(text, pos) : -1};
    }
    interp.REGEXP_MODE = 0;
    var dead = '';
    var lastLine = -1;
    var lines = null;

    function run(limit) {
      var n = 0;
      var stack = interp.getStateStack();
      try {
        for (;;) {
          var top = stack[stack.length - 1];
          if (top && top.node && top.node.start >= 0 && top.node.type !== 'Program') {
            lastLine = lineAt(conv.text, top.node.start);
            if (lines && (!lines.length || lines[lines.length - 1] !== lastLine)) {
              lines.push(lastLine);
            }
          }
          if (!interp.step()) {
            break;
          }
          if (++n > limit) {
            dead = 'A loop ran too long in one frame. Does its count ever stop?';
            return {ok: false, why: dead, line: lastLine, loop: true};
          }
          stack = interp.getStateStack();
        }
      } catch (err) {
        dead = friendly(err);
        return {ok: false, why: dead, line: lastLine};
      }
      return {ok: true, steps: n};
    }

    var first = run(Number(o.bootBudget) || BOOT_BUDGET);
    if (!first.ok) {
      return {ok: false, why: first.why, line: first.line};
    }

    function has(name) {
      try {
        return interp.hasProperty(interp.globalObject, name);
      } catch (err) {
        return false;
      }
    }

    function get(name) {
      if (!has(name)) {
        return undefined;
      }
      var v = interp.getProperty(interp.globalObject, name);
      if (v && typeof v === 'object' && v.class === 'Function') {
        return 'function';
      }
      return toNative(interp, v);
    }

    function call(name, args) {
      if (dead) {
        return {ok: false, why: dead, line: lastLine};
      }
      if (!/^[A-Za-z_$][\w$]*$/.test(name) || get(name) !== 'function') {
        return {ok: false, why: 'Keep ' + name + '() as its own function.', line: -1, missing: true};
      }
      var list = (args || []).map(function(a) {
        return JSON.stringify(a === undefined ? null : a);
      }).join(', ');
      interp.appendCode(name + '(' + list + ');');
      var res = run(budget);
      if (!res.ok) {
        return res;
      }
      return {ok: true, value: toNative(interp, interp.value), steps: res.steps};
    }

    return {
      ok: true,
      why: '',
      line: -1,
      src: text,
      has: has,
      get: get,
      call: call,
      /** One frame: TIC() on the budget. */
      frame: function() {
        return call('TIC', []);
      },
      /** Run one call and record the order of lines it ran (step mode). */
      trace: function(name, args) {
        lines = [];
        var res = call(name || 'TIC', args || []);
        var out = lines;
        lines = null;
        res.lines = out;
        return res;
      },
      dead: function() {
        return dead;
      }
    };
  }

  root.ThinkaSandbox = {
    STEP_BUDGET: STEP_BUDGET,
    es5: es5,
    lineAt: lineAt,
    boot: boot,
    available: function() {
      return !!Interp();
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
