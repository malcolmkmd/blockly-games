/**
 * Unified Thinka Code Blocks — shared puzzle-piece visual classification +
 * drag-to-add, drag-to-reorder, drag-to-remove, and keyboard reorder across
 * all custom block-instruction games and lesson activities.
 *
 * Tap-to-add click handlers stay 100% intact for first-time computer users.
 */
(function(root) {
  'use strict';

  var registries = new WeakMap();
  var allConfigs = [];
  var dragState = null;
  var dropSlotEl = null;

  function ensureDropSlot() {
    if (!dropSlotEl) {
      dropSlotEl = document.createElement('div');
      dropSlotEl.className = 'tb-drop-slot';
      dropSlotEl.setAttribute('aria-hidden', 'true');
      dropSlotEl.appendChild(document.createElement('span')).className = 'tb-drop-label';
    }
    return dropSlotEl;
  }

  /**
   * The words on a block, as a child reads them: no grip, step number or ×,
   * and a drop-down counts only its chosen option.
   */
  function blockWords(el) {
    var out = [];
    (function walk(node) {
      if (!node) return;
      if (node.nodeType === 3) { out.push(node.nodeValue); return; }
      if (node.nodeType !== 1) return;
      var tag = node.tagName;
      if (node.classList && (node.classList.contains('tb-grip') || node.classList.contains('tt-step-num') ||
          node.classList.contains('tb-nested') || node.classList.contains('tb-c-body'))) return;
      if (tag === 'BUTTON' && node !== el) return;
      if (tag === 'SELECT') {
        var opt = node.options && node.options[node.selectedIndex];
        out.push(opt ? opt.text : '');
        return;
      }
      if (tag === 'INPUT') { out.push(node.value || ''); return; }
      for (var i = 0; i < node.childNodes.length; i++) walk(node.childNodes[i]);
    })(el);
    return out.join(' ').replace(/[+×✕]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  /**
   * The insertion preview: a tinted ghost of the block being dragged, with its
   * words in full, in the gap where it will land. The blocks around it move
   * apart, so nothing is ever drawn on top of another block's label.
   */
  function dressDropSlot(slot) {
    var src = dragState && (dragState.btn || dragState.row);
    var cat = src ? (src.getAttribute('data-tb-cat-resolved') || 'move') : 'move';
    var words = src ? blockWords(src) : '';
    slot.className = 'tb-drop-slot tb-cat--' + cat;
    var label = slot.firstChild;
    if (label && label.textContent !== words) label.textContent = words;
  }

  function clearDropSlot() {
    if (dropSlotEl && dropSlotEl.parentNode) {
      dropSlotEl.parentNode.removeChild(dropSlotEl);
    }
    document.querySelectorAll('.tb-drop-active').forEach(function(el) {
      el.classList.remove('tb-drop-active');
    });
  }

  function snapSfx() {
    try {
      if (root.ThinkaSfx && typeof root.ThinkaSfx.click === 'function') {
        root.ThinkaSfx.click();
      }
    } catch (_) {}
  }

  /**
   * Classify a block element into one of the 7 unified Signal & Paper
   * categories matching Classic Blockly (thinka-blockly.js):
   *   move | turn | action | loop | logic | event | value
   */
  function classifyBlock(el) {
    if (!el) return { cat: 'move', shape: 'stmt' };
    var explicit = el.getAttribute('data-tb-cat');
    var cls = String(el.className || '').toLowerCase();
    var add = String(el.getAttribute('data-add') || el.getAttribute('data-type') || el.getAttribute('data-step') || '').toLowerCase();
    var text = '';
    (function collect(node) {
      if (!node) return;
      if (node.nodeType === 3) { text += ' ' + node.nodeValue; return; }
      if (node.nodeType !== 1) return;
      if (node.classList && (node.classList.contains('tt-step-num') || node.classList.contains('tb-grip'))) return;
      for (var i = 0; i < node.childNodes.length; i++) collect(node.childNodes[i]);
    })(el);
    if (!text) text = String(el.textContent || '');
    text = text.toLowerCase();
    var combined = add + ' ' + text;

    var hasNested = !!(el.querySelector && el.querySelector('.fb-nested, .cb-nested, .tb-nested, .tb-c-body, .td-loopbody, .tb-block-body, .cb-block-body'));
    var isDefine = /\b(define_|my\s+.*plan|is:|make\s+your\s+own)\b/.test(combined);
    var isLoop = /\b(repeat|while|until|for_each|for each|forever|loop)\b/.test(combined) ||
                 /\b(td-block--repeat|td-block--forever|is-loop)\b/.test(cls);
    var isLogic = /\b(if_else|if_cond|if_dry|if_ripe|if_low|if_ns|if_ew|if_amb|if_ped|if_power|if_and|if_or|if\b|else\b|otherwise|check_parity|parity|sensor|pl-block--if)\b/.test(combined) ||
                  /\b(pl-block--if|is-if)\b/.test(cls);
    var isEvent = isDefine ||
                  /\b(when\b|on_beat|on beat|every\s+4th|double_hurdle|start\b|click\b|rr-block--when|rr-block--combo|rr-block--beat)\b/.test(combined) ||
                  /\b(rt-block--say)\b/.test(cls);
    var isTurn = /\b(turn|left|right|rotate|angle|aim|mirror|tilt|pivot|face)\b|↺|↻/.test(combined) ||
                 /\b(rt-block--turn|pl-block--turn|td-block--turn)\b/.test(cls);
    var isValue = /\b(set_bit|flip_bit|set_tempo|tempo|speed|wait|rest|shift_letter|uncaesar|xor_byte|set\b|change\b|colour|color|number|backdrop|sound|caption|label|title)\b/.test(combined) ||
                  /\b(pp-block--var|rr-block--speed|is-rule)\b/.test(cls);
    var isAction = /\b(plant|water|harvest|recharge|paint|sticker|eyes|pack|bolt|play_|kick|snare|logdrum|marimba|grid8|fire|laser|shoot|pass|dribble|tackle|celebrate|decode|ascii|say|sparkle|jump|duck|crosswalk|solar|pick|feed|pet|sleep|wash|dance|actor|prop|fx|effect|talk|speak|call_)\b/.test(combined) ||
                   /\b(fb-block--farm|pp-block--act|pl-block--water|pl-block--pick)\b/.test(cls);

    var cat = explicit || 'move';
    if (!explicit) {
      if (isLoop) cat = 'loop';
      else if (isLogic) cat = 'logic';
      else if (isEvent) cat = 'event';
      else if (isTurn) cat = 'turn';
      else if (isAction) cat = 'action';
      else if (isValue) cat = 'value';
      else cat = 'move';
    }

    var shape = 'stmt';
    if (hasNested) {
      shape = 'c';
    } else if (isDefine || /\b(rr-block--when|rr-block--combo|rr-block--beat)\b/.test(cls)) {
      shape = 'hat';
    } else if (isLoop || isLogic) {
      shape = 'ctrl-inline';
    }

    return { cat: cat, shape: shape };
  }

  function applyBlockClasses(el, isPalette, idx, total) {
    if (!el || el.nodeType !== 1) return;
    if (el.classList.contains('tt-empty') || el.classList.contains('tb-drop-slot')) return;
    if (el.classList.contains('fb-empty') || el.classList.contains('cb-empty') ||
        el.classList.contains('tb-empty') || el.classList.contains('pp-empty') ||
        el.classList.contains('rr-empty') || el.classList.contains('bl-empty') ||
        el.classList.contains('lv-empty') || el.classList.contains('rs-empty')) return;

    var info = classifyBlock(el);
    el.classList.add('tb-block');
    el.classList.remove(
      'tb-cat--move', 'tb-cat--turn', 'tb-cat--action',
      'tb-cat--loop', 'tb-cat--logic', 'tb-cat--event', 'tb-cat--value',
      'tb-block--hat', 'tb-block--c', 'tb-block--ctrl-inline'
    );
    el.classList.add('tb-cat--' + info.cat);
    el.setAttribute('data-tb-cat-resolved', info.cat);

    if (info.shape === 'c' && !isPalette) {
      el.classList.add('tb-block--c');
    } else if (info.shape === 'hat') {
      el.classList.add('tb-block--hat');
    } else if (info.shape === 'ctrl-inline' && !isPalette) {
      el.classList.add('tb-block--ctrl-inline');
    }

    if (!isPalette && typeof idx === 'number') {
      // Descending z-index so upper block's bottom puzzle tab sits inside lower block's top notch.
      var z = Math.max(1, (total || 50) - idx + 2);
      if (!el.classList.contains('is-running-step') && !el.classList.contains('is-failed-step')) {
        el.style.zIndex = String(z);
      }
      el.setAttribute('data-tb-idx', String(idx));
    }

    // Recurse into nested C-block bodies
    var nested = el.querySelector && el.querySelector(':scope > .fb-nested, :scope > .cb-nested, :scope > .tb-nested, :scope > .tb-c-body, :scope > .tb-block-body, :scope > .cb-block-body');
    if (nested) {
      var kids = Array.prototype.slice.call(nested.children).filter(function(c) {
        return !c.classList.contains('tt-empty') && !c.classList.contains('tb-drop-slot');
      });
      kids.forEach(function(child, ci) {
        applyBlockClasses(child, false, ci, kids.length);
      });
    }
  }

  function enhancePalette(palEl) {
    if (!palEl) return;
    palEl.classList.add('tb-palette');
    var btns = palEl.querySelectorAll(':scope > button, :scope > .rt-chip');
    btns.forEach(function(btn) {
      applyBlockClasses(btn, true);
      if (btn.tagName === 'BUTTON' && !btn.getAttribute('data-tb-drag-wired')) {
        btn.setAttribute('data-tb-drag-wired', '1');
        btn.setAttribute('draggable', 'true');
        btn.addEventListener('dragstart', function(ev) {
          dragState = {
            kind: 'palette',
            btn: btn,
            addKey: btn.getAttribute('data-add') || '',
            paletteEl: palEl
          };
          markLifted(btn);
          if (ev.dataTransfer) {
            ev.dataTransfer.effectAllowed = 'copy';
            try { ev.dataTransfer.setData('text/plain', dragState.addKey || 'block'); } catch (_) {}
          }
        });
        btn.addEventListener('dragend', function() {
          btn.classList.remove('tb-is-dragging');
          clearDropSlot();
          dragState = null;
        });
      }
    });
  }

  function getProgramRows(progEl) {
    return Array.prototype.slice.call(progEl.children).filter(function(c) {
      if (c.nodeType !== 1) return false;
      if (c.classList.contains('tb-drop-slot') || c.classList.contains('tt-empty')) return false;
      if (c.classList.contains('fb-empty') || c.classList.contains('cb-empty') ||
          c.classList.contains('tb-empty') || c.classList.contains('pp-empty') ||
          c.classList.contains('rr-empty') || c.classList.contains('bl-empty') ||
          c.classList.contains('lv-empty') || c.classList.contains('rs-empty')) return false;
      return true;
    });
  }

  function computeInsertIndex(progEl, clientY) {
    var rows = getProgramRows(progEl);
    for (var i = 0; i < rows.length; i++) {
      var rect = rows[i].getBoundingClientRect();
      if (clientY < rect.top + rect.height / 2) {
        return i;
      }
    }
    return rows.length;
  }

  function placeDropSlot(progEl, idx) {
    var slot = ensureDropSlot();
    dressDropSlot(slot);
    var rows = getProgramRows(progEl);
    // Only move the preview when the spot changes (no flicker, no re-render).
    if (idx >= rows.length) {
      if (slot.parentNode !== progEl || slot.nextElementSibling) progEl.appendChild(slot);
    } else if (slot.parentNode !== progEl || slot.nextElementSibling !== rows[idx]) {
      progEl.insertBefore(slot, rows[idx]);
    }
    // Keep the whole preview in view inside a scrolling program box.
    var box = progEl.getBoundingClientRect(), r = slot.getBoundingClientRect();
    if (progEl.scrollHeight > progEl.clientHeight + 1) {
      if (r.bottom > box.bottom - 4) progEl.scrollTop += Math.ceil(r.bottom - box.bottom + 8);
      else if (r.top < box.top + 4) progEl.scrollTop -= Math.ceil(box.top - r.top + 8);
    }
  }

  /**
   * Mark the lifted block a moment after dragstart: Chrome and Safari take
   * the picture under the finger during dragstart, so the block the child
   * carries stays bright, with its words fully readable.
   */
  function markLifted(el) {
    root.setTimeout(function() {
      if (dragState && (dragState.btn === el || dragState.row === el)) el.classList.add('tb-is-dragging');
    }, 0);
  }

  function performReorder(progEl, fromIdx, toIdx) {
    var cfg = registries.get(progEl);
    if (cfg && typeof cfg.onReorder === 'function') {
      cfg.onReorder(fromIdx, toIdx);
      snapSfx();
      return true;
    }
    if (cfg && typeof cfg.getList === 'function') {
      var list = cfg.getList();
      if (!Array.isArray(list) || fromIdx < 0 || fromIdx >= list.length) return false;
      var clampedTo = Math.max(0, Math.min(list.length - 1, toIdx));
      if (clampedTo === fromIdx) return false;
      var item = list.splice(fromIdx, 1)[0];
      list.splice(clampedTo, 0, item);
      if (typeof cfg.render === 'function') cfg.render();
      if (root.ThinkaTutorial && typeof root.ThinkaTutorial.update === 'function') {
        root.ThinkaTutorial.update();
      }
      snapSfx();
      return true;
    }
    // Fallback DOM reorder when no model hook is registered
    var rows = getProgramRows(progEl);
    if (fromIdx < 0 || fromIdx >= rows.length) return false;
    var node = rows[fromIdx];
    var target = rows[Math.max(0, Math.min(rows.length - 1, toIdx))];
    if (!target || target === node) return false;
    if (toIdx > fromIdx) {
      progEl.insertBefore(node, target.nextSibling);
    } else {
      progEl.insertBefore(node, target);
    }
    enhanceProgram(progEl);
    snapSfx();
    return true;
  }

  function performRemove(progEl, idx) {
    var cfg = registries.get(progEl);
    if (cfg && typeof cfg.onRemove === 'function') {
      cfg.onRemove(idx);
      snapSfx();
      return true;
    }
    if (cfg && typeof cfg.getList === 'function') {
      var list = cfg.getList();
      if (!Array.isArray(list) || idx < 0 || idx >= list.length) return false;
      list.splice(idx, 1);
      if (typeof cfg.render === 'function') cfg.render();
      if (root.ThinkaTutorial && typeof root.ThinkaTutorial.update === 'function') {
        root.ThinkaTutorial.update();
      }
      snapSfx();
      return true;
    }
    var rows = getProgramRows(progEl);
    var rm = rows[idx] && rows[idx].querySelector('button[class$="-rm"], button[class$="-del"], button.rt-bx, button.tb-rm');
    if (rm) {
      rm.click();
      return true;
    }
    return false;
  }

  function performInsertFromPalette(progEl, btn, insertIdx) {
    if (!btn) return false;
    var cfg = registries.get(progEl);
    if (cfg && typeof cfg.onAdd === 'function') {
      cfg.onAdd(btn.getAttribute('data-add') || '', insertIdx);
      snapSfx();
      return true;
    }
    var listBefore = cfg && typeof cfg.getList === 'function' ? cfg.getList() : null;
    var prevLen = Array.isArray(listBefore) ? listBefore.length : -1;
    btn.click();
    var listAfter = cfg && typeof cfg.getList === 'function' ? cfg.getList() : null;
    if (Array.isArray(listAfter) && listAfter.length > prevLen && typeof insertIdx === 'number' && insertIdx < listAfter.length - 1) {
      var added = listAfter.pop();
      listAfter.splice(Math.max(0, insertIdx), 0, added);
      if (typeof cfg.render === 'function') cfg.render();
      if (root.ThinkaTutorial && typeof root.ThinkaTutorial.update === 'function') {
        root.ThinkaTutorial.update();
      }
    }
    snapSfx();
    return true;
  }

  function wireProgramDropzone(progEl) {
    if (!progEl || progEl.getAttribute('data-tb-drop-wired')) return;
    progEl.setAttribute('data-tb-drop-wired', '1');

    // A drop zone must accept dragenter too: entering a block's label would
    // otherwise end the drop target and the drop would never arrive.
    progEl.addEventListener('dragenter', function(ev) {
      if (dragState) ev.preventDefault();
    });

    progEl.addEventListener('dragover', function(ev) {
      if (!dragState) return;
      ev.preventDefault();
      if (ev.dataTransfer) {
        ev.dataTransfer.dropEffect = dragState.kind === 'palette' ? 'copy' : 'move';
      }
      progEl.classList.add('tb-drop-active');
      var idx = computeInsertIndex(progEl, ev.clientY);
      dragState.insertIdx = idx;
      dragState.overProgram = progEl;
      placeDropSlot(progEl, idx);
    });

    progEl.addEventListener('dragleave', function(ev) {
      if (!dragState) return;
      if (!progEl.contains(ev.relatedTarget)) {
        progEl.classList.remove('tb-drop-active');
        if (dragState.overProgram === progEl) {
          dragState.overProgram = null;
        }
      }
    });

    progEl.addEventListener('drop', function(ev) {
      if (!dragState) return;
      ev.preventDefault();
      var state = dragState;
      var idx = typeof state.insertIdx === 'number' ? state.insertIdx : computeInsertIndex(progEl, ev.clientY);
      clearDropSlot();
      dragState = null;

      if (state.kind === 'palette') {
        performInsertFromPalette(progEl, state.btn, idx);
      } else if (state.kind === 'row' && state.programEl === progEl) {
        var targetIdx = idx > state.fromIdx ? idx - 1 : idx;
        if (targetIdx !== state.fromIdx) {
          performReorder(progEl, state.fromIdx, targetIdx);
        }
      }
    });
  }

  function enhanceProgram(progEl) {
    if (!progEl) return;
    progEl.classList.add('tb-stack');
    wireProgramDropzone(progEl);
    var rows = getProgramRows(progEl);
    rows.forEach(function(row, idx) {
      applyBlockClasses(row, false, idx, rows.length);

      // Add subtle drag grip once (if not a lesson compact grid or already present)
      var isCompactLesson = progEl.classList.contains('rt-program') || progEl.classList.contains('ln-program');
      // (Any row head counts: re-running on every drag-over must never stack grips.)
      if (!isCompactLesson && !row.querySelector(':scope > .tb-grip, :scope > .fb-block-row > .tb-grip, :scope > .cb-block-row > .tb-grip, :scope > .tb-block-row > .tb-grip')) {
        var grip = document.createElement('span');
        grip.className = 'tb-grip';
        grip.setAttribute('aria-hidden', 'true');
        grip.title = 'Drag to move block';
        grip.textContent = '⋮⋮';
        var head = row.querySelector(':scope > .fb-block-row, :scope > .cb-block-row, :scope > .tb-block-row');
        if (head) head.insertBefore(grip, head.firstChild);
        else row.insertBefore(grip, row.firstChild);
      }

      if (!row.getAttribute('data-tb-row-wired')) {
        row.setAttribute('data-tb-row-wired', '1');
        row.setAttribute('draggable', 'true');
        if (!row.hasAttribute('tabindex')) row.setAttribute('tabindex', '0');

        row.addEventListener('dragstart', function(ev) {
          // Don't hijack dragging when interacting with an inline input/select
          if (ev.target && /^(SELECT|INPUT|OPTION|BUTTON)$/i.test(ev.target.tagName)) {
            ev.preventDefault();
            return;
          }
          var currentIdx = parseInt(row.getAttribute('data-tb-idx') || '-1', 10);
          dragState = {
            kind: 'row',
            row: row,
            fromIdx: currentIdx,
            programEl: progEl,
            overProgram: progEl
          };
          markLifted(row);
          if (ev.dataTransfer) {
            ev.dataTransfer.effectAllowed = 'move';
            try { ev.dataTransfer.setData('text/plain', String(currentIdx)); } catch (_) {}
          }
        });

        row.addEventListener('dragend', function(ev) {
          row.classList.remove('tb-is-dragging', 'tb-is-removing');
          var st = dragState;
          clearDropSlot();
          dragState = null;
          // If dropped well outside the program container, treat as drag-to-remove
          if (st && st.kind === 'row' && st.row === row && !st.overProgram && ev.clientX && ev.clientY) {
            var rect = progEl.getBoundingClientRect();
            var outside = ev.clientX < rect.left - 36 || ev.clientX > rect.right + 36 ||
                          ev.clientY < rect.top - 36 || ev.clientY > rect.bottom + 36;
            if (outside) {
              performRemove(progEl, st.fromIdx);
            }
          }
        });

        // A drop-down or text box inside a block must work like a normal one.
        // Some browsers (Safari, older Chrome) let a draggable row swallow the
        // press, so the list never opens or a far-down choice (Movie 2.0's
        // Mountains) cannot be picked. The row stops being draggable while a
        // control is in use, and drags again once the choice is made.
        var FORM_TAGS = /^(SELECT|INPUT|OPTION|TEXTAREA)$/i;
        var restoreDrag = function() {
          if (row.getAttribute('draggable') === 'false') row.setAttribute('draggable', 'true');
        };
        row.addEventListener('pointerdown', function(ev) {
          if (ev.target && FORM_TAGS.test(ev.target.tagName)) {
            row.setAttribute('draggable', 'false');
          }
        }, true);
        row.addEventListener('change', restoreDrag);
        row.addEventListener('focusout', restoreDrag);

        // Keyboard reorder: Alt+ArrowUp / Alt+ArrowDown
        row.addEventListener('keydown', function(ev) {
          if (!ev.altKey) return;
          var currentIdx = parseInt(row.getAttribute('data-tb-idx') || '-1', 10);
          if (ev.key === 'ArrowUp' && currentIdx > 0) {
            ev.preventDefault();
            performReorder(progEl, currentIdx, currentIdx - 1);
          } else if (ev.key === 'ArrowDown') {
            ev.preventDefault();
            performReorder(progEl, currentIdx, currentIdx + 1);
          }
        });
      }
    });
  }

  function enhanceAll(scope) {
    var rootEl = scope || document;
    rootEl.querySelectorAll('.tt-palette, .rt-palette').forEach(enhancePalette);
    rootEl.querySelectorAll('.tt-program, .rt-program, .ln-program, .ln-steps').forEach(enhanceProgram);
  }

  function observeElement(el, fn) {
    if (!el || el.getAttribute('data-tb-observed')) return;
    el.setAttribute('data-tb-observed', '1');
    var mo = new MutationObserver(function() {
      mo.disconnect();
      fn(el);
      mo.observe(el, { childList: true, subtree: false });
    });
    fn(el);
    mo.observe(el, { childList: true, subtree: false });
  }

  function autoWire(scope) {
    var rootEl = scope || document;
    rootEl.querySelectorAll('.tt-palette, .rt-palette').forEach(function(el) {
      observeElement(el, enhancePalette);
    });
    rootEl.querySelectorAll('.tt-program, .rt-program, .ln-program, .ln-steps').forEach(function(el) {
      observeElement(el, enhanceProgram);
    });
  }

  function register(cfg) {
    if (!cfg) return;
    allConfigs.push(cfg);
    var progEl = typeof cfg.program === 'string' ? document.querySelector(cfg.program) : cfg.program;
    var palEl = typeof cfg.palette === 'string' ? document.querySelector(cfg.palette) : cfg.palette;
    if (progEl) {
      registries.set(progEl, cfg);
      observeElement(progEl, enhanceProgram);
    }
    if (palEl) {
      observeElement(palEl, enhancePalette);
    }
  }

  function boot() {
    autoWire(document);
    // Watch body for dynamically mounted lesson views (lesson-play.html)
    if (document.body && !document.body.getAttribute('data-tb-body-obs')) {
      document.body.setAttribute('data-tb-body-obs', '1');
      var bodyMo = new MutationObserver(function() {
        autoWire(document);
      });
      bodyMo.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  root.ThinkaBlocks = {
    register: register,
    enhance: enhanceAll,
    classify: classifyBlock,
    words: blockWords,
    reorder: function(progElOrSel, fromIdx, toIdx) {
      var el = typeof progElOrSel === 'string' ? document.querySelector(progElOrSel) : progElOrSel;
      return el ? performReorder(el, fromIdx, toIdx) : false;
    },
    remove: function(progElOrSel, idx) {
      var el = typeof progElOrSel === 'string' ? document.querySelector(progElOrSel) : progElOrSel;
      return el ? performRemove(el, idx) : false;
    },
    insertFromPalette: function(progElOrSel, btnOrSel, insertIdx) {
      var el = typeof progElOrSel === 'string' ? document.querySelector(progElOrSel) : progElOrSel;
      var btn = typeof btnOrSel === 'string' ? document.querySelector(btnOrSel) : btnOrSel;
      return (el && btn) ? performInsertFromPalette(el, btn, insertIdx) : false;
    }
  };
})(window);
