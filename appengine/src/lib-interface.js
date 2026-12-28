/**
 * @license
 * Copyright 2013 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @fileoverview Common support code for games that embed Blockly.
 * @author fraser@google.com (Neil Fraser)
 */
'use strict';

goog.provide('BlocklyInterface');

goog.require('Blockly');
goog.require('Blockly.ContextMenuItems');
goog.require('Blockly.geras.Renderer');
goog.require('Blockly.InsertionMarkerManager');
goog.require('Blockly.ShortcutItems');
goog.require('Blockly.Xml');
goog.require('Blockly.connectionTypes');
goog.require('BlocklyGames');
goog.require('BlocklyGames.DeleteArea');


/**
 * Blockly's main workspace.
 * @type Blockly.WorkspaceSvg
 */
BlocklyInterface.workspace = null;

/**
 * Text editor (used as an alternative to Blockly in advanced apps).
 * @type Object
 */
BlocklyInterface.editor = null;

/**
 * Is the blocks editor disabled due to the JS editor having control?
 * @type boolean
 */
BlocklyInterface.blocksDisabled = false;

/**
 * User's code (XML or JS) from the editor (Blockly or ACE) from previous
 * execution.
 * @type string
 */
BlocklyInterface.executedCode = '';

/**
 * Additional parameter to append when moving to next level.
 * @type string
 */
BlocklyInterface.nextLevelParam = '';

/**
 * Common startup tasks for all apps.
 * @param {string} title Text for the page title.
 */
BlocklyInterface.init = function(title) {
  BlocklyGames.init(title);

  const languageMenu = BlocklyGames.getElementById('languageMenu');
  if (languageMenu) {
    languageMenu.addEventListener('change',
        BlocklyInterface.changeLanguage, true);
  }
};

/**
 * Load blocks saved in session/local storage.
 * @param {string} defaultXml Text representation of default blocks.
 * @param {boolean|!Function} inherit If true or a function, load blocks from
 *     previous level.  If a function, call it to modify the inherited blocks.
 */
BlocklyInterface.loadBlocks = function(defaultXml, inherit) {
  // Language switching stores the blocks during the reload.
  let loadOnce;
  try {
    loadOnce = window.sessionStorage.loadOnceBlocks;
  } catch (e) {
    // Firefox sometimes throws a SecurityError when accessing sessionStorage.
    // Restarting Firefox fixes this, so it looks like a bug.
  }
  if (loadOnce) {
    delete window.sessionStorage.loadOnceBlocks;
  }

  const savedLevel =
      BlocklyGames.loadFromLocalStorage(BlocklyGames.storageName,
                                        BlocklyGames.LEVEL);
  let inherited = inherit &&
      BlocklyGames.loadFromLocalStorage(BlocklyGames.storageName,
                                        BlocklyGames.LEVEL - 1);
  if (inherited && typeof inherit === 'function') {
    inherited = inherit(inherited);
  }

  const restore = loadOnce || savedLevel || inherited || defaultXml;
  if (restore) {
    BlocklyInterface.setCode(restore);
  }
};

/**
 * Called by the ACE editor on every change (lib-ace.js).  Upstream used it to
 * drop a cloud-storage key from the URL; this offline build has no cloud
 * storage, but ACE still needs a function here or every edit throws.
 */
BlocklyInterface.codeChanged = function() {};

/**
 * Set the given code (XML or JS) to the editor (Blockly or ACE).
 * @param {string} code XML or JS code.
 */
BlocklyInterface.setCode = function(code) {
  if (BlocklyInterface.editor) {
    // Text editor.
    BlocklyInterface.editor['setValue'](code, -1);
  } else {
    // Blockly editor.
    const xml = Blockly.Xml.textToDom(code);
    // Clear the workspace to avoid merge.
    BlocklyInterface.workspace.clear();
    Blockly.Xml.domToWorkspace(xml, BlocklyInterface.workspace);
    BlocklyInterface.workspace.clearUndo();
  }
};

/**
 * Get the user's code (XML or JS) from the editor (Blockly or ACE).
 * @returns {string} XML or JS code.
 */
BlocklyInterface.getCode = function() {
  let text;
  if (BlocklyInterface.blocksDisabled) {
    // Text editor.
    text = BlocklyInterface.editor['getValue']();
  } else {
    // Blockly editor.
    const xml = Blockly.Xml.workspaceToDom(BlocklyInterface.workspace, true);
    // Remove x/y coordinates from XML if there's only one block stack.
    // There's no reason to store this, removing it helps with anonymity.
    if (BlocklyInterface.workspace.getTopBlocks(false).length === 1 &&
        xml.querySelector) {
      const block = xml.querySelector('block');
      if (block) {
        block.removeAttribute('x');
        block.removeAttribute('y');
      }
    }
    text = Blockly.Xml.domToText(xml);
  }
  return text;
};

/**
 * The Thinka skin (common/thinka-blockly.css) draws block text in bold 12pt
 * Andika, but Blockly sizes fields with its own 11pt sans-serif.  Longer
 * labels ("has no crate yet") then spill past their box and get cut off.
 * Measure with the same font the skin draws.
 * @private
 */
BlocklyInterface.matchThinkaFont_ = function() {
  if (!document.body || !document.body.classList.contains('thinka-blocks')) {
    return;
  }
  const proto = Blockly.blockRendering.ConstantProvider.prototype;
  if (proto.thinkaFontMatched_) {
    return;
  }
  proto.thinkaFontMatched_ = true;
  const setFontConstants = proto.setFontConstants_;
  proto.setFontConstants_ = function() {
    this.FIELD_TEXT_FONTSIZE = 12;
    this.FIELD_TEXT_FONTWEIGHT = 'bold';
    this.FIELD_TEXT_FONTFAMILY = 'Andika, sans-serif';
    setFontConstants.call(this);
  };
};

/**
 * Thinka skin block scale: bigger blocks that small hands can grab, in both
 * the flyout/toolbox (which copies the workspace scale) and the workspace.
 * Text is measured in the same bold Andika the skin draws (matchThinkaFont_),
 * and scaling is a plain SVG transform, so labels still fit their boxes.
 * @const {number}
 */
BlocklyInterface.THINKA_BLOCK_SCALE = 1.2;

/**
 * On Thinka-skinned pages, start the workspace at THINKA_BLOCK_SCALE or more.
 * Levels that already ask for a bigger start scale (early Maze stages) keep it.
 * @param {!Object} options Dictionary of Blockly options (changed in place).
 * @private
 */
BlocklyInterface.applyThinkaScale_ = function(options) {
  if (!document.body || !document.body.classList.contains('thinka-blocks')) {
    return;
  }
  const given = options['zoom'];
  const zoom = {};
  if (given) {
    for (const key in given) {
      zoom[key] = given[key];
    }
  }
  const start = zoom['startScale'] === undefined ? 1 : Number(zoom['startScale']);
  zoom['startScale'] = Math.max(start || 1, BlocklyInterface.THINKA_BLOCK_SCALE);
  options['zoom'] = zoom;
};

/**
 * Page rectangle of an element as a plain object with quoted keys, so that
 * uncompiled scripts (the Thinka tutorial coach) can read it.
 * @param {Element} el Element or SVG node.
 * @returns {Object} Rectangle, or null.
 * @private
 */
BlocklyInterface.plainRect_ = function(el) {
  if (!el || !el.getBoundingClientRect) {
    return null;
  }
  const r = el.getBoundingClientRect();
  if (!(r.width > 0 && r.height > 0)) {
    return null;
  }
  return {'left': r.left, 'top': r.top, 'width': r.width, 'height': r.height,
    'right': r.right, 'bottom': r.bottom};
};

/**
 * Rectangle of a block's own shape (not the blocks nested inside it).
 * @param {Blockly.BlockSvg} block Rendered block.
 * @returns {Object} Rectangle, or null.
 * @private
 */
BlocklyInterface.blockShapeRect_ = function(block) {
  const svg = block && block.getSvgRoot && block.getSvgRoot();
  if (!svg) {
    return null;
  }
  let path = null;
  for (let i = 0; i < svg.childNodes.length; i++) {
    const child = svg.childNodes[i];
    if (child.classList && child.classList.contains('blocklyPath')) {
      path = child;
      break;
    }
  }
  return BlocklyInterface.plainRect_(path || svg);
};

/**
 * Plain-data view of a block and the blocks connected below/inside it.
 * @param {Blockly.Block} block First block of a stack.
 * @returns {!Array<!Object>} One node per block in the stack.
 * @private
 */
BlocklyInterface.plainStack_ = function(block) {
  const list = [];
  let guard = 0;
  while (block && guard++ < 500) {
    const fields = {};
    const inputs = {};
    for (const input of block.inputList) {
      for (const field of input.fieldRow) {
        if (field.name) {
          fields[field.name] = field.getValue();
        }
      }
      const target = input.connection && input.connection.targetBlock();
      if (input.name && target) {
        inputs[input.name] = input.type === Blockly.connectionTypes.NEXT_STATEMENT ?
            BlocklyInterface.plainStack_(target) :
            [BlocklyInterface.plainStack_(target)[0]];
      }
    }
    list.push({'id': block.id, 'type': block.type, 'fields': fields,
      'inputs': inputs, 'shadow': block.isShadow()});
    block = block.getNextBlock();
  }
  return list;
};

/**
 * The flyout (simple toolbox or open category), if one is showing.
 * @returns {Blockly.Flyout} Flyout, or null.
 * @private
 */
BlocklyInterface.shownFlyout_ = function() {
  const ws = BlocklyInterface.workspace;
  const flyout = ws && ws.getFlyout();
  return flyout && flyout.isVisible() ? flyout : null;
};

/**
 * First block of a type in the open flyout; with `value`, only one whose
 * own fields (or the fields of blocks inside it) include that value.
 * @param {string} type Block type.
 * @param {*=} value Field value to match, if any.
 * @returns {Blockly.BlockSvg} Flyout block, or null.
 * @private
 */
BlocklyInterface.flyoutBlock_ = function(type, value) {
  const flyout = BlocklyInterface.shownFlyout_();
  if (!flyout) return null;
  for (const block of flyout.getWorkspace().getTopBlocks(true)) {
    if (block.type !== type) continue;
    if (value === undefined || value === null) return block;
    for (const part of block.getDescendants(false)) {
      for (const input of part.inputList) {
        for (const field of input.fieldRow) {
          if (field.name && String(field.getValue()) === String(value)) {
            return block;
          }
        }
      }
    }
  }
  return null;
};

/**
 * Inject Blockly workspace into page.
 * @param {!Object} options Dictionary of Blockly options.
 */
BlocklyInterface.injectBlockly = function(options) {
  const toolbox = BlocklyGames.getElementById('toolbox');
  if (toolbox) {
    options['toolbox'] = toolbox;
  }
  options['media'] = 'third-party/blockly/media/';
  options['oneBasedIndex'] = false;
  BlocklyInterface.installDragDeleteFix_();
  BlocklyInterface.matchThinkaFont_();
  BlocklyInterface.applyThinkaScale_(options);
  BlocklyInterface.workspace = Blockly.inject('blockly', options);
  const byId = function(id) {
    return BlocklyInterface.workspace ?
        BlocklyInterface.workspace.getBlockById(id) : null;
  };
  // Advanced compilation renames everything inside Blockly, so plain scripts
  // (Phaser game shells, the tutorial coach, browser tests) read the
  // workspace through these quoted names only.
  window['ThinkaBlocklyBridge'] = {
    'ready': true,
    'getCode': function() { return BlocklyInterface.getCode(); },
    'setCode': function(c) { BlocklyInterface.setCode(c); },
    'resize': function() {
      if (BlocklyInterface.workspace) Blockly.svgResize(BlocklyInterface.workspace);
      if (BlocklyInterface.editor && BlocklyInterface.editor['resize']) BlocklyInterface.editor['resize']();
    },
    'onChange': function(fn) {
      if (BlocklyInterface.workspace) BlocklyInterface.workspace.addChangeListener(fn);
    },
    /** Current workspace zoom (block scale). */
    'scale': function() {
      return BlocklyInterface.workspace ? BlocklyInterface.workspace.scale : 0;
    },
    /** Every stack on the workspace, top to bottom, as plain data. */
    'program': function() {
      const ws = BlocklyInterface.workspace;
      if (!ws) return [];
      return ws.getTopBlocks(true).map(function(top) {
        return BlocklyInterface.plainStack_(top);
      });
    },
    /** Number of blocks on the workspace (shadow blocks not counted). */
    'blockCount': function() {
      const ws = BlocklyInterface.workspace;
      if (!ws) return 0;
      return ws.getAllBlocks(false).filter(function(b) {
        return !b.isShadow();
      }).length;
    },
    /** Page rectangle of a workspace block's own shape. */
    'blockRect': function(id) {
      return BlocklyInterface.blockShapeRect_(byId(id));
    },
    /** Page rectangle of a field (e.g. the "90°" on a block). */
    'fieldRect': function(id, name) {
      const block = byId(id);
      const field = block && block.getField(name);
      return field ? BlocklyInterface.plainRect_(field.getSvgRoot()) : null;
    },
    /**
     * Light up the block that is running now (null clears).  Guided-flow
     * live run highlight; the Phaser shells walk it through the program.
     */
    'highlightBlock': function(id) {
      const ws = BlocklyInterface.workspace;
      if (!ws) return;
      try {
        ws.highlightBlock(id && byId(id) ? id : null);
      } catch (e) {}
    },
    /** SVG group of a workspace block (for highlight classes), or null. */
    'blockSvg': function(id) {
      const block = byId(id);
      return block && block.getSvgRoot ? block.getSvgRoot() : null;
    },
    /**
     * SVG group of the first flyout block of this type (and, if given, with
     * a field set to `value`, e.g. the "path to the right" variant).
     */
    'flyoutBlockSvg': function(type, value) {
      const block = BlocklyInterface.flyoutBlock_(type, value);
      return block ? block.getSvgRoot() : null;
    },
    /** Scroll the flyout so that block shows ("New block!" spotlight). */
    'revealFlyoutBlock': function(type, value) {
      const flyout = BlocklyInterface.shownFlyout_();
      const block = BlocklyInterface.flyoutBlock_(type, value);
      if (!flyout || !block) return false;
      const ws = flyout.getWorkspace();
      const bar = ws.scrollbar;
      if (!bar || !ws.getMetricsManager) return false;
      const mm = ws.getMetricsManager();
      const scroll = mm.getScrollMetrics();
      const view = mm.getViewMetrics();
      const top = block.getRelativeToSurfaceXY().y * ws.scale - scroll.top;
      const height = block.getHeightWidth().height * ws.scale;
      const now = view.top - scroll.top;
      if (top >= now && top + height <= now + view.height) return true;
      bar.setY(Math.max(0, top - 12));
      return true;
    },
    /** Swap the toolbox (XML text), e.g. when a Phaser level changes. */
    'updateToolbox': function(xml) {
      const ws = BlocklyInterface.workspace;
      if (!ws || !xml) return false;
      try {
        ws.updateToolbox(xml);
        return true;
      } catch (e) {
        return false;
      }
    },
    /** Is a flyout showing (always true for a simple toolbox)? */
    'flyoutShown': function() {
      return !!BlocklyInterface.shownFlyout_();
    },
    /** Page rectangle of the first flyout block of this type, if showing. */
    'flyoutBlockRect': function(type) {
      const flyout = BlocklyInterface.shownFlyout_();
      if (!flyout) return null;
      const blocks = flyout.getWorkspace().getTopBlocks(true);
      for (const block of blocks) {
        if (block.type === type) {
          return BlocklyInterface.blockShapeRect_(block);
        }
      }
      return null;
    },
    /**
     * Page point of a connection: the block's "next" connection, or the
     * statement/value input with this name.  A block dragged with its top
     * left corner here snaps on.
     */
    'connectionPoint': function(id, inputName) {
      const block = byId(id);
      if (!block) return null;
      let conn = block.nextConnection;
      if (inputName) {
        const input = block.getInput(inputName);
        conn = input && input.connection;
      }
      const svg = block.getSvgRoot();
      if (!conn || !svg || !svg.getScreenCTM) return null;
      const offset = conn.getOffsetInBlock();
      const ctm = svg.getScreenCTM();
      if (!offset || !ctm) return null;
      // The renderer already stores right-to-left offsets mirrored.
      return {'x': ctm.a * offset.x + ctm.c * offset.y + ctm.e,
        'y': ctm.b * offset.x + ctm.d * offset.y + ctm.f};
    }
  };
};

/**
 * Keep a dragged block when its body is on the workspace.
 * Installed once, for every game that embeds Blockly.
 * @private
 */
BlocklyInterface.installDragDeleteFix_ = function() {
  const proto = Blockly.InsertionMarkerManager.prototype;
  if (proto.thinkaDragDeleteInstalled_) {
    return;
  }
  proto.thinkaDragDeleteInstalled_ = true;
  const original = proto.shouldDelete_;
  proto.shouldDelete_ = function(candidate, dragTarget) {
    // Pointer-based delete areas eat a block that is already on the canvas.
    // Only honour the area when the block itself is over it. Connection
    // snapping still wins, via the original check, when the center is inside.
    //
    // DOM coordinates are read with quoted names, and the hit test goes
    // through Rect.contains. Advanced compilation renames Blockly fields,
    // and a DOMRect's left/top would no longer match those names.
    if (dragTarget && this.topBlock_ && dragTarget.getClientRect) {
      const rect = dragTarget.getClientRect();
      const svg = this.topBlock_.getSvgRoot && this.topBlock_.getSvgRoot();
      if (rect && svg && rect.contains) {
        const box = svg.getBoundingClientRect();
        if (BlocklyGames.DeleteArea.centerOutside(
            box['left'], box['right'], box['top'], box['bottom'],
            rect.contains.bind(rect))) {
          return false;
        }
      }
    }
    return original.call(this, candidate, dragTarget);
  };
};

/**
 * Save the blocks/JS for this level to persistent client-side storage.
 */
BlocklyInterface.saveToLocalStorage = function() {
  // MSIE 11 does not support localStorage on file:// URLs.
  if (!window.localStorage) {
    return;
  }
  const name = BlocklyGames.storageName + BlocklyGames.LEVEL;
  window.localStorage[name] = BlocklyInterface.executedCode;
};

/**
 * Go back to the Games page (games are listed there, not on the home page).
 */
BlocklyInterface.indexPage = function() {
  window.location = 'games.html?lang=' + BlocklyGames.LANG;
};

/**
 * Save the blocks/code for a one-time reload.
 */
BlocklyInterface.saveToSessionStorage = function() {
  // Store the blocks for the duration of the reload.
  // MSIE 11 does not support sessionStorage on file:// URLs.
  if (window.sessionStorage) {
    window.sessionStorage.loadOnceBlocks = BlocklyInterface.getCode();
  }
};

/**
 * Save the blocks and reload with a different language.
 */
BlocklyInterface.changeLanguage = function() {
  BlocklyInterface.saveToSessionStorage();
  BlocklyGames.changeLanguage();
};

/**
 * Go to the next level.
 */
BlocklyInterface.nextLevel = function() {
  if (BlocklyGames.LEVEL < BlocklyGames.MAX_LEVEL) {
    location = location.protocol + '//' + location.host + location.pathname +
        '?lang=' + BlocklyGames.LANG + '&level=' + (BlocklyGames.LEVEL + 1) +
        BlocklyInterface.nextLevelParam;
  } else {
    BlocklyInterface.indexPage();
  }
};

/**
 * Inject readonly Blockly.  Only inserts once.
 * @param {string} id ID of div to be injected into.
 * @param {string|!Array<string>} xml XML string(s) describing blocks.
 */
BlocklyInterface.injectReadonly = function(id, xml) {
  const div = BlocklyGames.getElementById(id);
  if (!div.firstChild) {
    const workspace =
        Blockly.inject(div, {'rtl': BlocklyGames.IS_RTL, 'readOnly': true});
    if (typeof xml !== 'string') {
      xml = xml.join('');
    }
    Blockly.Xml.domToWorkspace(Blockly.Xml.textToDom(xml), workspace);
  }
};

/**
 * Determine if this event is unwanted.
 * @param {!Event} e Mouse or touch event.
 * @returns {boolean} True if spam.
 */
BlocklyInterface.eventSpam = function(e) {
  // Touch screens can generate 'touchend' followed shortly thereafter by
  // 'click'.  For now, just look for this very specific combination.
  // Some devices have both mice and touch, but assume the two won't occur
  // within two seconds of each other.
  const touchMouseTime = 2000;
  if (e.type === 'click' &&
      BlocklyInterface.eventSpam.previousType_ === 'touchend' &&
      BlocklyInterface.eventSpam.previousDate_ + touchMouseTime > Date.now()) {
    e.preventDefault();
    e.stopPropagation();
    return true;
  }
  // Users double-click or double-tap accidentally.
  const doubleClickTime = 400;
  if (BlocklyInterface.eventSpam.previousType_ === e.type &&
      BlocklyInterface.eventSpam.previousDate_ + doubleClickTime > Date.now()) {
    e.preventDefault();
    e.stopPropagation();
    return true;
  }
  BlocklyInterface.eventSpam.previousType_ = e.type;
  BlocklyInterface.eventSpam.previousDate_ = Date.now();
  return false;
};

BlocklyInterface.eventSpam.previousType_ = null;
BlocklyInterface.eventSpam.previousDate_ = 0;
