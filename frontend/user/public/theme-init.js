// Apply the saved theme before first paint so a returning visitor never
// sees the wrong surface flash. Mirrors ThemeContext's storage key.
try {
  var savedTheme = localStorage.getItem('royalty-theme');
  if (savedTheme === 'light' || savedTheme === 'dark') {
    document.documentElement.dataset.theme = savedTheme;
    document.documentElement.style.colorScheme = savedTheme;
  }
} catch {
  /* storage unavailable: keep the dark brand default */
}
