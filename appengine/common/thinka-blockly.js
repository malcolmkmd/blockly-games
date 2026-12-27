/**
 * Signal & Paper Blockly theme. Works with compiled Blockly Games bundles
 * that do not export the workspace object.
 */
(function() {
  var MOVE = '#3FA9F5';
  var TURN = '#1E7FCB';
  var LOOP = '#8B6CF6';
  var LOGIC = '#0E8A7D';
  var EVENT = '#FF5A1F';
  var VALUE = '#FFC233';
  var ACTION = '#1FA463';

  function worldFromLesson() {
    var week = 0;
    try {
      week = Number(new URLSearchParams(location.search).get('lesson')) || 0;
    } catch (err) {
      week = 0;
    }
    if (week === 6) return 'garden';
    if (week === 7) return 'coast';
    if (week === 8) return 'depot';
    var page = (location.pathname.split('/').pop() || '').replace('.html', '');
    if (page === 'maze') return 'karoo';
    if (page === 'turtle' || page === 'bird' || page === 'movie') return 'garden';
    if (page.indexOf('pond') === 0) return 'coast';
    return 'karoo';
  }

  function colourFor(text) {
    var t = String(text || '').toLowerCase();
    if (/\b(turn|left|right)\b|↺|↻/.test(t)) return TURN;
    if (/\b(repeat|while|until|loop)\b/.test(t)) return LOOP;
    if (/\b(if|else|path|and|or|not)\b|[=<>]/.test(t)) return LOGIC;
    if (/\b(start|when|click)\b/.test(t)) return EVENT;
    if (/\b(pen|paint|draw|cannon|fire|shoot|swim|stop|play|note|rest|print|say|stamp)\b/.test(t)) return ACTION;
    if (/\b(colour|color|random|number|heading|angle|health|speed)\b/.test(t) && !/\b(forward|move)\b/.test(t)) return VALUE;
    return MOVE;
  }

  function paintCategories() {
    var hues = {
      turtle: '#3FA9F5',
      colour: '#FFC233',
      color: '#FFC233',
      logic: '#14B8A6',
      loops: '#8B6CF6',
      math: '#FFC233',
      lists: '#1FA463',
      variables: '#FF6FA3',
      functions: '#C9772B',
      movie: '#3FA9F5',
      pond: '#14B8A6'
    };
    document.querySelectorAll('.blocklyTreeRow').forEach(function(row) {
      var label = ((row.textContent || '').trim().split(/\s+/)[0] || '').toLowerCase();
      var hue = hues[label] || '#3FA9F5';
      row.classList.add('thinka-cat-chip');
      row.style.setProperty('--cat', hue);
    });
  }

  function paint() {
    paintCategories();
    document.querySelectorAll('.blocklyPath').forEach(function(path) {
      var block = path.parentNode;
      if (!block || !block.querySelector) return;
      var fill = colourFor(block.textContent);
      path.setAttribute('fill', fill);
      path.setAttribute('fill-opacity', '1');
      path.style.opacity = '1';
      var dark = fill === TURN || fill === LOOP || fill === LOGIC || fill === ACTION || fill === EVENT;
      block.querySelectorAll('.blocklyText').forEach(function(node) {
        node.setAttribute('fill', dark ? '#FFFFFF' : '#241C35');
      });
    });
  }

  function markRunning() {
    document.querySelectorAll('.blocklyPath').forEach(function(path) {
      var filter = path.getAttribute('filter') || '';
      var running = filter && filter !== 'none';
      path.classList.toggle('thinka-running-path', !!running);
    });
  }

  function boardBox() {
    return document.getElementById('svgMaze') ||
        document.getElementById('svgBird') ||
        document.getElementById('display') ||
        document.querySelector('#visualization svg, #visualization canvas') ||
        document.getElementById('visualization');
  }

  function visibleFlyout() {
    var flies = document.querySelectorAll('svg.blocklyFlyout');
    for (var i = 0; i < flies.length; i++) {
      var box = flies[i].getBoundingClientRect();
      if (box.width > 8 && getComputedStyle(flies[i]).display !== 'none') {
        return flies[i];
      }
    }
    return null;
  }

  function fitFlyout(fly) {
    if (!fly) return;
    var flyBox = fly.getBoundingClientRect();
    var maxRight = flyBox.left;
    fly.querySelectorAll('.blocklyDraggable .blocklyPath, .blocklyFlyoutButton').forEach(function(node) {
      var box = node.getBoundingClientRect();
      if (box.width > 2) maxRight = Math.max(maxRight, box.right);
    });
    var need = Math.ceil(maxRight - flyBox.left + 18);
    var current = Math.round(flyBox.width);
    if (need > current + 2) {
      fly.setAttribute('width', String(need));
      fly.style.width = need + 'px';
      var bg = fly.querySelector('.blocklyFlyoutBackground');
      if (bg) {
        var d = bg.getAttribute('d') || '';
        // Keep the paper card as wide as the blocks it holds.
        bg.setAttribute('d', d.replace(/h\s*-?[\d.]+/i, 'h ' + need));
      }
    }
  }

  function cardWorkspace() {
    var svg = document.querySelector('.blocklyInjectionDiv > svg.blocklySvg:not(.blocklyFlyout)') ||
        document.querySelector('svg.blocklySvg:not(.blocklyFlyout)');
    var main = document.querySelector('.blocklyMainBackground');
    if (!svg || !main) return;
    var svgBox = svg.getBoundingClientRect();
    var tool = document.querySelector('.blocklyToolboxDiv');
    var fly = visibleFlyout();
    fitFlyout(fly);
    fly = visibleFlyout();
    var left = 0;
    var toolBox = tool ? tool.getBoundingClientRect() : null;
    var toolVisible = toolBox && toolBox.width > 8 && getComputedStyle(tool).display !== 'none';
    if (toolVisible) {
      left = Math.max(left, toolBox.right - svgBox.left);
      tool.classList.toggle('thinka-toolbox-joined', !!fly);
    } else if (tool) {
      tool.classList.remove('thinka-toolbox-joined');
    }
    document.querySelectorAll('svg.blocklyFlyout').forEach(function(node) {
      node.classList.toggle('thinka-flyout-joined', node === fly && toolVisible);
    });
    if (fly) {
      left = Math.max(left, fly.getBoundingClientRect().right - svgBox.left);
    }
    var gap = left > 0 ? 10 : 0;
    var x = Math.round(left + gap);
    var width = Math.max(80, Math.round(svgBox.width - x - 3));
    var height = Math.max(40, Math.round(svgBox.height - 6));
    main.setAttribute('x', String(x));
    main.setAttribute('y', '2');
    main.setAttribute('width', String(width));
    main.setAttribute('height', String(height));
    main.setAttribute('rx', '16');
    main.setAttribute('ry', '16');
    shiftCanvas(svg, toolVisible ? fly : null);
  }

  function shiftCanvas(svg, fly) {
    var canvas = svg.querySelector('.blocklyBlockCanvas');
    var bubble = svg.querySelector('.blocklyBubbleCanvas');
    if (!canvas) return;
    var raw = canvas.getAttribute('transform') || 'translate(0,0) scale(1)';
    var match = raw.match(/translate\(\s*([-\d.]+)[ ,]+([-\d.]+)\s*\)\s*scale\(\s*([-\d.]+)\s*\)/);
    if (!match) return;
    var current = Number(match[1]);
    var y = match[2];
    var scale = match[3];
    var written = canvas.getAttribute('data-thinka-written');
    var base = canvas.getAttribute('data-thinka-base');
    if (written !== null && Math.abs(current - Number(written)) < 0.6) {
      current = Number(base);
    }
    var extra = fly ? Math.round(fly.getBoundingClientRect().width) : 0;
    var nextX = current + extra;
    var next = 'translate(' + nextX + ',' + y + ') scale(' + scale + ')';
    canvas.setAttribute('transform', next);
    if (bubble) bubble.setAttribute('transform', next);
    canvas.setAttribute('data-thinka-base', String(current));
    canvas.setAttribute('data-thinka-written', String(nextX));
  }

  function layout() {
    var blockly = document.getElementById('blockly') || document.getElementById('tabarea');
    var board = boardBox();
    if (!blockly || !board) return;
    var rtl = document.documentElement.dir === 'RTL';
    var rect = board.getBoundingClientRect();
    var gap = 16;
    if (rtl) {
      blockly.style.left = '10px';
      blockly.style.width = Math.max(320, rect.left - 26) + 'px';
    } else {
      var left = Math.round(rect.right + gap);
      blockly.style.left = left + 'px';
      blockly.style.width = Math.max(320, window.innerWidth - left - 12) + 'px';
    }
    var tab = document.getElementById('tabarea');
    var editor = document.getElementById('editor');
    if (tab && blockly !== tab) {
      tab.style.left = blockly.style.left;
      tab.style.width = blockly.style.width;
    }
    if (editor) {
      editor.style.left = blockly.style.left;
      editor.style.width = blockly.style.width;
    }
    cardWorkspace();
  }

  function boot() {
    document.body.classList.add('thinka-blocks');
    document.body.setAttribute('data-world', worldFromLesson());
    if ((location.pathname || '').indexOf('maze') !== -1) {
      document.body.classList.add('thinka-maze');
    }
    paint();
    markRunning();
    layout();
    setInterval(function() {
      paint();
      markRunning();
      layout();
    }, 120);
    window.addEventListener('resize', layout);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
