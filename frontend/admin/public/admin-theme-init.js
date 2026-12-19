// Apply the stored theme before first paint so the interface never flashes
// the wrong surface. Mirrors resolveTheme()/applyTheme() in src/theme.tsx.
(function () {
  try {
    var stored = window.localStorage.getItem('royalty.admin.theme');
    var preference = stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'system';
    var resolved = preference === 'system'
      ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : preference;
    document.documentElement.dataset.theme = resolved;
    document.documentElement.style.colorScheme = resolved;
  } catch {
    document.documentElement.dataset.theme = 'light';
  }
})();
