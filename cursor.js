/* Custom pointer with a trailing centre dot.
   The ring sits exactly on the pointer. The dot eases after it and is held a fixed
   distance inside the ring, so it never touches the edge.
   Runs only with a mouse or trackpad and only when motion is welcome. Otherwise the
   static ring pointer from style.css stays in place. */
(function () {
  if (!window.matchMedia || !window.requestAnimationFrame) return;
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var MAX = 3.2;        // furthest the dot may sit from the centre, in px
  var MAX_LINK = 4.2;   // same, for the larger ring shown over links
  var EASE = 0.07;      // how quickly the dot catches up, per frame (lower is lazier)
  var LINKS = 'a, button, summary, label, [role="button"]';

  var root = document.documentElement;
  var cur = document.createElement('div');
  cur.className = 'cur';
  cur.setAttribute('aria-hidden', 'true');
  var dot = document.createElement('div');
  dot.className = 'cur-dot';
  cur.appendChild(dot);

  var x = 0, y = 0;     // pointer
  var dx = 0, dy = 0;   // dot
  var shown = false, onLink = false, running = false;

  function frame() {
    dx += (x - dx) * EASE;
    dy += (y - dy) * EASE;
    var ox = dx - x, oy = dy - y;
    var len = Math.sqrt(ox * ox + oy * oy);
    var max = onLink ? MAX_LINK : MAX;
    if (len > max) {
      ox *= max / len; oy *= max / len;
      dx = x + ox; dy = y + oy;
      len = max;
    }
    cur.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
    dot.style.transform = 'translate(' + ox.toFixed(2) + 'px,' + oy.toFixed(2) + 'px)';
    if (len > 0.05) { requestAnimationFrame(frame); }
    else { dx = x; dy = y; dot.style.transform = 'translate(0,0)'; running = false; }
  }
  function kick() { if (!running) { running = true; requestAnimationFrame(frame); } }

  function show() {
    if (shown) return;
    if (!cur.parentNode) document.body.appendChild(cur);
    shown = true;
    root.classList.add('has-cursor');
    cur.classList.add('on');
  }
  function hide() {
    if (!shown) return;
    shown = false;
    root.classList.remove('has-cursor');
    cur.classList.remove('on');
  }

  document.addEventListener('pointermove', function (e) {
    if (e.pointerType && e.pointerType !== 'mouse') { hide(); return; }
    x = e.clientX; y = e.clientY;
    if (!shown) { dx = x; dy = y; show(); }
    var t = e.target;
    var link = !!(t && t.closest && t.closest(LINKS));
    if (link !== onLink) { onLink = link; cur.classList.toggle('is-link', link); }
    kick();
  }, { passive: true });

  document.addEventListener('pointerdown', function (e) {
    if (e.pointerType && e.pointerType !== 'mouse') hide();
    else cur.classList.add('is-down');
  }, { passive: true });
  document.addEventListener('pointerup', function () { cur.classList.remove('is-down'); }, { passive: true });
  root.addEventListener('mouseleave', hide);
  window.addEventListener('blur', hide);
})();
