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
    var games = (student.extraGames || []).filter(function(g) { return Number(g.stars) > 0; });
    article.innerHTML =
        '<div class="report-brand"><strong>thinka.</strong><span></span></div>' +
        '<div class="report-who"><h2></h2><p></p></div>' +
        areas +
        '<div class="report-bonus report-badges progress-badges"><strong>Badges</strong><div class="report-badge-row"></div></div>' +
        '<div class="report-bonus report-extra"><strong>Extra-curricular games and challenges</strong>' +
          '<p class="report-extra-lead"></p><p class="report-extra-bonus"></p><ul class="report-games"></ul></div>' +
        (grade >= 4 ? '<div class="report-bonus report-project"><strong>Term project</strong><p></p></div>' : '') +
        (grade >= 8 ? '<div class="report-bonus report-cat"><strong>Computer applications foundations</strong><p></p></div>' : '') +
        '<p class="report-foot">Thinka extra-curricular coding club</p>' +
        '<button type="button" class="tk-btn no-print report-print-one">Print this page</button>';
    article.querySelector('.report-brand span').textContent = copy.header;
    article.querySelector('.report-who h2').textContent = name;
    article.querySelector('.report-who p').textContent =
        (grade ? 'Grade ' + grade : 'Grade not set') +
        (klass && klass.name ? ' · ' + klass.name : '');
    article.querySelector('.report-extra-lead').textContent = copy.extraGamesSentence(name, student.extraGames || []);
    article.querySelector('.report-extra-bonus').textContent = copy.bonusSentence(name, bonus);
    var list = article.querySelector('.report-games');
    games.forEach(function(game) {
      var li = document.createElement('li');
      li.className = 'report-game' + (game.trophy ? ' is-trophy' : '');
      li.setAttribute('data-game', game.id);
      li.innerHTML = '<span class="report-game-stars" aria-hidden="true"></span><span class="report-game-line"></span>';
      li.children[0].textContent = starText(Number(game.stars) || 0);
      li.children[1].textContent = copy.gameLine(game);
      list.appendChild(li);
    });
    if (!games.length) {
      list.hidden = true;
    }
    var badgeHost = article.querySelector('.report-badge-row');
    var badgeIds = ((student.rewards && student.rewards.badges) || []).filter(function(id) {
      return String(id).indexOf('game-') !== 0;
    });
    badgeIds.forEach(function(id) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'report-badge is-earned';
      btn.setAttribute('data-badge', id);
      var meta = window.ThinkaRewards && ThinkaRewards.badgeById ? ThinkaRewards.badgeById(id) : null;
      btn.title = meta ? meta.name : id.replace(/-/g, ' ');
      btn.innerHTML = window.ThinkaRewards && ThinkaRewards.icon ? ThinkaRewards.icon(id, true) : '';
      badgeHost.appendChild(btn);
    });
    if (!badgeIds.length) {
      article.querySelector('.report-badges').hidden = true;
    } else if (window.ThinkaRewards && ThinkaRewards.bindTaps) {
      ThinkaRewards.bindTaps(article);
    }
    if (grade >= 4 && article.querySelector('.report-project p')) {
      article.querySelector('.report-project p').textContent = copy.projectSentence(name, student.cart);
    }
    if (grade >= 8 && article.querySelector('.report-cat p')) {
      article.querySelector('.report-cat p').textContent = copy.catSentence(name, student.cat);
    }
    article.setAttribute('data-child', student.id);
    article.querySelector('.report-print-one').textContent = 'Print this child (2 pages)';
    article.querySelector('.report-print-one').onclick = function() {
      printOnly(function(page) { return page.getAttribute('data-child') === student.id; });
    };
    return article;
  }

  function printOnly(keep) {
    document.body.classList.add('print-one');
    var pages = document.querySelectorAll('.report-page');
    pages.forEach(function(page) {
      page.hidden = !keep(page);
    });
    window.print();
    pages.forEach(function(page) { page.hidden = false; });
    document.body.classList.remove('print-one');
  }

  // -------------------------------------------------------------------
  // Page 2: the showcase page (gr4-9-term1-plan.md §10.3,
  // term1-2027-plan.md §(f2.2)). A picture of the child's actual work,
  // its title and theme, what they built and what they learned.

  var DEFAULT_COLOURS = ['#2A2147', '#F6E4D0', '#C9772B', '#FFC233'];

  function esc(text) {
    return String(text == null ? '' : text).replace(/[&<>"]/g, function(ch) {
      return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[ch];
    });
  }

  function coloursOf(cart) {
    var c = cart && cart.palette && cart.palette.colours;
    return Array.isArray(c) && c.length === 4 && c.every(function(x) { return /^#[0-9a-fA-F]{6}$/.test(x); }) ? c : DEFAULT_COLOURS;
  }

  /** A pixel sprite (base36, palette slots 1–4) as crisp SVG rects. */
  function spriteRects(sprite, colours, x, y, size) {
    if (!sprite || !sprite.frames || !sprite.frames[0]) {
      return '';
    }
    var w = Math.max(4, Math.min(24, Number(sprite.w) || 16));
    var h = Math.max(4, Math.min(24, Number(sprite.h) || w));
    var s = String(sprite.frames[0]);
    var cell = size / w;
    var out = '';
    for (var i = 0; i < w * h; i++) {
      var v = parseInt(s.charAt(i), 36) || 0;
      if (v) {
        out += '<rect x="' + (x + (i % w) * cell).toFixed(1) + '" y="' + (y + Math.floor(i / w) * cell).toFixed(1) + '" width="' + (cell + 0.05).toFixed(2) +
          '" height="' + (cell + 0.05).toFixed(2) + '" fill="' + colours[(v - 1) % 4] + '"/>';
      }
    }
    return out;
  }

  /** The title card, drawn at print time from the cart (title, tagline, palette, hero). */
  function titleCard(cart) {
    var c = coloursOf(cart);
    var p = (cart && cart.polish) || {};
    var tc = [1, 2, 3].indexOf(Number(p.titleColour)) !== -1 ? Number(p.titleColour) : 3;
    var title = esc(window.ThinkaReportCopy.cleanTitle(cart && cart.title));
    var tag = esc(String((cart && cart.tagline) || '').slice(0, 40));
    var hero = spriteRects(cart && cart.sprites && cart.sprites.hero, c, 52, 96, 72);
    return '<svg class="sc-titlecard" viewBox="0 0 176 240" role="img" aria-label="Title card">' +
      '<rect width="176" height="240" rx="12" fill="' + c[0] + '"/>' +
      '<rect x="8" y="8" width="160" height="224" rx="8" fill="none" stroke="' + c[2] + '" stroke-width="2" stroke-dasharray="4 4"/>' +
      '<text x="88" y="44" text-anchor="middle" font-family="Bricolage Grotesque, Andika, sans-serif" font-weight="800" font-size="' + (title.length > 14 ? 15 : 20) +
        '" fill="' + c[tc] + '">' + title + '</text>' +
      '<text x="88" y="66" text-anchor="middle" font-family="Andika, sans-serif" font-size="10" fill="' + c[1] + '">' + tag + '</text>' +
      hero +
      '<rect x="40" y="196" width="96" height="20" rx="10" fill="' + c[3] + '"/>' +
      '<text x="88" y="210" text-anchor="middle" font-family="Andika, sans-serif" font-weight="700" font-size="10" fill="' + c[0] + '">Version 1.0</text>' +
      '</svg>';
  }

  function towerSvg(lit) {
    var lamps = ['#FF5A1F', '#8B6CF6', '#14B8A6', '#FF6FA3', '#C9772B', '#1FA463', '#3FA9F5', '#FFC233'];
    var out = '<svg class="sc-art sc-towerart" viewBox="0 0 320 200" role="img" aria-label="Signal Tower"><rect width="320" height="200" rx="10" fill="#FFF3CC"/>' +
      '<path d="M130 190 L150 30 H170 L190 190Z" fill="#B9AED0" stroke="#241C35" stroke-width="3"/>';
    for (var i = 0; i < 8; i++) {
      out += '<circle cx="160" cy="' + (176 - i * 19) + '" r="7" fill="' + (i < lit ? lamps[i] : '#F2EADB') + '" stroke="#241C35" stroke-width="2"/>';
    }
    return out + '</svg>';
  }

  function snapshotHtml(snap) {
    var w = Number(snap.w) || 240;
    var scale = Math.max(1, Math.floor(480 / w));
    return '<img class="sc-snap" src="' + esc(snap.img) + '" alt="A picture of the game" width="' + (w * scale) + '" height="' +
      Math.round((Number(snap.h) || 136) * scale) + '">';
  }

  function showcasePageFor(student, klass) {
    var copy = window.ThinkaReportCopy;
    var name = student.firstName || 'Your child';
    var grade = Number(student.grade || (klass && klass.grade) || 0);
    var frozen = student.showcaseFrozen || {};
    var cart = frozen.cart || student.cart || null;
    var piece = frozen.piece || student.showcase || null;
    var page;
    var picture;
    var swatches = '';
    var launched = cart && Number(cart.launchedAt) > 0;
    if (grade >= 4 && cart && (launched || cart.snapshot || cart.title)) {
      page = copy.gameShowcase(name, grade, cart, {plays: frozen.plays || (student.arcade || {}).plays, minis: frozen.minis || (student.arcade || {}).minis});
      var snap = cart.snapshot && cart.snapshot.img && !(student.arcade && student.arcade.hidden) ? cart.snapshot : null;
      picture = '<div class="sc-game">' + (snap ? '<div class="sc-frame">' + snapshotHtml(snap) + '</div>' : '') + titleCard(cart) + '</div>';
      swatches = coloursOf(cart).map(function(c) { return '<i style="background:' + c + '"></i>'; }).join('');
    } else if (piece && window.ThinkaShowcaseArt) {
      var f = ThinkaShowcaseArt.facts(piece);
      page = copy.pieceShowcase(name, grade, piece, f);
      picture = '<div class="sc-frame sc-frame--piece' + (piece.kind === 'story' ? ' is-story' : '') + '">' + ThinkaShowcaseArt.svg(piece, {cls: 'sc-art'}) + '</div>';
      swatches = ThinkaShowcaseArt.clean(piece).colours.map(function(c) { return '<i style="background:' + c + '"></i>'; }).join('');
    } else {
      page = copy.towerShowcase(name, frozen.towerLamps || student.towerLamps);
      picture = '<div class="sc-frame sc-frame--piece">' + towerSvg(frozen.towerLamps || student.towerLamps || 0) + '</div>';
    }
    var article = document.createElement('article');
    article.className = 'report-page report-showcase';
    article.id = 'showcase-' + student.id;
    article.setAttribute('data-child', student.id);
    article.innerHTML =
        '<div class="report-brand"><strong>thinka.</strong><span>' + esc(copy.header) + '</span></div>' +
        '<div class="sc-head"><h2>' + esc(page.heading) + '</h2><p class="sc-titleline"><b>' + esc(page.title) + '</b> · ' + esc(page.theme) +
          (swatches ? '<span class="sc-swatches">' + swatches + '</span>' : '') + '</p></div>' +
        picture +
        '<svg class="sc-signal" viewBox="0 0 600 14" preserveAspectRatio="none" aria-hidden="true"><path d="M0 7 H600" stroke="#FF5A1F" stroke-width="2.5" stroke-dasharray="2 8" stroke-linecap="round"/></svg>' +
        '<div class="sc-notes"><section class="sc-card"><h3>What ' + esc(name) + ' built</h3><ul>' +
          page.built.map(function(l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul></section>' +
        '<section class="sc-card"><h3>What ' + esc(name) + ' learned</h3><ul>' +
          page.learned.map(function(l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul></section></div>' +
        (page.played ? '<p class="sc-played">' + esc(page.played) + '</p>' : '') +
        '<div class="report-bonus sc-home"><strong>Something to try at home</strong><p>' + esc(page.home) + '</p></div>' +
        '<p class="report-foot">Thinka extra-curricular coding club</p>' +
        '<button type="button" class="tk-btn no-print report-print-one">Print this showcase page</button>';
    article.querySelector('.report-print-one').onclick = function() {
      printOnly(function(p) { return p === article; });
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
      host.appendChild(showcasePageFor(student, report['class'] || {}));
    });
    if (!students.length) {
      host.innerHTML = '<p class="report-offline">No children in this class yet.</p>';
    }
  }

  function loadReport() {
    if (!classId) return;
    // term-report also freezes each child's showcase for the term (students[sid].showcase.t1).
    request('/class/api/classes/' + encodeURIComponent(classId) + '/term-report?term=1', function(status, report) {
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
      var wanted = (location.search.match(/[?&]class=([A-Za-z0-9_]+)/) || [])[1];
      classId = wanted && classes.some(function(row) { return row.id === wanted; }) ? wanted : classes[0].id;
      pick.value = classId;
      loadReport();
    });
  }

  $('reportClass').onchange = function() {
    classId = $('reportClass').value;
    loadReport();
  };
  $('reportPrintShowcase').onclick = function() {
    printOnly(function(page) { return page.classList.contains('report-showcase'); });
  };
  $('reportPrintAll').onclick = function() {
    document.querySelectorAll('.report-page').forEach(function(page) {
      page.hidden = false;
    });
    window.print();
  };

  loadClasses();
})();
