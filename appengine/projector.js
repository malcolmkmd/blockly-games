'use strict';

(function() {
  function query(name) {
    var match = String(location.search || '').match(new RegExp('[?&]' + name + '=([^&]*)'));
    return match ? decodeURIComponent(match[1]) : '';
  }

  function request(url, done) {
    var xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.onreadystatechange = function() {
      if (xhr.readyState !== 4) return;
      var data = null;
      try { data = JSON.parse(xhr.responseText); } catch (err) { data = null; }
      done(xhr.status, data);
    };
    xhr.send();
  }

  function paint(view) {
    document.getElementById('projClass').textContent = view.className || 'Class';
    document.getElementById('projTickets').textContent = 'Tickets fixed: ' + (view.tickets || 0);
    var lanes = document.getElementById('projLanes');
    lanes.innerHTML = '';
    (view.lanes || []).forEach(function(lane) {
      var card = document.createElement('article');
      card.className = 'proj-lane';
      card.innerHTML = '<b></b><span></span><p></p>';
      card.children[0].textContent = lane.name;
      card.children[1].textContent = (lane.score || 0) + ' · ' + (lane.count || 0) + ' children';
      card.children[2].textContent = (lane.names || []).join(', ');
      lanes.appendChild(card);
    });
    var machines = document.getElementById('projMachines');
    machines.innerHTML = '';
    (view.machines || []).forEach(function(machine) {
      var card = document.createElement('article');
      card.className = 'proj-machine';
      card.innerHTML = '<b></b><span></span>';
      card.children[0].textContent = machine.kind === 'dev' ? 'Dev machine' : 'Arcade cabinet';
      card.children[1].textContent = (machine.name ? machine.name + ' · ' : '') + (machine.cost || 0);
      machines.appendChild(card);
    });
  }

  function load() {
    var classId = query('class');
    if (!classId) {
      request('/class/api/classes', function(status, data) {
        var first = data && data.classes && data.classes[0];
        if (first) {
          classId = first.id;
          request('/class/api/classes/' + encodeURIComponent(classId) + '/projector', function(st, body) {
            if (body && body.projector) paint(body.projector);
          });
        }
      });
      return;
    }
    request('/class/api/classes/' + encodeURIComponent(classId) + '/projector', function(st, body) {
      if (body && body.projector) paint(body.projector);
    });
  }

  load();
  setInterval(load, 4000);
})();
