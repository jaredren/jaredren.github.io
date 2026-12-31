/* Research timeline: draws a small Gantt-style chart from the entries already on the page.
   Ongoing projects are read from their visible "Mon YYYY to present" line.
   A finished study is read from data-start / data-end on its publication entry.
   Publication dots come from data-date on the cited publication. */
(function () {
  var host = document.getElementById('timeline');
  if (!host) return;
  var chart = host.querySelector('.tl');
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function idxOf(y, m) { return y * 12 + (m - 1); }
  function fromAttr(s) { var p = (s || '').split('-'); return p.length === 2 ? idxOf(+p[0], +p[1]) : null; }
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
  var RE = /([A-Z][a-z]{2}) (\d{4}) to (present|([A-Z][a-z]{2}) (\d{4}))/;

  Array.prototype.forEach.call(document.querySelectorAll('ul.pubs li[id]'), function (li) {
    var keyEl = li.querySelector('.key');
    var titleEl = li.querySelector('.pub-title');
    if (!keyEl || !titleEl) return;
    var start = null, end = null, ongoing = false, role = '';
    var roleLine = li.querySelector('.authors');
    var m = li.id.charAt(0) === 'o' && roleLine ? RE.exec(roleLine.textContent) : null;
    if (m) {
      start = idxOf(+m[2], MON.indexOf(m[1]) + 1);
      if (m[3] === 'present') { ongoing = true; end = nowIdx; }
      else { end = idxOf(+m[5], MON.indexOf(m[4]) + 1) + 1; }
      var me = roleLine.querySelector('.me');
      role = me ? me.textContent : '';
    } else if (li.dataset.start) {
      start = fromAttr(li.dataset.start);
      end = li.dataset.end ? fromAttr(li.dataset.end) + 1 : nowIdx;
      ongoing = !li.dataset.end;
      role = li.dataset.role || '';
    }
    if (start == null || end == null) return;

    var marks = {};
    function addMark(target) {
      if (!target || !target.dataset.date) return;
      if (target !== li && target.dataset.start) return; // it has its own row
      var at = fromAttr(target.dataset.date);
      var k = target.querySelector('.key');
      if (at == null || !k) return;
      (marks[at] = marks[at] || []).push(k.textContent.replace(/[\[\]]/g, ''));
    }
    var cites = [];
    addMark(li);
    Array.prototype.forEach.call(li.querySelectorAll('a[href^="#"]'), function (a) {
      var tid = a.getAttribute('href').slice(1);
      cites.push(tid);
      addMark(document.getElementById(tid));
    });

    rows.push({
      id: li.id,
      key: keyEl.textContent,
      title: li.dataset.project || titleEl.textContent,
      role: role, start: start, end: end, ongoing: ongoing, marks: marks,
      pub: li.id.charAt(0) !== 'o', cites: cites
    });
  });
  if (!rows.length) return;
  // Each ongoing project, then the publications it cites as thinner lines under it.
  // Publications that belong to no ongoing project go in their own group at the end.
  rows.sort(function (a, b) { return a.start - b.start; });
  var byId = {}, used = {}, ordered = [];
  rows.forEach(function (r) { byId[r.id] = r; });
  rows.filter(function (r) { return !r.pub; }).forEach(function (o) {
    ordered.push(o);
    o.cites.forEach(function (id) {
      var c = byId[id];
      if (c && c.pub && !used[id]) { used[id] = true; c.child = true; ordered.push(c); }
    });
  });
  var rest = rows.filter(function (r) { return r.pub && !used[r.id]; });
  if (rest.length) rest[0].firstOther = true;
  rows = ordered.concat(rest);

  // The axis runs in whole quarters: quarter labels on top, one faint line per month.
  var min = Math.floor(Math.min.apply(null, rows.map(function (r) { return r.start; })) / 3) * 3;
  var max = Math.max(Math.ceil(nowIdx / 3) * 3, min + 12);
  var n = max - min;
  function pct(i) { return ((i - min) / n * 100).toFixed(3) + '%'; }

  chart.style.setProperty('--n', n);
  chart.style.setProperty('--q', n / 3);
  var step = n > 48 ? 4 : n > 24 ? 2 : 1;

  var axis = el('div', 'tl-axis');
  axis.setAttribute('aria-hidden', 'true');
  for (var i = min, c = 0; i < max; i += 3, c++) {
    var cell = el('span', 'tl-m');
    var q = (((i % 12) + 12) % 12) / 3 + 1;
    if (c % step === 0) cell.appendChild(el('span', 'tl-q', 'Q' + q));
    if (q === 1 || i === min) cell.appendChild(el('span', 'tl-y', String(Math.floor(i / 12))));
    axis.appendChild(cell);
  }
  chart.appendChild(axis);

  var list = el('ol', 'tl-rows');
  list.appendChild(el('li', 'tl-cap tl-cap-first', 'Projects'));
  rows.forEach(function (r, k) {
    var span = label(r.start) + ' to ' + (r.ongoing ? 'present' : label(r.end - 1));
    var months = Math.max(1, Math.round(r.end - r.start));
    var dur = months + (months === 1 ? ' month' : ' months');

    if (r.firstOther) list.appendChild(el('li', 'tl-cap', 'Other publications'));
    var li = el('li', 'tl-row' + (r.ongoing ? ' is-ongoing' : ' is-done') + (r.pub ? ' is-pub' : '') + (r.child ? ' is-child' : ''));
    li.style.setProperty('--i', k);
    var a = el('a', 'tl-link');
    a.href = '#' + r.id;

    var lab = el('span', 'tl-label');
    lab.appendChild(el('span', 'tl-key', r.key));
    lab.appendChild(el('span', 'sr-only', ' ' + r.title + ', ' + span + ', ' + dur + (r.ongoing ? ', ongoing' : ', completed')));
    a.appendChild(lab);

    var track = el('span', 'tl-track');
    track.setAttribute('aria-hidden', 'true');
    var bar = el('span', 'tl-bar');
    bar.style.left = pct(r.start);
    // A publication's line stops at its dot instead of running to the end of that month.
    var barEnd = r.end;
    if (r.pub) Object.keys(r.marks).forEach(function (at) {
      var dot = +at + 0.5;
      if (dot > r.start && dot < barEnd) barEnd = dot;
    });
    bar.style.width = ((barEnd - r.start) / n * 100).toFixed(3) + '%';
    track.appendChild(bar);
    Object.keys(r.marks).forEach(function (at) {
      var mk = el('span', 'tl-mark');
      mk.style.left = pct(+at + 0.5);
      if (!r.pub) mk.appendChild(el('span', 'tl-mark-k', r.marks[at].join(' \u00b7 ')));
      track.appendChild(mk);
    });
    var pop = el('span', 'tl-pop');
    pop.appendChild(el('span', 'tl-pop-t', r.title));
    pop.appendChild(el('span', 'tl-pop-m', (r.role ? r.role + ' \u00b7 ' : '') + span + ' \u00b7 ' + dur));
    if ((r.start - min) / n > 0.5) { pop.style.right = '0'; } else { pop.style.left = pct(r.start); }
    track.appendChild(pop);
    a.appendChild(track);
    li.appendChild(a);
    list.appendChild(li);

  });
  chart.appendChild(list);

  var legend = el('ul', 'tl-legend');
  [['tl-k-bar', 'Ongoing project'], ['tl-k-line', 'Publication'], ['tl-k-ring', 'Published or presented']].forEach(function (it) {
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
