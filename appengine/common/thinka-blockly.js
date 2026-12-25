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
    if (/\b(colour|color|random|number)\b/.test(t) && !/\b(forward|move)\b/.test(t)) return VALUE;
    return MOVE;
  }

  function paint() {
    document.querySelectorAll('.blocklyDraggable, .blocklyFlyout .blocklyDraggable').forEach(function(block) {
      var fill = colourFor(block.textContent);
      var main = block.querySelector('.blocklyPath');
      if (main) main.setAttribute('fill', fill);
      var dark = fill === TURN || fill === LOOP || fill === LOGIC;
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
      if (running) {
        path.style.stroke = '#FF5A1F';
        path.style.strokeWidth = '5px';
      } else {
        path.style.stroke = '';
        path.style.strokeWidth = '';
      }
    });
  }

  function layoutMaze() {
    if (!document.body.classList.contains('thinka-maze')) return;
    var blockly = document.getElementById('blockly');
    if (!blockly) return;
    var rtl = document.documentElement.dir === 'RTL';
    blockly.style.left = rtl ? '10px' : '560px';
    blockly.style.width = Math.max(320, window.innerWidth - 580) + 'px';
  }

  function boot() {
    document.body.classList.add('thinka-blocks');
    document.body.setAttribute('data-world', worldFromLesson());
    if ((location.pathname || '').indexOf('maze') !== -1) {
      document.body.classList.add('thinka-maze');
    }
    paint();
    markRunning();
    layoutMaze();
    setInterval(function() {
      paint();
      markRunning();
      layoutMaze();
    }, 120);
    window.addEventListener('resize', layoutMaze);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
