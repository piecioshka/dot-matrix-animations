// Runs before the first paint so the page never flashes in the wrong theme.
(function () {
  let saved = null;
  try {
    saved = localStorage.getItem('dot-matrix-animations:theme');
  } catch {
    // Storage can be blocked; fall back to the system theme.
  }
  const light = matchMedia('(prefers-color-scheme: light)').matches;
  document.documentElement.dataset.theme = saved || (light ? 'light' : 'dark');
})();
