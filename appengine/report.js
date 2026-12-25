/**
 * Printable parent reports from the class hub. Works offline.
 */
'use strict';

(function() {
  var classId = '';

  function $(id) {
    return document.getElementById(id);
  }

  function request(url, done) {
    var xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.onreadystatechange = function() {
      if (xhr.readyState !== 4) return;
      var data = null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch (err) {
        data = null;
      }
      done(xhr.status, data);
    };
    xhr.onerror = function() { done(0, null); };
    xhr.send();
  }

  function starsOf(metrics, weeks, lessons) {
    var values = [];
    weeks.forEach(function(week) {
      var row = (metrics && metrics['t1w' + week]) || {};
      var stars = Number(row.stars) || 0;
      if (stars > 0) values.push(stars);
      else if (lessons && (lessons['t1w' + week + '_exercise'] || lessons['t1w' + week + '_explainer'])) {
        values.push(1);
      }
    });
    if (!values.length) return 0;
    var mean = values.reduce(function(sum, n) { return sum + n; }, 0) / values.length;
    if (mean >= 2.5) return 3;
    if (mean >= 1.5) return 2;
    return 1;
  }

  function starText(stars) {
    if (!stars) return '';
    return (stars >= 1 ? '★' : '☆') + (stars >= 2 ? '★' : '☆') + (stars >= 3 ? '★' : '☆');
  }

  function pageFor(student, klass) {
    var copy = window.ThinkaReportCopy;
    var name = student.firstName || 'Your child';
    var grade = Number(student.grade || (klass && klass.grade) || 0);
    var article = document.createElement('article');
    article.className = 'report-page';
    article.id = 'report-' + student.id;
    var areas = copy.AREAS.map(function(area) {
      var stars = starsOf(student.metrics, area.weeks, student.lessons);
      return '<section class="report-area"><h3>' + area.title + '</h3>' +
          '<div class="report-stars" aria-label="' + (stars ? stars + ' stars' : 'Not yet seen') + '">' +
          starText(stars) + '</div><p>' + copy.sentence(area.id, stars, name) + '</p></section>';
    }).join('');
    var bonus = Number(student.bonusRounds) || 0;
    article.innerHTML =
        '<div class="report-brand"><strong>thinka.</strong><span></span></div>' +
        '<div class="report-who"><h2></h2><p></p></div>' +
        areas +
        '<div class="report-bonus"><strong>Extra challenges done</strong><p></p></div>' +
        (grade >= 4 ? '<div class="report-bonus report-project"><strong>Term project</strong><p></p></div>' : '') +
        (grade >= 8 ? '<div class="report-bonus report-cat"><strong>Computer applications foundations</strong><p></p></div>' : '') +
        '<p class="report-foot">Thinka extra-curricular coding club</p>' +
        '<button type="button" class="tk-btn no-print report-print-one">Print this page</button>';
    article.querySelector('.report-brand span').textContent = copy.header;
    article.querySelector('.report-who h2').textContent = name;
    article.querySelector('.report-who p').textContent =
        (grade ? 'Grade ' + grade : 'Grade not set') +
        (klass && klass.name ? ' · ' + klass.name : '');
    article.querySelector('.report-bonus p').textContent = copy.bonusSentence(name, bonus);
    if (grade >= 4 && article.querySelector('.report-project p')) {
      article.querySelector('.report-project p').textContent = copy.projectSentence(name, student.cart);
    }
    if (grade >= 8 && article.querySelector('.report-cat p')) {
      article.querySelector('.report-cat p').textContent = copy.catSentence(name, student.cat);
    }
    article.querySelector('.report-print-one').onclick = function() {
      document.body.classList.add('print-one');
      var pages = document.querySelectorAll('.report-page');
      pages.forEach(function(page) {
        page.hidden = page !== article;
      });
      window.print();
      pages.forEach(function(page) { page.hidden = false; });
      document.body.classList.remove('print-one');
    };
    return article;
  }

  function paint(report) {
    var host = $('reportPages');
    host.innerHTML = '';
    var students = (report && report.students) || [];
    students.slice().sort(function(a, b) {
      return String(a.firstName || '').localeCompare(String(b.firstName || ''));
    }).forEach(function(student) {
      host.appendChild(pageFor(student, report['class'] || {}));
    });
    if (!students.length) {
      host.innerHTML = '<p class="report-offline">No children in this class yet.</p>';
    }
  }

  function loadReport() {
    if (!classId) return;
    request('/class/api/classes/' + encodeURIComponent(classId) + '/report', function(status, report) {
      if (!status || !report) {
        $('reportOffline').hidden = false;
        return;
      }
      $('reportOffline').hidden = true;
      paint(report);
    });
  }

  function loadClasses() {
    request('/class/api/classes', function(status, data) {
      var classes = (data && data.classes) || [];
      if (!status) {
        $('reportOffline').hidden = false;
        return;
      }
      var pick = $('reportClass');
      pick.innerHTML = '';
      classes.forEach(function(row) {
        var opt = document.createElement('option');
        opt.value = row.id;
        opt.textContent = row.name;
        pick.appendChild(opt);
      });
      if (!classes.length) {
        $('reportOffline').hidden = false;
        $('reportOffline').textContent = 'Add a class on the live board first.';
        return;
      }
      classId = classes[0].id;
      pick.value = classId;
      loadReport();
    });
  }

  $('reportClass').onchange = function() {
    classId = $('reportClass').value;
    loadReport();
  };
  $('reportPrintAll').onclick = function() {
    document.querySelectorAll('.report-page').forEach(function(page) {
      page.hidden = false;
    });
    window.print();
  };

  loadClasses();
})();
