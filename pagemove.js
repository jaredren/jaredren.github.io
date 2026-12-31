/* Page-to-page motion.
   Works out which way the visitor is moving along the top bar (Home, Research,
   Other projects) and records it on <html> as data-move="right" or "left".
   style.css uses that to slide the page content the matching way.
   Loaded in <head> so the direction is known before the page first paints. */
(function () {
  var ORDER = ['index', 'research', 'projects']; // left to right, as in the top bar
  var KEY = 'jr-page';
  var root = document.documentElement;

  function here() {
    var file = location.pathname.split('/').pop().replace(/\.html$/, '') || 'index';
    return ORDER.indexOf(file);
  }

  function update() {
    var now = here(), prev = null;
    try {
      prev = sessionStorage.getItem(KEY);
      sessionStorage.setItem(KEY, String(now));
    } catch (e) { /* storage unavailable: no motion, nothing else changes */ }
    prev = prev === null ? -1 : +prev;
    if (now > -1 && prev > -1 && prev !== now) root.setAttribute('data-move', now > prev ? 'right' : 'left');
    else root.removeAttribute('data-move');
  }

  // Browsers without page transitions get a simpler slide-in of the new page only.
  if (!window.CSSViewTransitionRule) root.classList.add('no-vt');

  update();
  // Coming back with the Back or Forward button can restore the page without reloading it.
  window.addEventListener('pageshow', function (e) { if (e.persisted) update(); });
})();
