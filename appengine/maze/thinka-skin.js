/**
 * Signal & Paper maze skin. World follows the lesson week.
 */
(function() {
  var week = 0;
  try {
    week = Number(new URLSearchParams(location.search).get('lesson')) || 0;
  } catch (err) {
    week = 0;
  }
  var world = 'karoo';
  if (week === 6) world = 'garden';
  if (week === 7) world = 'coast';
  if (week === 8) world = 'depot';
  function boot() {
    if (!document.body) {
      return;
    }
    document.body.setAttribute('data-world', world);
    document.body.classList.add('thinka-maze');
    var tries = 0;
    var timer = setInterval(function() {
      var tiles = 'maze/tiles_' + world + '.png';
      document.querySelectorAll('svg image').forEach(function(node) {
        var href = node.getAttribute('href') || node.getAttribute('xlink:href') || '';
        if (href.indexOf('tiles_') !== -1) {
          node.setAttribute('href', tiles);
          node.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', tiles);
        }
      });
      tries++;
      if (tries > 40) {
        clearInterval(timer);
      }
    }, 150);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
