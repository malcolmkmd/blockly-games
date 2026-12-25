/**
 * Eight weekly Depot Bonus jobs. Each has three short stages.
 */
(function(root) {
  var STAGES = {
    1: ['Place the screen, keys and battery.', 'Sort the mouse as input.', 'Trace a key press to the screen.'],
    2: ['Follow the wire with a held drag.', 'Double-click to test the lantern.', 'Right-click to open the fuse menu.'],
    3: ['Type the missing letters.', 'Use Shift for the capital.', 'Finish the stall sign.'],
    4: ['Type the price R12.50.', 'Copy the next line.', 'Fix the typo in place.'],
    5: ['Put the first repair step down.', 'Order the middle steps.', 'Run the pump steps.'],
    6: ['Draw the route with your finger.', 'Count the shorter plan.', 'Pick the plan that misses the protea.'],
    7: ['Find the repeating blink.', 'Fold it into a repeat.', 'Check the lamp pattern.'],
    8: ['Run the cards.', 'Find the Jacaranda bug.', 'Fix one card and run again.']
  };

  function boot(week, stageEl, done) {
    var stages = STAGES[week] || STAGES[1];
    var at = 0;
    function paint() {
      stageEl.innerHTML = '';
      var card = document.createElement('div');
      card.className = 'bench';
      var chip = document.createElement('p');
      chip.className = 'speech-chip';
      chip.textContent = 'Depot Bonus · week ' + week;
      var line = document.createElement('p');
      line.textContent = stages[at];
      card.appendChild(chip);
      card.appendChild(line);
      if (week === 2 && at === 0) {
        var plug = document.createElement('button');
        plug.className = 'plug';
        plug.textContent = 'Wire';
        var sock = document.createElement('div');
        sock.className = 'socket';
        sock.textContent = 'Lantern';
        plug.onclick = function() { plug.classList.add('is-held'); };
        sock.onclick = function() {
          if (plug.classList.contains('is-held')) {
            at += 1;
            paint();
          }
        };
        card.appendChild(plug);
        card.appendChild(sock);
      }
      var btn = document.createElement('button');
      btn.className = 'tk-btn tk-btn--go';
      btn.textContent = at === stages.length - 1 ? 'Finish the fix' : 'Next step';
      btn.onclick = function() {
        at += 1;
        if (at >= stages.length) {
          done();
        } else {
          paint();
        }
      };
      card.appendChild(btn);
      stageEl.appendChild(card);
    }
    paint();
  }

  root.RebootBonusJobs = {stages: STAGES, boot: boot};
})(typeof window !== 'undefined' ? window : globalThis);
