/**
 * Signal & Paper skin for the Blockly games (Bird, Turtle, Movie, Pond).
 * World follows the lesson week. (It began as the 2D maze's skin; the 2D
 * maze is retired since Cycle 17 and Thinka Quest has its own look.)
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
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
