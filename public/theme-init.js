// Synchronous zero-FOUC theme initializer compatible with strict CSP script-src 'self'.
// Leaves data-theme unset until the user chooses a theme so CSS color-scheme: light dark
// and light-dark() track live OS appearance automatically.
try {
  const saved = window.localStorage.getItem('wristsafe:v1:theme');
  if (saved === 'light' || saved === 'dark') {
    document.documentElement.setAttribute('data-theme', saved);
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) {
      meta.setAttribute('content', saved);
    }
  }
} catch {
  // Storage unavailable; CSS color-scheme: light dark handles appearance.
}
