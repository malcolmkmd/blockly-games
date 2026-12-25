/**
 * @license
 * Copyright 2026 Thinka
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * Signal OS: an in-page desktop for Grades 7–9 (W2 Desk Speedrun and later
 * weeks). A file system model with undo and redo, windows that drag and
 * snap, a Files app, a Notes app and a sprite Viewer.
 *
 * Only browser-capturable shortcuts are ever bound. Chrome will not let a
 * page block Ctrl+W/T/N/Tab, Alt+Tab, Alt+F4 or the Windows key, so
 * bindKeys() throws if a caller tries. build/test_shortcuts.js checks it.
 *
 * The model half (keys, createFs, formatSize) has no DOM and loads in Node.
 */
(function(root) {
  var ARROWS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

  var ALLOWED = (function() {
    var list = ['Ctrl+A', 'Ctrl+C', 'Ctrl+X', 'Ctrl+V', 'Ctrl+Z', 'Ctrl+Y', 'Ctrl+F', 'Ctrl+S',
      'Ctrl+B', 'Ctrl+I', 'Ctrl+U', 'Home', 'End', 'Shift+Home', 'Shift+End', 'F2', 'Delete',
      'Enter', 'Escape'];
    ARROWS.forEach(function(key) {
      list.push(key, 'Shift+' + key, 'Ctrl+' + key, 'Ctrl+Shift+' + key);
    });
    return list;
  })();

  // Chrome keeps these for itself; a page cannot preventDefault them.
  var FORBIDDEN = ['Ctrl+W', 'Ctrl+T', 'Ctrl+N', 'Ctrl+Tab', 'Ctrl+Shift+Tab', 'Ctrl+Shift+T',
    'Ctrl+Shift+N', 'Ctrl+Shift+W', 'Alt+Tab', 'Alt+F4', 'Ctrl+Alt+Delete', 'Meta'];

  var KEY_NAMES = {Esc: 'Escape', Del: 'Delete', Up: 'ArrowUp', Down: 'ArrowDown',
    Left: 'ArrowLeft', Right: 'ArrowRight', ' ': 'Space', Spacebar: 'Space'};

  function normalize(event) {
    var key = KEY_NAMES[event.key] || event.key || '';
    var parts = [];
    if (key === 'Control' || key === 'Shift' || key === 'Alt') {
      return key === 'Control' ? 'Ctrl' : key;
    }
    if (key === 'Meta' || key === 'OS') {
      return 'Meta';
    }
    if (event.ctrlKey || event.metaKey) {
      parts.push('Ctrl');
    }
    if (event.altKey) {
      parts.push('Alt');
    }
    if (event.shiftKey && (key.length > 1 || parts.length)) {
      parts.push('Shift');
    }
    if (key.length === 1) {
      key = key.toUpperCase();
    }
    parts.push(key);
    return parts.join('+');
  }

  function isAllowed(combo) {
    return ALLOWED.indexOf(combo) !== -1;
  }

  function isForbidden(combo) {
    return FORBIDDEN.indexOf(combo) !== -1;
  }

  /** Label for keycaps: "Ctrl+Shift+ArrowLeft" → ["Ctrl", "Shift", "←"]. */
  function keycaps(combo) {
    var map = {ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Escape: 'Esc', Delete: 'Del'};
    return String(combo).split('+').map(function(part) {
      return map[part] || part;
    });
  }

  function editable(el) {
    if (!el || !el.tagName) {
      return false;
    }
    return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable;
  }

  /**
   * map: {'Ctrl+C': fn(event, combo)}. Throws on any combo outside the
   * whitelist. opts.always lists combos that still fire inside text fields.
   */
  function bindKeys(target, map, opts) {
    var options = opts || {};
    var always = options.always || [];
    Object.keys(map).forEach(function(combo) {
      if (!isAllowed(combo)) {
        throw new Error('Signal OS: shortcut not capturable in Chrome: ' + combo);
      }
    });
    function onKey(event) {
      var combo = normalize(event);
      var fn = map[combo];
      if (!fn) {
        return;
      }
      if (editable(event.target) && always.indexOf(combo) === -1) {
        return;
      }
      if (fn(event, combo) !== false) {
        event.preventDefault();
      }
    }
    target.addEventListener('keydown', onKey);
    return function() {
      target.removeEventListener('keydown', onKey);
    };
  }

  // ---------------------------------------------------------------------
  // File system model.

  var TYPES = {
    png: 'Image', jpg: 'Image', gif: 'Image', svg: 'Image',
    txt: 'Text', md: 'Text', docx: 'Document', pdf: 'Document',
    xlsx: 'Spreadsheet', csv: 'Spreadsheet',
    mp3: 'Audio', wav: 'Audio', mp4: 'Video',
    js: 'Code', lua: 'Code', json: 'Code', zip: 'Compressed'
  };

  // How much each kind of file shrinks in a .zip (already-compressed media barely moves).
  var ZIP_RATIO = {Image: 0.96, Text: 0.32, Document: 0.62, Spreadsheet: 0.38, Audio: 0.97,
    Video: 0.98, Code: 0.28, Compressed: 1, Folder: 1, File: 0.7};

  var BAD_NAME = /[\\/:*?"<>|]/;

  function extOf(name) {
    var m = String(name || '').match(/\.([A-Za-z0-9]+)$/);
    return m ? m[1].toLowerCase() : '';
  }

  function typeOf(node) {
    if (!node) {
      return '';
    }
    if (node.dir) {
      return 'Folder';
    }
    return TYPES[extOf(node.name)] || 'File';
  }

  function formatSize(bytes) {
    var n = Number(bytes) || 0;
    if (n < 1024) {
      return n + ' B';
    }
    if (n < 1024 * 1024) {
      return (n < 10240 ? (n / 1024).toFixed(1) : Math.round(n / 1024)) + ' KB';
    }
    return (n / 1024 / 1024).toFixed(1) + ' MB';
  }

  function formatDate(sec) {
    var d = new Date((Number(sec) || 0) * 1000);
    var mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    function two(n) {
      return n < 10 ? '0' + n : String(n);
    }
    return d.getUTCDate() + ' ' + mon[d.getUTCMonth()] + ' ' + two(d.getUTCHours()) + ':' + two(d.getUTCMinutes());
  }

  /**
   * spec: {name: 'Studio', children: [{name: 'art', children: []},
   * {name: 'hero.png', size: 2048, modified: 1772450000}]}.
   */
  function createFs(spec) {
    var nodes = {};
    var seq = 0;
    var past = [];
    var future = [];
    var listeners = [];
    var log = [];
    var fs;

    function add(item, parent) {
      var id = 'n' + (++seq);
      var node = {
        id: id,
        name: String(item.name),
        dir: !!item.children,
        size: Number(item.size) || 0,
        modified: Number(item.modified) || 1772450000,
        parent: parent
      };
      nodes[id] = node;
      (item.children || []).forEach(function(child) {
        add(child, id);
      });
      return id;
    }

    var rootId = add(spec || {name: 'Studio', children: []}, null);
    var binId = add({name: 'Bin', children: []}, null);

    function snapshot() {
      return JSON.stringify({nodes: nodes, seq: seq});
    }

    function restore(text) {
      var data = JSON.parse(text);
      nodes = data.nodes;
      seq = data.seq;
    }

    function emit(entry) {
      log.push(entry);
      listeners.forEach(function(fn) {
        fn(entry);
      });
    }

    function commit(entry, fn) {
      var before = snapshot();
      var result = fn();
      if (result && result.error) {
        return result;
      }
      past.push(before);
      if (past.length > 60) {
        past.shift();
      }
      future = [];
      emit(entry);
      return result || {ok: true};
    }

    function children(id) {
      return Object.keys(nodes).map(function(key) {
        return nodes[key];
      }).filter(function(node) {
        return node.parent === id;
      });
    }

    function sorted(id, key, dir) {
      var list = children(id);
      var sign = dir === 'desc' ? -1 : 1;
      var k = key || 'name';
      list.sort(function(a, b) {
        var x;
        var y;
        if (a.dir !== b.dir) {
          return a.dir ? -1 : 1;
        }
        if (k === 'size') {
          x = a.dir ? dirSize(a.id) : a.size;
          y = b.dir ? dirSize(b.id) : b.size;
        } else if (k === 'modified') {
          x = a.modified;
          y = b.modified;
        } else if (k === 'type') {
          x = typeOf(a) + a.name.toLowerCase();
          y = typeOf(b) + b.name.toLowerCase();
        } else {
          x = a.name.toLowerCase();
          y = b.name.toLowerCase();
        }
        if (x < y) {
          return -1 * sign;
        }
        if (x > y) {
          return 1 * sign;
        }
        return a.id < b.id ? -1 : 1;
      });
      return list;
    }

    function dirSize(id) {
      return children(id).reduce(function(sum, node) {
        return sum + (node.dir ? dirSize(node.id) : node.size);
      }, 0);
    }

    function path(id) {
      var parts = [];
      var node = nodes[id];
      while (node) {
        parts.unshift(node.name);
        node = nodes[node.parent];
      }
      return '/' + parts.join('/');
    }

    function byPath(p) {
      var parts = String(p || '').split('/').filter(Boolean);
      var cursor = nodes[rootId];
      var i;
      var next;
      if (!parts.length || parts[0] !== cursor.name) {
        if (parts[0] === 'Bin') {
          cursor = nodes[binId];
        } else {
          return null;
        }
      }
      for (i = 1; i < parts.length; i++) {
        next = children(cursor.id).filter(function(node) {
          return node.name === parts[i];
        })[0];
        if (!next) {
          return null;
        }
        cursor = next;
      }
      return cursor;
    }

    function childNamed(dirId, name, skipId) {
      return children(dirId).filter(function(node) {
        return node.name.toLowerCase() === String(name).toLowerCase() && node.id !== skipId;
      })[0] || null;
    }

    function isInside(id, ancestorId) {
      var node = nodes[id];
      while (node) {
        if (node.id === ancestorId) {
          return true;
        }
        node = nodes[node.parent];
      }
      return false;
    }

    function checkName(name, dirId, skipId) {
      var clean = String(name || '').trim();
      if (!clean) {
        return 'A name cannot be empty.';
      }
      if (BAD_NAME.test(clean)) {
        return 'Names cannot use \\ / : * ? " < > |';
      }
      if (clean.length > 40) {
        return 'Keep names under 40 characters.';
      }
      if (childNamed(dirId, clean, skipId)) {
        return 'Something here already has that name.';
      }
      return '';
    }

    function freeName(dirId, name) {
      var base = name.replace(/(\.[A-Za-z0-9]+)$/, '');
      var ext = name.slice(base.length);
      var n = 1;
      var tryName = name;
      while (childNamed(dirId, tryName)) {
        tryName = base + (n === 1 ? ' (copy)' : ' (copy ' + n + ')') + ext;
        n++;
      }
      return tryName;
    }

    function copyTree(id, dest, name) {
      var src = nodes[id];
      var newId = 'n' + (++seq);
      nodes[newId] = {id: newId, name: name || src.name, dir: src.dir, size: src.size,
        modified: src.modified, parent: dest};
      children(id).forEach(function(child) {
        if (child.id !== newId) {
          copyTree(child.id, newId);
        }
      });
      return newId;
    }

    fs = {
      rootId: rootId,
      binId: binId,
      get: function(id) {
        return nodes[id] || null;
      },
      all: function() {
        return Object.keys(nodes).map(function(key) { return nodes[key]; });
      },
      children: children,
      sorted: sorted,
      dirSize: dirSize,
      path: path,
      byPath: byPath,
      childNamed: childNamed,
      checkName: checkName,
      typeOf: typeOf,
      extOf: extOf,
      log: log,
      onChange: function(fn) {
        listeners.push(fn);
      },
      move: function(ids, dest) {
        var list = [].concat(ids).filter(function(id) { return nodes[id]; });
        var i;
        if (!nodes[dest] || !nodes[dest].dir || !list.length) {
          return {error: 'Pick a folder to move into.'};
        }
        for (i = 0; i < list.length; i++) {
          if (isInside(dest, list[i])) {
            return {error: 'A folder cannot go inside itself.'};
          }
          if (nodes[list[i]].parent !== dest && childNamed(dest, nodes[list[i]].name)) {
            return {error: nodes[list[i]].name + ' is already in ' + nodes[dest].name + '.'};
          }
        }
        return commit({op: 'move', ids: list.slice(), dest: dest}, function() {
          list.forEach(function(id) {
            nodes[id].parent = dest;
          });
        });
      },
      copy: function(ids, dest) {
        var list = [].concat(ids).filter(function(id) { return nodes[id]; });
        var made = [];
        if (!nodes[dest] || !nodes[dest].dir || !list.length) {
          return {error: 'Pick a folder to paste into.'};
        }
        var result = commit({op: 'copy', ids: list.slice(), dest: dest, made: made}, function() {
          list.forEach(function(id) {
            made.push(copyTree(id, dest, freeName(dest, nodes[id].name)));
          });
        });
        if (!result.error) {
          result.made = made;
        }
        return result;
      },
      rename: function(id, name) {
        var node = nodes[id];
        var clean = String(name || '').trim();
        var problem;
        if (!node) {
          return {error: 'Nothing to rename.'};
        }
        if (clean === node.name) {
          return {ok: true, same: true};
        }
        problem = checkName(clean, node.parent, id);
        if (problem) {
          return {error: problem};
        }
        return commit({op: 'rename', id: id, from: node.name, to: clean}, function() {
          node.name = clean;
        });
      },
      remove: function(ids) {
        var list = [].concat(ids).filter(function(id) {
          return nodes[id] && id !== rootId && id !== binId;
        });
        if (!list.length) {
          return {error: 'Nothing to delete.'};
        }
        return commit({op: 'remove', ids: list.slice()}, function() {
          list.forEach(function(id) {
            nodes[id].trashedFrom = nodes[id].parent;
            nodes[id].parent = binId;
          });
        });
      },
      mkdir: function(parent, name) {
        var clean = String(name || '').trim();
        var problem = checkName(clean, parent);
        var made = null;
        if (!nodes[parent] || !nodes[parent].dir) {
          return {error: 'Open a folder first.'};
        }
        if (problem) {
          return {error: problem};
        }
        var result = commit({op: 'mkdir', parent: parent, name: clean}, function() {
          made = 'n' + (++seq);
          nodes[made] = {id: made, name: clean, dir: true, size: 0,
            modified: 1772450000 + seq * 60, parent: parent};
        });
        if (!result.error) {
          result.id = made;
          log[log.length - 1].id = made;
        }
        return result;
      },
      zip: function(id) {
        var node = nodes[id];
        var raw;
        var packed;
        var zipId = null;
        var name;
        if (!node) {
          return {error: 'Select something to compress.'};
        }
        raw = node.dir ? dirSize(id) : node.size;
        packed = zipSize(node);
        name = freeName(node.parent, node.name.replace(/\.[A-Za-z0-9]+$/, '') + '.zip');
        var result = commit({op: 'zip', id: id, raw: raw, packed: packed}, function() {
          zipId = 'n' + (++seq);
          nodes[zipId] = {id: zipId, name: name, dir: false, size: packed,
            modified: node.modified + 60, parent: node.parent};
        });
        if (!result.error) {
          result.id = zipId;
          result.raw = raw;
          result.packed = packed;
          log[log.length - 1].zipId = zipId;
        }
        return result;
      },
      undo: function() {
        if (!past.length) {
          return false;
        }
        future.push(snapshot());
        restore(past.pop());
        emit({op: 'undo'});
        return true;
      },
      redo: function() {
        if (!future.length) {
          return false;
        }
        past.push(snapshot());
        restore(future.pop());
        emit({op: 'redo'});
        return true;
      },
      canUndo: function() {
        return past.length > 0;
      },
      canRedo: function() {
        return future.length > 0;
      }
    };

    function zipSize(node) {
      if (!node.dir) {
        return Math.max(120, Math.round(node.size * (ZIP_RATIO[typeOf(node)] || 0.7)) + 120);
      }
      return children(node.id).reduce(function(sum, child) {
        return sum + zipSize(child);
      }, 160);
    }
    fs.zipSize = function(id) {
      return nodes[id] ? zipSize(nodes[id]) : 0;
    };
    return fs;
  }

  // ---------------------------------------------------------------------
  // DOM half: desktop, windows, apps. Not used in Node.

  function esc(text) {
    return String(text == null ? '' : text).replace(/[&<>"]/g, function(ch) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[ch];
    });
  }

  function emitter() {
    var map = {};
    return {
      on: function(name, fn) {
        (map[name] = map[name] || []).push(fn);
      },
      emit: function(name, data) {
        (map[name] || []).forEach(function(fn) {
          fn(data);
        });
      }
    };
  }

  var ICON_FILL = {Folder: '#FFC233', Image: '#FF6FA3', Text: '#FBF6EC', Document: '#3FA9F5',
    Spreadsheet: '#1FA463', Audio: '#8B6CF6', Video: '#FF5A1F', Code: '#14B8A6',
    Compressed: '#C9772B', File: '#E6DBC6', Bin: '#E6DBC6'};

  /** Cut-paper file icon, 20×20. */
  function fileIcon(type) {
    var ink = '#241C35';
    var fill = ICON_FILL[type] || ICON_FILL.File;
    if (type === 'Folder') {
      return '<svg class="os-ico" viewBox="0 0 20 20" aria-hidden="true">' +
        '<path d="M2 5h6l2 2h8v9H2z" fill="#C9772B" stroke="' + ink + '" stroke-width="1.5" stroke-linejoin="round"/>' +
        '<path d="M2 8h16v8H2z" fill="' + fill + '" stroke="' + ink + '" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    }
    if (type === 'Bin') {
      return '<svg class="os-ico" viewBox="0 0 20 20" aria-hidden="true">' +
        '<path d="M5 6h10l-1 11H6z" fill="' + fill + '" stroke="' + ink + '" stroke-width="1.5" stroke-linejoin="round"/>' +
        '<path d="M3.5 6h13M8 4h4M8.5 9v5M11.5 9v5" stroke="' + ink + '" stroke-width="1.5" stroke-linecap="round"/></svg>';
    }
    var mark = {
      Image: '<circle cx="8" cy="9" r="1.6" fill="' + ink + '"/><path d="M5 15l3-3 2 2 2-3 3 4z" fill="' + ink + '"/>',
      Text: '<path d="M6 8h8M6 11h8M6 14h5" stroke="' + ink + '" stroke-width="1.4" stroke-linecap="round"/>',
      Document: '<path d="M6 8h8M6 11h8M6 14h6" stroke="#FBF6EC" stroke-width="1.4" stroke-linecap="round"/>',
      Spreadsheet: '<path d="M6 8h8v7H6zM6 11.5h8M10 8v7" fill="none" stroke="#FBF6EC" stroke-width="1.3"/>',
      Audio: '<path d="M8 14.5V8.5l5-1.2v6" fill="none" stroke="#FBF6EC" stroke-width="1.4"/><circle cx="7" cy="14.5" r="1.5" fill="#FBF6EC"/><circle cx="12" cy="13.3" r="1.5" fill="#FBF6EC"/>',
      Video: '<path d="M8 8.5l5 3-5 3z" fill="#FBF6EC"/>',
      Code: '<path d="M8 9l-2 2.5 2 2.5M12 9l2 2.5-2 2.5" fill="none" stroke="#FBF6EC" stroke-width="1.5" stroke-linecap="round"/>',
      Compressed: '<path d="M10 4v2M10 7v2M10 10v2" stroke="' + ink + '" stroke-width="1.6"/><rect x="8.5" y="12" width="3" height="3" rx=".6" fill="' + ink + '"/>'
    }[type] || '';
    return '<svg class="os-ico" viewBox="0 0 20 20" aria-hidden="true">' +
      '<path d="M4 2h8l4 4v12H4z" fill="' + fill + '" stroke="' + ink + '" stroke-width="1.5" stroke-linejoin="round"/>' +
      '<path d="M12 2v4h4" fill="none" stroke="' + ink + '" stroke-width="1.5" stroke-linejoin="round"/>' + mark + '</svg>';
  }

  /**
   * desktop(host, {wallpaper}) renders the Signal OS frame into host and
   * returns {el, area, open(), zones(), snapTo(), showTarget(), setKeyboardOnly()}.
   */
  function desktop(host, opts) {
    var options = opts || {};
    var bus = emitter();
    var wins = {};
    var z = 10;
    var focused = null;
    var keyboardOnly = false;
    host.innerHTML = '<div class="os-desk" data-os="1">' +
      '<div class="os-wall">' + (options.wallpaper || '') + '</div>' +
      '<div class="os-area"><div class="os-target" hidden></div><div class="os-preview" hidden></div>' +
      '<div class="os-park" hidden><b>Mouse parked</b><span>Keyboard only for this task</span></div></div>' +
      '<div class="os-bar"><span class="os-start"><i></i>Signal OS</span><span class="os-tasks"></span>' +
      '<span class="os-clock">' + esc(options.clock || '15:40') + '</span></div></div>';
    var el = host.querySelector('.os-desk');
    var area = el.querySelector('.os-area');
    var preview = el.querySelector('.os-preview');
    var target = el.querySelector('.os-target');
    var park = el.querySelector('.os-park');
    var tasks = el.querySelector('.os-tasks');

    function size() {
      return {w: area.clientWidth || 800, h: area.clientHeight || 480};
    }

    function zones() {
      var s = size();
      var hw = Math.round(s.w / 2);
      var hh = Math.round(s.h / 2);
      return {
        left: {x: 0, y: 0, w: hw, h: s.h},
        right: {x: hw, y: 0, w: s.w - hw, h: s.h},
        'top-left': {x: 0, y: 0, w: hw, h: hh},
        'top-right': {x: hw, y: 0, w: s.w - hw, h: hh},
        'bottom-left': {x: 0, y: hh, w: hw, h: s.h - hh},
        'bottom-right': {x: hw, y: hh, w: s.w - hw, h: s.h - hh},
        max: {x: 0, y: 0, w: s.w, h: s.h}
      };
    }

    function zoneAt(x, y) {
      var s = size();
      var edge = 18;
      var corner = Math.min(80, s.h / 4);
      if (x <= edge) {
        return y <= corner ? 'top-left' : (y >= s.h - corner ? 'bottom-left' : 'left');
      }
      if (x >= s.w - edge) {
        return y <= corner ? 'top-right' : (y >= s.h - corner ? 'bottom-right' : 'right');
      }
      if (y <= 6) {
        return 'max';
      }
      return '';
    }

    function place(box, rect) {
      box.style.left = rect.x + 'px';
      box.style.top = rect.y + 'px';
      box.style.width = rect.w + 'px';
      box.style.height = rect.h + 'px';
    }

    function paintTasks() {
      tasks.innerHTML = Object.keys(wins).map(function(id) {
        return '<span class="os-task' + (focused === id ? ' is-on' : '') + '">' + esc(wins[id].title) + '</span>';
      }).join('');
    }

    function focus(id) {
      var w = wins[id];
      if (!w) {
        return;
      }
      focused = id;
      w.el.style.zIndex = String(++z);
      Object.keys(wins).forEach(function(key) {
        wins[key].el.classList.toggle('is-focus', key === id);
      });
      paintTasks();
      bus.emit('focus', id);
    }

    function open(spec) {
      var id = spec.id;
      var box = document.createElement('section');
      var w;
      if (wins[id]) {
        focus(id);
        return wins[id];
      }
      box.className = 'os-win';
      box.setAttribute('data-win', id);
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-label', spec.title);
      box.innerHTML = '<header class="os-title" data-critical>' +
        '<span class="os-title-ico">' + fileIcon(spec.icon || 'Folder') + '</span>' +
        '<b class="os-title-text">' + esc(spec.title) + '</b>' +
        '<span class="os-btns"><i></i><i></i><button type="button" class="os-close" aria-label="Close">×</button></span>' +
        '</header><div class="os-body"></div>';
      area.appendChild(box);
      place(box, {x: spec.x || 24, y: spec.y || 20, w: spec.w || 420, h: spec.h || 280});
      w = {
        id: id,
        title: spec.title,
        el: box,
        body: box.querySelector('.os-body'),
        snapped: '',
        app: null,
        setTitle: function(text) {
          w.title = text;
          box.querySelector('.os-title-text').textContent = text;
          paintTasks();
        },
        rect: function() {
          return {x: box.offsetLeft, y: box.offsetTop, w: box.offsetWidth, h: box.offsetHeight};
        },
        close: function() {
          if (box.parentNode) {
            box.parentNode.removeChild(box);
          }
          delete wins[id];
          if (focused === id) {
            focused = Object.keys(wins)[0] || null;
            if (focused) {
              focus(focused);
            }
          }
          paintTasks();
          bus.emit('close', id);
        }
      };
      wins[id] = w;
      box.addEventListener('pointerdown', function() {
        focus(id);
      }, true);
      box.querySelector('.os-close').addEventListener('click', function(event) {
        event.stopPropagation();
        if (spec.closable === false) {
          return;
        }
        w.close();
      });
      dragTitle(w);
      focus(id);
      return w;
    }

    function dragTitle(w) {
      var title = w.el.querySelector('.os-title');
      var start = null;
      title.addEventListener('pointerdown', function(event) {
        if (event.button || event.target.closest('button')) {
          return;
        }
        var rect = w.rect();
        var ab = area.getBoundingClientRect();
        start = {x: event.clientX, y: event.clientY, left: rect.x, top: rect.y, ab: ab, zone: ''};
        title.setPointerCapture && title.setPointerCapture(event.pointerId);
        event.preventDefault();
      });
      title.addEventListener('pointermove', function(event) {
        var s;
        var nx;
        var ny;
        var zone;
        if (!start) {
          return;
        }
        s = size();
        nx = Math.max(-w.el.offsetWidth + 80, Math.min(s.w - 80, start.left + event.clientX - start.x));
        ny = Math.max(0, Math.min(s.h - 30, start.top + event.clientY - start.y));
        w.el.style.left = nx + 'px';
        w.el.style.top = ny + 'px';
        zone = zoneAt(event.clientX - start.ab.left, event.clientY - start.ab.top);
        start.zone = zone;
        if (zone) {
          preview.hidden = false;
          place(preview, zones()[zone]);
        } else {
          preview.hidden = true;
        }
      });
      function end() {
        var zone;
        if (!start) {
          return;
        }
        zone = start.zone;
        start = null;
        preview.hidden = true;
        if (zone) {
          snapTo(w.id, zone);
        } else if (w.snapped) {
          w.snapped = '';
          bus.emit('snap', {id: w.id, zone: ''});
        }
        bus.emit('move', {id: w.id, rect: w.rect()});
      }
      title.addEventListener('pointerup', end);
      title.addEventListener('pointercancel', end);
    }

    function snapTo(id, zone) {
      var w = wins[id];
      var rect = zones()[zone];
      if (!w || !rect) {
        return false;
      }
      place(w.el, rect);
      w.snapped = zone;
      w.el.classList.add('is-snapped');
      bus.emit('snap', {id: id, zone: zone});
      return true;
    }

    function showTarget(zone) {
      if (!zone) {
        target.hidden = true;
        return;
      }
      target.hidden = false;
      target.setAttribute('data-zone', zone);
      place(target, zones()[zone]);
    }

    function setKeyboardOnly(on) {
      keyboardOnly = !!on;
      el.classList.toggle('is-kbonly', keyboardOnly);
      park.hidden = !keyboardOnly;
    }

    // Keyboard-only: the mouse is parked over the windows, not the page chrome.
    area.addEventListener('pointerdown', function(event) {
      if (!keyboardOnly) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      park.classList.remove('is-nudge');
      void park.offsetWidth;
      park.classList.add('is-nudge');
      bus.emit('parked', {});
    }, true);
    ['click', 'dblclick', 'contextmenu'].forEach(function(name) {
      area.addEventListener(name, function(event) {
        if (keyboardOnly) {
          event.preventDefault();
          event.stopPropagation();
        }
      }, true);
    });

    var api = {
      el: el,
      area: area,
      open: open,
      focus: focus,
      zones: zones,
      zoneAt: zoneAt,
      snapTo: snapTo,
      showTarget: showTarget,
      setKeyboardOnly: setKeyboardOnly,
      isKeyboardOnly: function() {
        return keyboardOnly;
      },
      win: function(id) {
        return wins[id] || null;
      },
      focused: function() {
        return focused ? wins[focused] : null;
      },
      closeAll: function() {
        Object.keys(wins).forEach(function(id) {
          wins[id].close();
        });
      },
      on: bus.on
    };
    return api;
  }

  /**
   * files(win, fs, opts) → the Files app inside a window body. Click,
   * Ctrl-click, Shift-click, drag lasso, drag-to-folder, F2, Delete,
   * Ctrl+A/C/X/V/Z/Y/F, arrows, Shift+arrows, Home/End, Enter.
   */
  function files(win, fs, opts) {
    var options = opts || {};
    var bus = emitter();
    var state = {
      cwd: options.cwd ? (fs.byPath(options.cwd) || fs.get(fs.rootId)).id : fs.rootId,
      sort: {key: 'name', dir: 'asc'},
      sel: [],
      anchor: null,
      cursor: null,
      clip: null,
      query: '',
      renaming: null
    };
    var body = win.body;
    body.innerHTML = '<div class="os-files">' +
      '<div class="os-tools">' +
        '<button type="button" class="os-tool" data-act="up" aria-label="Up a folder">↑</button>' +
        '<span class="os-crumb"></span>' +
        '<button type="button" class="os-tool" data-act="mkdir">New folder</button>' +
        '<button type="button" class="os-tool" data-act="zip">Compress</button>' +
        '<label class="os-search"><span aria-hidden="true">⌕</span><input type="search" placeholder="Search" aria-label="Search files"></label>' +
      '</div>' +
      '<div class="os-split"><nav class="os-side"></nav>' +
      '<div class="os-listwrap"><table class="os-list"><thead><tr>' +
        '<th data-sort="name">Name</th><th data-sort="type">Type</th><th data-sort="size">Size</th><th data-sort="modified">Modified</th>' +
      '</tr></thead><tbody></tbody></table><div class="os-lasso" hidden></div></div></div>' +
      '<div class="os-statusline"></div><div class="os-menu" hidden></div><div class="os-toast" hidden></div></div>';
    var root = body.querySelector('.os-files');
    var tbody = body.querySelector('tbody');
    var side = body.querySelector('.os-side');
    var crumb = body.querySelector('.os-crumb');
    var search = body.querySelector('.os-search input');
    var listWrap = body.querySelector('.os-listwrap');
    var lasso = body.querySelector('.os-lasso');
    var menu = body.querySelector('.os-menu');
    var toast = body.querySelector('.os-toast');
    var statusLine = body.querySelector('.os-statusline');
    var toastTimer = 0;

    function visible() {
      var list = fs.sorted(state.cwd, state.sort.key, state.sort.dir);
      var q = state.query.toLowerCase();
      if (q) {
        list = list.filter(function(node) {
          return node.name.toLowerCase().indexOf(q) !== -1;
        });
      }
      return list;
    }

    function say(text, kind) {
      toast.textContent = text;
      toast.className = 'os-toast' + (kind ? ' is-' + kind : '');
      toast.hidden = false;
      window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(function() {
        toast.hidden = true;
      }, 2400);
    }

    function folders(id, depth) {
      var html = '';
      fs.sorted(id, 'name', 'asc').forEach(function(node) {
        if (!node.dir) {
          return;
        }
        html += '<button type="button" class="os-fold' + (node.id === state.cwd ? ' is-on' : '') +
          '" data-fold="' + node.id + '" style="padding-left:' + (10 + depth * 14) + 'px">' +
          fileIcon('Folder') + '<span>' + esc(node.name) + '</span></button>';
        html += folders(node.id, depth + 1);
      });
      return html;
    }

    function paintSide() {
      var rootNode = fs.get(fs.rootId);
      side.innerHTML = '<button type="button" class="os-fold' + (state.cwd === fs.rootId ? ' is-on' : '') +
        '" data-fold="' + fs.rootId + '">' + fileIcon('Folder') + '<span>' + esc(rootNode.name) + '</span></button>' +
        folders(fs.rootId, 1) +
        '<button type="button" class="os-fold os-fold--bin' + (state.cwd === fs.binId ? ' is-on' : '') +
        '" data-fold="' + fs.binId + '">' + fileIcon('Bin') + '<span>Bin</span></button>';
    }

    function paint() {
      var list = visible();
      var html = '';
      paintSide();
      crumb.innerHTML = fs.path(state.cwd).split('/').filter(Boolean).map(function(part) {
        return '<span>' + esc(part) + '</span>';
      }).join('<i>›</i>');
      body.querySelectorAll('th[data-sort]').forEach(function(th) {
        var key = th.getAttribute('data-sort');
        th.className = key === state.sort.key ? 'is-sort is-' + state.sort.dir : '';
      });
      state.sel = state.sel.filter(function(id) {
        var node = fs.get(id);
        return node && node.parent === state.cwd;
      });
      list.forEach(function(node, index) {
        var type = fs.typeOf(node);
        var on = state.sel.indexOf(node.id) !== -1;
        html += '<tr class="os-row' + (on ? ' is-sel' : '') + (state.cursor === node.id ? ' is-cursor' : '') +
          (state.clip && state.clip.mode === 'cut' && state.clip.ids.indexOf(node.id) !== -1 ? ' is-cut' : '') +
          '" data-id="' + node.id + '" data-name="' + esc(node.name) + '" data-index="' + index + '">' +
          '<td class="os-name">' + fileIcon(type) + '<span>' + esc(node.name) + '</span></td>' +
          '<td>' + esc(type) + '</td>' +
          '<td class="os-num">' + (node.dir ? '—' : formatSize(node.size)) + '</td>' +
          '<td class="os-num">' + formatDate(node.modified) + '</td></tr>';
      });
      if (!list.length) {
        html = '<tr class="os-empty"><td colspan="4">' + (state.query ? 'No matches' : 'This folder is empty') + '</td></tr>';
      }
      tbody.innerHTML = html;
      statusLine.textContent = list.length + ' items' + (state.sel.length ? ' · ' + state.sel.length + ' selected' : '') +
        (state.clip ? ' · ' + state.clip.ids.length + ' on the clipboard' : '');
      bus.emit('paint', api);
    }

    function select(ids, anchor) {
      state.sel = ids.slice();
      if (anchor !== undefined) {
        state.anchor = anchor;
      }
      state.cursor = ids.length ? ids[ids.length - 1] : state.cursor;
      paint();
      bus.emit('select', state.sel.slice());
    }

    function rangeIds(fromId, toId) {
      var list = visible().map(function(node) { return node.id; });
      var a = list.indexOf(fromId);
      var b = list.indexOf(toId);
      if (a === -1) {
        a = b;
      }
      return list.slice(Math.min(a, b), Math.max(a, b) + 1);
    }

    function openDir(id) {
      if (!fs.get(id) || !fs.get(id).dir) {
        return;
      }
      state.cwd = id;
      state.sel = [];
      state.anchor = null;
      state.cursor = null;
      state.query = '';
      search.value = '';
      paint();
      bus.emit('cd', id);
    }

    function openNode(node) {
      if (!node) {
        return;
      }
      if (node.dir) {
        openDir(node.id);
        return;
      }
      bus.emit('open', node);
    }

    function result(res, okText) {
      if (res && res.error) {
        say(res.error, 'oops');
        bus.emit('error', res.error);
        return false;
      }
      if (okText) {
        say(okText);
      }
      paint();
      return true;
    }

    function doCopy(mode) {
      if (!state.sel.length) {
        say('Select something first.', 'oops');
        return;
      }
      state.clip = {mode: mode, ids: state.sel.slice()};
      say((mode === 'cut' ? 'Cut ' : 'Copied ') + state.sel.length + (state.sel.length === 1 ? ' item' : ' items'));
      paint();
      bus.emit(mode, state.clip.ids.slice());
    }

    function doPaste(destId) {
      var dest = destId || state.cwd;
      var res;
      if (!state.clip) {
        say('Nothing on the clipboard.', 'oops');
        return;
      }
      if (state.clip.mode === 'cut') {
        res = fs.move(state.clip.ids, dest);
        if (result(res, 'Moved into ' + fs.get(dest).name)) {
          bus.emit('paste', {mode: 'cut', ids: state.clip.ids.slice(), dest: dest});
          state.clip = null;
          paint();
        }
      } else {
        res = fs.copy(state.clip.ids, dest);
        if (result(res, 'Pasted into ' + fs.get(dest).name)) {
          bus.emit('paste', {mode: 'copy', ids: res.made || [], dest: dest});
        }
      }
    }

    function doDelete() {
      if (!state.sel.length) {
        return;
      }
      var ids = state.sel.slice();
      if (result(fs.remove(ids), 'Moved to the Bin · Ctrl+Z brings it back')) {
        bus.emit('delete', ids);
      }
    }

    function doZip() {
      var id = state.sel[0];
      var res;
      if (!id) {
        say('Select a folder or file to compress.', 'oops');
        return;
      }
      res = fs.zip(id);
      if (result(res)) {
        say(fs.get(res.id).name + ' · ' + formatSize(res.raw) + ' → ' + formatSize(res.packed));
        select([res.id], res.id);
        bus.emit('zip', res);
      }
    }

    function doMkdir() {
      var base = 'New folder';
      var name = base;
      var n = 2;
      var res;
      while (fs.childNamed(state.cwd, name)) {
        name = base + ' ' + n++;
      }
      res = fs.mkdir(state.cwd, name);
      if (result(res)) {
        select([res.id], res.id);
        bus.emit('mkdir', res.id);
        startRename(res.id);
      }
    }

    function startRename(id) {
      var row = tbody.querySelector('[data-id="' + id + '"]');
      var node = fs.get(id);
      var cell;
      var input;
      var dot;
      if (!row || !node) {
        return;
      }
      state.renaming = id;
      cell = row.querySelector('.os-name span');
      cell.innerHTML = '<input class="os-rename" type="text" spellcheck="false" aria-label="New name">';
      input = cell.querySelector('input');
      input.value = node.name;
      input.focus();
      dot = node.dir ? -1 : node.name.lastIndexOf('.');
      input.setSelectionRange(0, dot > 0 ? dot : node.name.length);
      function finish(commitIt) {
        var res;
        if (state.renaming !== id) {
          return;
        }
        state.renaming = null;
        if (commitIt) {
          res = fs.rename(id, input.value);
          if (res.error) {
            say(res.error, 'oops');
            bus.emit('rename-error', {id: id, name: input.value, error: res.error});
          } else if (!res.same) {
            bus.emit('rename', {id: id, name: fs.get(id).name});
          }
        }
        paint();
        win.el.focus && win.el.focus();
      }
      input.addEventListener('keydown', function(event) {
        if (event.key === 'Enter') {
          event.preventDefault();
          finish(true);
        } else if (event.key === 'Escape') {
          event.preventDefault();
          finish(false);
        }
        event.stopPropagation();
      });
      input.addEventListener('blur', function() {
        finish(true);
      });
    }

    function moveCursor(delta, extend, toEdge) {
      var list = visible().map(function(node) { return node.id; });
      var at = list.indexOf(state.cursor);
      var next;
      if (!list.length) {
        return;
      }
      if (toEdge) {
        next = delta < 0 ? 0 : list.length - 1;
      } else {
        next = at === -1 ? (delta > 0 ? 0 : list.length - 1) : Math.max(0, Math.min(list.length - 1, at + delta));
      }
      state.cursor = list[next];
      if (extend) {
        if (!state.anchor || list.indexOf(state.anchor) === -1) {
          state.anchor = list[at === -1 ? next : at];
        }
        state.sel = rangeIds(state.anchor, state.cursor);
      } else {
        state.anchor = state.cursor;
        state.sel = [state.cursor];
      }
      paint();
      bus.emit('select', state.sel.slice());
      var row = tbody.querySelector('[data-id="' + state.cursor + '"]');
      if (row && row.scrollIntoView) {
        row.scrollIntoView({block: 'nearest'});
      }
    }

    var keys = {
      'Ctrl+A': function() {
        select(visible().map(function(node) { return node.id; }));
      },
      'Ctrl+C': function() { doCopy('copy'); },
      'Ctrl+X': function() { doCopy('cut'); },
      'Ctrl+V': function() { doPaste(); },
      'Ctrl+Z': function() {
        if (fs.undo()) {
          say('Undone');
          paint();
          bus.emit('undo', {});
        }
      },
      'Ctrl+Y': function() {
        if (fs.redo()) {
          say('Redone');
          paint();
          bus.emit('redo', {});
        }
      },
      'Ctrl+F': function() {
        search.focus();
        search.select();
        bus.emit('find', {});
      },
      'F2': function() {
        if (state.sel.length === 1) {
          startRename(state.sel[0]);
        }
      },
      'Delete': doDelete,
      'Enter': function() {
        openNode(fs.get(state.cursor || state.sel[0]));
      },
      'Escape': function() {
        hideMenu();
        if (state.query) {
          state.query = '';
          search.value = '';
        }
        select([]);
      },
      'Home': function() { moveCursor(-1, false, true); },
      'End': function() { moveCursor(1, false, true); },
      'Shift+Home': function() { moveCursor(-1, true, true); },
      'Shift+End': function() { moveCursor(1, true, true); },
      'ArrowUp': function() { moveCursor(-1, false); },
      'ArrowDown': function() { moveCursor(1, false); },
      'Shift+ArrowUp': function() { moveCursor(-1, true); },
      'Shift+ArrowDown': function() { moveCursor(1, true); },
      'Ctrl+ArrowUp': function() {
        var node = fs.get(state.cwd);
        if (node && node.parent) {
          openDir(node.parent);
        }
      }
    };

    function onKey(combo, event) {
      var fn = keys[combo];
      if (state.renaming) {
        return false;
      }
      if (document.activeElement === search && ['Escape', 'Enter', 'ArrowDown'].indexOf(combo) === -1) {
        return false;
      }
      if (document.activeElement === search) {
        search.blur();
        if (combo === 'Enter' || combo === 'ArrowDown') {
          moveCursor(1, false, false);
          return true;
        }
      }
      if (!fn) {
        return false;
      }
      fn(event);
      return true;
    }

    // Pointer: rows, lasso, drag to a folder.
    var drag = null;

    function rowAt(x, y) {
      var el = document.elementFromPoint(x, y);
      return el && el.closest ? el.closest('.os-row') : null;
    }

    function foldAt(x, y) {
      var el = document.elementFromPoint(x, y);
      var row;
      if (!el || !el.closest) {
        return null;
      }
      if (el.closest('[data-fold]')) {
        return el.closest('[data-fold]').getAttribute('data-fold');
      }
      row = el.closest('.os-row');
      if (row && fs.get(row.getAttribute('data-id')).dir) {
        return row.getAttribute('data-id');
      }
      return null;
    }

    listWrap.addEventListener('pointerdown', function(event) {
      var row = event.target.closest('.os-row');
      var id;
      if (event.button !== 0 || event.target.closest('input') || event.target.closest('th')) {
        return;
      }
      hideMenu();
      listWrap.focus && listWrap.focus();
      if (row) {
        id = row.getAttribute('data-id');
        if (event.shiftKey) {
          select(rangeIds(state.anchor || id, id));
          state.cursor = id;
        } else if (event.ctrlKey || event.metaKey) {
          if (state.sel.indexOf(id) === -1) {
            select(state.sel.concat([id]), id);
          } else {
            select(state.sel.filter(function(x) { return x !== id; }), id);
          }
        } else if (state.sel.indexOf(id) === -1) {
          select([id], id);
        }
        drag = {kind: 'move', x: event.clientX, y: event.clientY, id: id, moved: false,
          plain: !event.shiftKey && !event.ctrlKey && !event.metaKey};
      } else {
        var box = listWrap.getBoundingClientRect();
        drag = {kind: 'lasso', x: event.clientX, y: event.clientY, box: box,
          base: (event.ctrlKey || event.metaKey) ? state.sel.slice() : []};
        if (!(event.ctrlKey || event.metaKey)) {
          select([]);
        }
      }
      listWrap.setPointerCapture && listWrap.setPointerCapture(event.pointerId);
      event.preventDefault();
    });

    listWrap.addEventListener('pointermove', function(event) {
      var dx;
      var dy;
      if (!drag) {
        return;
      }
      dx = event.clientX - drag.x;
      dy = event.clientY - drag.y;
      if (drag.kind === 'move') {
        if (!drag.moved && dx * dx + dy * dy < 64) {
          return;
        }
        drag.moved = true;
        root.classList.add('is-dragging');
        var fold = foldAt(event.clientX, event.clientY);
        body.querySelectorAll('.is-drop').forEach(function(el) { el.classList.remove('is-drop'); });
        if (fold && state.sel.indexOf(fold) === -1) {
          var target = body.querySelector('[data-fold="' + fold + '"]') || tbody.querySelector('[data-id="' + fold + '"]');
          if (target) {
            target.classList.add('is-drop');
          }
        }
        return;
      }
      var left = Math.min(event.clientX, drag.x) - drag.box.left;
      var top = Math.min(event.clientY, drag.y) - drag.box.top + listWrap.scrollTop;
      var w = Math.abs(dx);
      var h = Math.abs(dy);
      lasso.hidden = false;
      lasso.style.left = left + 'px';
      lasso.style.top = top + 'px';
      lasso.style.width = w + 'px';
      lasso.style.height = h + 'px';
      var x1 = Math.min(event.clientX, drag.x);
      var x2 = Math.max(event.clientX, drag.x);
      var y1 = Math.min(event.clientY, drag.y);
      var y2 = Math.max(event.clientY, drag.y);
      var ids = drag.base.slice();
      tbody.querySelectorAll('.os-row').forEach(function(row) {
        var r = row.getBoundingClientRect();
        var id = row.getAttribute('data-id');
        if (r.bottom >= y1 && r.top <= y2 && r.right >= x1 && r.left <= x2 && ids.indexOf(id) === -1) {
          ids.push(id);
        }
      });
      state.sel = ids;
      tbody.querySelectorAll('.os-row').forEach(function(row) {
        row.classList.toggle('is-sel', ids.indexOf(row.getAttribute('data-id')) !== -1);
      });
    });

    function endDrag(event) {
      var d = drag;
      var fold;
      drag = null;
      root.classList.remove('is-dragging');
      body.querySelectorAll('.is-drop').forEach(function(el) { el.classList.remove('is-drop'); });
      if (!d) {
        return;
      }
      if (d.kind === 'lasso') {
        lasso.hidden = true;
        select(state.sel, state.sel[0] || null);
        bus.emit('lasso', state.sel.slice());
        return;
      }
      if (!d.moved) {
        if (d.plain && state.sel.length > 1) {
          select([d.id], d.id);
        }
        return;
      }
      fold = foldAt(event.clientX, event.clientY);
      if (fold && state.sel.indexOf(fold) === -1 && fold !== state.cwd) {
        var ids = state.sel.slice();
        if (result(fs.move(ids, fold), 'Moved into ' + fs.get(fold).name)) {
          bus.emit('drop', {ids: ids, dest: fold});
        }
      }
    }
    listWrap.addEventListener('pointerup', endDrag);
    listWrap.addEventListener('pointercancel', endDrag);

    tbody.addEventListener('dblclick', function(event) {
      var row = event.target.closest('.os-row');
      if (row && !event.target.closest('input')) {
        openNode(fs.get(row.getAttribute('data-id')));
      }
    });

    side.addEventListener('click', function(event) {
      var btn = event.target.closest('[data-fold]');
      if (btn) {
        openDir(btn.getAttribute('data-fold'));
      }
    });

    body.querySelector('thead').addEventListener('click', function(event) {
      var th = event.target.closest('th[data-sort]');
      var key;
      if (!th) {
        return;
      }
      key = th.getAttribute('data-sort');
      if (state.sort.key === key) {
        state.sort.dir = state.sort.dir === 'asc' ? 'desc' : 'asc';
      } else {
        state.sort = {key: key, dir: key === 'size' || key === 'modified' ? 'desc' : 'asc'};
      }
      paint();
      bus.emit('sort', {key: state.sort.key, dir: state.sort.dir});
    });

    body.querySelector('.os-tools').addEventListener('click', function(event) {
      var btn = event.target.closest('[data-act]');
      var act = btn && btn.getAttribute('data-act');
      if (act === 'up') {
        keys['Ctrl+ArrowUp']();
      } else if (act === 'mkdir') {
        doMkdir();
      } else if (act === 'zip') {
        doZip();
      }
    });

    search.addEventListener('input', function() {
      state.query = search.value;
      paint();
      bus.emit('search', state.query);
    });
    search.addEventListener('keydown', function(event) {
      if (event.key === 'Enter' || event.key === 'ArrowDown') {
        event.preventDefault();
        search.blur();
        moveCursor(-1, false, true);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        search.blur();
      }
      event.stopPropagation();
    });

    function hideMenu() {
      menu.hidden = true;
    }

    listWrap.addEventListener('contextmenu', function(event) {
      var row = event.target.closest('.os-row');
      var box = root.getBoundingClientRect();
      var id;
      event.preventDefault();
      // macOS turns Ctrl+click into a context menu; here Ctrl+click means pick.
      if (event.ctrlKey) {
        return;
      }
      if (row) {
        id = row.getAttribute('data-id');
        if (state.sel.indexOf(id) === -1) {
          select([id], id);
        }
      }
      var items = row ?
          [['open', 'Open'], ['cut', 'Cut', 'Ctrl+X'], ['copy', 'Copy', 'Ctrl+C'], ['rename', 'Rename', 'F2'],
            ['zip', 'Compress to .zip'], ['delete', 'Delete', 'Del']] :
          [['paste', 'Paste', 'Ctrl+V'], ['mkdir', 'New folder']];
      menu.innerHTML = items.map(function(item) {
        return '<button type="button" data-menu="' + item[0] + '">' + esc(item[1]) +
          (item[2] ? '<kbd>' + item[2] + '</kbd>' : '') + '</button>';
      }).join('');
      menu.hidden = false;
      menu.style.left = Math.min(event.clientX - box.left, box.width - 190) + 'px';
      menu.style.top = Math.min(event.clientY - box.top, box.height - items.length * 30 - 10) + 'px';
    });

    menu.addEventListener('click', function(event) {
      var btn = event.target.closest('[data-menu]');
      var act = btn && btn.getAttribute('data-menu');
      hideMenu();
      if (act === 'open') {
        openNode(fs.get(state.sel[0]));
      } else if (act === 'cut' || act === 'copy') {
        doCopy(act);
      } else if (act === 'paste') {
        doPaste();
      } else if (act === 'rename') {
        if (state.sel.length === 1) {
          startRename(state.sel[0]);
        }
      } else if (act === 'zip') {
        doZip();
      } else if (act === 'delete') {
        doDelete();
      } else if (act === 'mkdir') {
        doMkdir();
      }
    });

    fs.onChange(function() {
      if (!state.renaming) {
        paint();
      }
    });

    var api = {
      state: state,
      on: bus.on,
      paint: paint,
      say: say,
      onKey: onKey,
      openDir: openDir,
      select: select,
      selection: function() {
        return state.sel.slice();
      },
      selectedNames: function() {
        return state.sel.map(function(id) { return fs.get(id).name; });
      },
      visible: visible,
      startRename: startRename,
      paste: doPaste,
      copy: doCopy,
      remove: doDelete,
      zip: doZip,
      mkdir: doMkdir,
      fs: fs
    };
    win.app = api;
    paint();
    return api;
  }

  /**
   * notes(win, {name, lines}) → a text editor. Native double-click and
   * triple-click selection, Ctrl+F find and replace, Ctrl+B/I/U, Ctrl+S.
   */
  function notes(win, doc, opts) {
    var options = opts || {};
    var bus = emitter();
    var state = {name: doc.name || 'notes.txt', dirty: false, saved: 0};
    win.body.innerHTML = '<div class="os-notes">' +
      '<div class="os-tools">' +
        '<button type="button" class="os-tool os-b" data-cmd="bold" aria-label="Bold">B</button>' +
        '<button type="button" class="os-tool os-i" data-cmd="italic" aria-label="Italic">I</button>' +
        '<button type="button" class="os-tool os-u" data-cmd="underline" aria-label="Underline">U</button>' +
        '<button type="button" class="os-tool" data-cmd="find">Find</button>' +
        '<button type="button" class="os-tool" data-cmd="save">Save</button>' +
      '</div>' +
      '<div class="os-findbar" hidden>' +
        '<label>Find <input class="os-find" type="text" spellcheck="false"></label>' +
        '<label>Replace <input class="os-replace" type="text" spellcheck="false"></label>' +
        '<button type="button" class="os-tool" data-cmd="replace-all">Replace all</button>' +
        '<span class="os-findcount"></span>' +
      '</div>' +
      '<div class="os-page" contenteditable="true" spellcheck="false" role="textbox" aria-multiline="true"></div>' +
      '<div class="os-statusline"></div></div>';
    var page = win.body.querySelector('.os-page');
    var findbar = win.body.querySelector('.os-findbar');
    var findInput = win.body.querySelector('.os-find');
    var replaceInput = win.body.querySelector('.os-replace');
    var count = win.body.querySelector('.os-findcount');
    var statusLine = win.body.querySelector('.os-statusline');

    function setLines(lines) {
      page.innerHTML = lines.map(function(line) {
        return '<div class="os-line">' + (line ? esc(line) : '<br>') + '</div>';
      }).join('');
      paintStatus();
    }

    function lines() {
      var rows = page.querySelectorAll('.os-line, div');
      if (!rows.length) {
        return String(page.textContent || '').split('\n');
      }
      return Array.prototype.map.call(page.children, function(row) {
        return row.textContent;
      });
    }

    function paintTitle() {
      win.setTitle((state.dirty ? '• ' : '') + state.name);
    }

    function paintStatus() {
      var text = lines().join(' ');
      var words = text.split(/\s+/).filter(Boolean).length;
      statusLine.textContent = lines().length + ' lines · ' + words + ' words' +
        (state.saved ? ' · saved' : '');
    }

    function selectionText() {
      var sel = window.getSelection ? window.getSelection() : null;
      if (!sel || !sel.rangeCount || !page.contains(sel.anchorNode)) {
        return '';
      }
      return sel.toString();
    }

    function selectionInfo() {
      var sel = window.getSelection ? window.getSelection() : null;
      var text = selectionText();
      var lineIndex = -1;
      var node;
      if (sel && sel.rangeCount && text) {
        node = sel.anchorNode;
        while (node && node.parentNode !== page) {
          node = node.parentNode;
        }
        lineIndex = Array.prototype.indexOf.call(page.children, node);
      }
      return {text: text, line: lineIndex};
    }

    function emitSelection(detail) {
      var info = selectionInfo();
      info.clicks = detail || 0;
      if (info.text) {
        bus.emit('selection', info);
      }
    }

    page.addEventListener('mouseup', function(event) {
      var detail = event.detail;
      window.setTimeout(function() {
        emitSelection(detail);
      }, 0);
    });
    page.addEventListener('keyup', function(event) {
      if (event.shiftKey) {
        emitSelection(0);
      }
    });
    page.addEventListener('input', function() {
      state.dirty = true;
      state.saved = 0;
      paintTitle();
      paintStatus();
      bus.emit('input', lines());
    });

    function format(cmd) {
      var text = selectionText();
      if (!text) {
        bus.emit('error', 'Select some text first.');
        return;
      }
      page.focus();
      document.execCommand(cmd, false, null);
      state.dirty = true;
      paintTitle();
      bus.emit('format', {cmd: cmd, text: text});
    }

    function save() {
      state.dirty = false;
      state.saved = Date.now();
      paintTitle();
      paintStatus();
      bus.emit('save', {name: state.name, lines: lines()});
    }

    function openFind() {
      findbar.hidden = false;
      var picked = selectionText();
      if (picked && picked.indexOf('\n') === -1) {
        findInput.value = picked;
      }
      findInput.focus();
      findInput.select();
      countMatches();
      bus.emit('find', {});
    }

    function countMatches() {
      var needle = findInput.value;
      var n = 0;
      if (needle) {
        lines().forEach(function(line) {
          n += line.split(needle).length - 1;
        });
      }
      count.textContent = needle ? n + (n === 1 ? ' match' : ' matches') : '';
      return n;
    }

    function replaceAll() {
      var needle = findInput.value;
      var swap = replaceInput.value;
      var n = countMatches();
      if (!needle) {
        findInput.focus();
        return;
      }
      setLines(lines().map(function(line) {
        return line.split(needle).join(swap);
      }));
      state.dirty = true;
      paintTitle();
      count.textContent = n + ' replaced';
      bus.emit('replace', {find: needle, replace: swap, count: n, lines: lines()});
    }

    findInput.addEventListener('input', countMatches);
    [findInput, replaceInput].forEach(function(input) {
      input.addEventListener('keydown', function(event) {
        if (event.key === 'Enter') {
          event.preventDefault();
          if (input === findInput && !replaceInput.value) {
            replaceInput.focus();
          } else {
            replaceAll();
          }
        } else if (event.key === 'Escape') {
          event.preventDefault();
          findbar.hidden = true;
          page.focus();
        }
        event.stopPropagation();
      });
    });

    win.body.querySelector('.os-tools').addEventListener('mousedown', function(event) {
      if (event.target.closest('[data-cmd]')) {
        event.preventDefault();
      }
    });
    win.body.addEventListener('click', function(event) {
      var btn = event.target.closest('[data-cmd]');
      var cmd = btn && btn.getAttribute('data-cmd');
      if (!cmd) {
        return;
      }
      if (cmd === 'bold' || cmd === 'italic' || cmd === 'underline') {
        format(cmd);
      } else if (cmd === 'find') {
        openFind();
      } else if (cmd === 'save') {
        save();
      } else if (cmd === 'replace-all') {
        replaceAll();
      }
    });

    var keys = {
      'Ctrl+F': openFind,
      'Ctrl+S': save,
      'Ctrl+B': function() { format('bold'); },
      'Ctrl+I': function() { format('italic'); },
      'Ctrl+U': function() { format('underline'); }
    };

    function onKey(combo) {
      var fn = keys[combo];
      if (!fn) {
        return false;
      }
      fn();
      return true;
    }

    setLines(doc.lines || []);
    paintTitle();
    var api = {
      state: state,
      on: bus.on,
      onKey: onKey,
      lines: lines,
      setLines: setLines,
      selectionText: selectionText,
      selectionInfo: selectionInfo,
      openFind: openFind,
      replaceAll: replaceAll,
      save: save,
      format: format,
      page: page,
      findInput: findInput,
      replaceInput: replaceInput,
      boldText: function() {
        return Array.prototype.map.call(page.querySelectorAll('b, strong'), function(el) {
          return el.textContent;
        }).join(' ');
      }
    };
    if (options.focus !== false) {
      window.setTimeout(function() { page.focus(); }, 0);
    }
    win.app = api;
    return api;
  }

  /** viewer(win, {name, html}) → zoom with the wheel, the ± buttons or ↑/↓. */
  function viewer(win, spec) {
    var bus = emitter();
    var levels = [100, 200, 300, 400, 600, 800];
    var state = {zoom: 100};
    win.body.innerHTML = '<div class="os-viewer">' +
      '<div class="os-tools"><button type="button" class="os-tool" data-z="-1" aria-label="Zoom out">−</button>' +
      '<b class="os-zoom">100%</b><button type="button" class="os-tool" data-z="1" aria-label="Zoom in">+</button>' +
      '<span class="os-hint">Scroll, or press ↑ ↓</span></div>' +
      '<div class="os-canvas"><div class="os-art">' + (spec.html || '') + '</div></div></div>';
    var art = win.body.querySelector('.os-art');
    var label = win.body.querySelector('.os-zoom');

    function set(pct) {
      state.zoom = pct;
      art.style.transform = 'scale(' + (pct / 100) + ')';
      label.textContent = pct + '%';
      bus.emit('zoom', pct);
    }

    function step(delta) {
      var at = levels.indexOf(state.zoom);
      set(levels[Math.max(0, Math.min(levels.length - 1, at + delta))]);
    }

    win.body.querySelector('.os-canvas').addEventListener('wheel', function(event) {
      event.preventDefault();
      step(event.deltaY < 0 ? 1 : -1);
    }, {passive: false});
    win.body.addEventListener('click', function(event) {
      var btn = event.target.closest('[data-z]');
      if (btn) {
        step(Number(btn.getAttribute('data-z')));
      }
    });
    var api = {
      state: state,
      on: bus.on,
      set: set,
      step: step,
      onKey: function(combo) {
        if (combo === 'ArrowUp') {
          step(1);
          return true;
        }
        if (combo === 'ArrowDown') {
          step(-1);
          return true;
        }
        return false;
      }
    };
    win.app = api;
    return api;
  }

  /**
   * Route whitelisted keys to the focused window's app. Returns unbind.
   * extra: more whitelisted combos for the host (e.g. Escape to close).
   */
  function routeKeys(desk, extra) {
    var map = {};
    ALLOWED.forEach(function(combo) {
      map[combo] = function(event) {
        var win = desk.focused();
        var handled = false;
        if (extra && extra[combo] && extra[combo](event) === true) {
          return true;
        }
        if (win && win.app && win.app.onKey) {
          handled = win.app.onKey(combo, event);
        }
        return handled ? true : false;
      };
    });
    return bindKeys(document, map, {always: ['Ctrl+F', 'Ctrl+S', 'Ctrl+B', 'Ctrl+I', 'Ctrl+U']});
  }

  root.ThinkaOS = {
    ALLOWED: ALLOWED,
    FORBIDDEN: FORBIDDEN,
    normalize: normalize,
    isAllowed: isAllowed,
    isForbidden: isForbidden,
    keycaps: keycaps,
    bindKeys: bindKeys,
    createFs: createFs,
    typeOf: typeOf,
    extOf: extOf,
    formatSize: formatSize,
    formatDate: formatDate,
    fileIcon: fileIcon,
    desktop: desktop,
    files: files,
    notes: notes,
    viewer: viewer,
    routeKeys: routeKeys
  };
})(typeof window !== 'undefined' ? window : globalThis);
