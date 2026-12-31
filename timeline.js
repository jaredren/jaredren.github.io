/* Research timeline: a small Gantt-style chart drawn from the entries already on the page.
   See MAINTAINING.md for how to add or change an entry.

   Where the dates come from
   - Ongoing projects: the visible line "Mon YYYY to present" (or "Mon YYYY to Mon YYYY").
   - Publications: data-start / data-end (the period of work) and data-date (month published
     or presented) on the publication's <li>, all written as YYYY-MM.
   Grouping
   - A publication is drawn under an ongoing project when that project's text links to it.
   - Publications no project links to go in "Other publications". */
(function () {
  var host = document.getElementById('timeline');
  if (!host) return;
  var chart = host.querySelector('.tl');
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var WINDOW_QUARTERS = 8; // show at most the most recent two years

  function idxOf(y, m) { return y * 12 + (m - 1); }
  function fromAttr(s) {
    var m = /^(\d{4})-(\d{2})$/.exec(s || '');
    return m && +m[2] >= 1 && +m[2] <= 12 ? idxOf(+m[1], +m[2]) : null;
  }
  function label(i) { return MON[((i % 12) + 12) % 12] + ' ' + Math.floor(i / 12); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  var now = new Date();
  var daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  var nowIdx = idxOf(now.getFullYear(), now.getMonth() + 1) + now.getDate() / daysInMonth;

  var rows = [];
  var problems = [];
  var RE = /([A-Z][a-z]{2}) (\d{4}) to (present|([A-Z][a-z]{2}) (\d{4}))/;

  Array.prototype.forEach.call(document.querySelectorAll('ul.pubs li[id]'), function (li) {
    var keyEl = li.querySelector('.key');
    var titleEl = li.querySelector('.pub-title');
    if (!keyEl || !titleEl) return;
    var key = keyEl.textContent;
    var isProject = li.id.charAt(0) === 'o';
    var start = null, end = null, ongoing = false, role = '';

    if (isProject) {
      var roleLine = li.querySelector('.authors');
      var m = roleLine ? RE.exec(roleLine.textContent) : null;
      if (m && MON.indexOf(m[1]) > -1) {
        start = idxOf(+m[2], MON.indexOf(m[1]) + 1);
        if (m[3] === 'present') { ongoing = true; end = nowIdx; }
        else if (MON.indexOf(m[4]) > -1) { end = idxOf(+m[5], MON.indexOf(m[4]) + 1) + 1; }
        var me = roleLine.querySelector('.me');
        role = me ? me.textContent : '';
      }
      if (start == null || end == null) {
        problems.push(key + ' needs a date line such as "Nov 2026 to present"');
        return;
      }
    } else {
      start = fromAttr(li.dataset.start);
      end = li.dataset.end ? fromAttr(li.dataset.end) : null;
      if (start == null || end == null) {
        problems.push(key + ' needs data-start and data-end (YYYY-MM)');
        return;
      }
      end += 1;
      role = li.dataset.role || '';
      if (li.dataset.date && fromAttr(li.dataset.date) == null) problems.push(key + ' has a data-date that is not YYYY-MM');
    }
    if (end <= start) { problems.push(key + ' ends before it starts'); return; }

    var cites = [];
    Array.prototype.forEach.call(li.querySelectorAll('a[href^="#"]'), function (a) {
      cites.push(a.getAttribute('href').slice(1));
    });

    rows.push({
      id: li.id, key: key,
      title: li.dataset.project || titleEl.textContent,
      role: role, start: start, end: end, ongoing: ongoing,
      dot: isProject ? null : fromAttr(li.dataset.date),
      pub: !isProject, cites: cites
    });
  });

  var preview = document.documentElement.hasAttribute('data-preview');
  if (problems.length) {
    if (window.console && console.warn) console.warn('Timeline: ' + problems.join('; '));
    if (preview) {
      chart.appendChild(el('p', 'tl-warn', 'Not on the timeline: ' + problems.join('. ') + '.'));
      host.hidden = false;
    }
  }
  if (!rows.length) return;

  // Projects in the order they are listed, each followed by the publications it links to.
  // Publications no project links to go in their own group at the end.
  var byId = {}, used = {}, ordered = [];
  rows.forEach(function (r) { byId[r.id] = r; });
  rows.filter(function (r) { return !r.pub; }).forEach(function (o) {
    ordered.push(o);
    o.cites.forEach(function (id) {
      var c = byId[id];
      if (c && c.pub && !used[id]) { used[id] = true; c.child = true; ordered.push(c); }
    });
  });
  var rest = rows.filter(function (r) { return r.pub && !used[r.id]; })
    .sort(function (a, b) { return a.start - b.start; });
  rows = ordered.concat(rest);

  // The axis runs in whole quarters and shows at most the most recent WINDOW_QUARTERS.
  var earliest = Math.floor(Math.min.apply(null, rows.map(function (r) { return r.start; })) / 3) * 3;
  var max = Math.ceil(nowIdx / 3) * 3;
  var min = Math.max(earliest, max - WINDOW_QUARTERS * 3);
  if (max - min < 12) max = min + 12;
  var n = max - min;
  function frac(i) { return (i - min) / n; }
  function pct(i) { return (frac(i) * 100).toFixed(3) + '%'; }

  // Drop anything that ended before the window opens.
  rows = rows.filter(function (r) {
    return Math.max(r.end, r.dot == null ? r.end : r.dot + 1) > min;
  });
  if (!rows.length) return;
  var firstOther = null;
  rows.forEach(function (r) { if (r.pub && !r.child && !firstOther) firstOther = r; });

  chart.style.setProperty('--n', n);
  chart.style.setProperty('--q', n / 3);

  var axis = el('div', 'tl-axis');
  axis.setAttribute('aria-hidden', 'true');
  for (var i = min; i < max; i += 3) {
    var cell = el('span', 'tl-m');
    var q = (((i % 12) + 12) % 12) / 3 + 1;
    cell.appendChild(el('span', 'tl-q', 'Q' + q));
    if (q === 1 || i === min) cell.appendChild(el('span', 'tl-y', String(Math.floor(i / 12))));
    axis.appendChild(cell);
  }
  chart.appendChild(axis);

  var touch = window.matchMedia && window.matchMedia('(hover: none)').matches;
  var list = el('ol', 'tl-rows');
  function closeAll(except) {
    Array.prototype.forEach.call(list.querySelectorAll('.tl-link.is-open'), function (x) {
      if (x !== except) x.classList.remove('is-open');
    });
  }

  if (rows.some(function (r) { return !r.pub; })) list.appendChild(el('li', 'tl-cap tl-cap-first', 'Projects'));

  rows.forEach(function (r, k) {
    var span = label(r.start) + ' to ' + (r.ongoing ? 'present' : label(r.end - 1));
    var months = Math.max(1, Math.round(r.end - r.start));
    var dur = months + (months === 1 ? ' month' : ' months');
    var dotAt = r.dot == null ? null : r.dot + 0.5;
    var said = r.dot == null ? '' : ', published or presented ' + label(r.dot);

    if (r === firstOther) list.appendChild(el('li', 'tl-cap', 'Other publications'));

    var li = el('li', 'tl-row' + (r.ongoing ? ' is-ongoing' : ' is-done') + (r.pub ? ' is-pub' : '') + (r.child ? ' is-child' : ''));
    li.style.setProperty('--i', k);
    var a = el('a', 'tl-link');
    a.href = '#' + r.id;

    var lab = el('span', 'tl-label');
    lab.appendChild(el('span', 'tl-key', r.key));
    lab.appendChild(el('span', 'sr-only', ' ' + r.title + ', ' + span + ', ' + dur + (r.ongoing ? ', ongoing' : '') + said));
    a.appendChild(lab);

    var track = el('span', 'tl-track');
    track.setAttribute('aria-hidden', 'true');

    // The line stops at its dot when the dot falls inside the period of work.
    var from = Math.max(r.start, min);
    var to = r.end;
    if (dotAt != null && dotAt > r.start && dotAt < to) to = dotAt;
    if (to > from) {
      var bar = el('span', 'tl-bar' + (r.start < min ? ' is-clipped' : ''));
      bar.style.left = pct(from);
      bar.style.width = ((to - from) / n * 100).toFixed(3) + '%';
      track.appendChild(bar);
    }
    // A dotted connector when the work ended before it was published.
    if (dotAt != null && dotAt > to && dotAt > min) {
      var conn = el('span', 'tl-conn');
      var cFrom = Math.max(to, min);
      conn.style.left = pct(cFrom);
      conn.style.width = ((dotAt - cFrom) / n * 100).toFixed(3) + '%';
      track.appendChild(conn);
    }
    if (dotAt != null && dotAt > min) {
      var mk = el('span', 'tl-mark');
      mk.style.left = pct(dotAt);
      track.appendChild(mk);
    }

    var pop = el('span', 'tl-pop');
    pop.appendChild(el('span', 'tl-pop-t', r.title));
    pop.appendChild(el('span', 'tl-pop-m', (r.role ? r.role + ' \u00b7 ' : '') + span + ' \u00b7 ' + dur));
    if (r.dot != null) pop.appendChild(el('span', 'tl-pop-m', 'Published or presented ' + label(r.dot)));
    pop.appendChild(el('span', 'tl-pop-hint', 'Tap again to open the entry'));
    if (frac(from) > 0.5) { pop.style.right = '0'; } else { pop.style.left = pct(from); }
    track.appendChild(pop);
    a.appendChild(track);
    li.appendChild(a);
    list.appendChild(li);

    // On touch screens the first tap shows the card and the second opens the entry.
    a.addEventListener('click', function (e) {
      if (!touch) return;
      if (!a.classList.contains('is-open')) {
        e.preventDefault();
        closeAll(a);
        a.classList.add('is-open');
      } else {
        a.classList.remove('is-open');
      }
    });
  });

  // A thin line for today, so bars that stop short of the right edge make sense.
  var f = Math.min(1, Math.max(0, frac(nowIdx)));
  var today = el('li', 'tl-now' + (f > 0.9 ? ' at-end' : f < 0.1 ? ' at-start' : ''));
  today.setAttribute('aria-hidden', 'true');
  today.style.setProperty('--f', f.toFixed(4));
  today.appendChild(el('span', 'tl-now-k', 'Today'));
  list.appendChild(today);
  chart.appendChild(list);

  document.addEventListener('click', function (e) {
    if (!list.contains(e.target)) closeAll(null);
  });

  var legend = el('ul', 'tl-legend');
  [['tl-k-bar', 'Ongoing project'], ['tl-k-line', 'Work on a publication'], ['tl-k-ring', 'Published or presented']].forEach(function (it) {
    var item = el('li');
    var sw = el('span', 'tl-k ' + it[0]);
    sw.setAttribute('aria-hidden', 'true');
    item.appendChild(sw);
    item.appendChild(el('span', null, it[1]));
    legend.appendChild(item);
  });
  chart.appendChild(legend);
  host.hidden = false;

  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!calm && 'IntersectionObserver' in window) {
    chart.classList.add('anim');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { chart.classList.add('in'); io.disconnect(); }
      });
    }, { threshold: 0.25 });
    io.observe(chart);
  }
})();
