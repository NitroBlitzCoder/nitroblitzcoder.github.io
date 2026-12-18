(() => {
  const root = document.documentElement;
  const controls = document.querySelectorAll('[data-theme-switch]');
  const buttons = document.querySelectorAll('[data-theme-toggle]');
  const media = matchMedia('(prefers-color-scheme: light)');
  const systemTheme = () => media.matches ? 'light' : 'dark';
  const valid = value => value === 'light' || value === 'dark';
  let choice;
  try { choice = localStorage.getItem('sv-theme'); } catch {}

  function paint() {
    const theme = valid(choice) ? choice : systemTheme();
    const next = theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = theme;
    controls.forEach(control => { control.checked = theme === 'dark'; });
    buttons.forEach(button => {
      button.setAttribute('aria-label', 'Switch to ' + next + ' theme');
      button.querySelector('span').textContent = next === 'light' ? 'Light theme' : 'Dark theme';
    });
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = getComputedStyle(root).getPropertyValue('--surface').trim();
    dispatchEvent(new CustomEvent('themechange', {detail:theme}));
  }

  function choose(theme) {
    choice = theme;
    try { localStorage.setItem('sv-theme', choice); } catch {}
    paint();
  }
  paint();
  controls.forEach(control => control.addEventListener('change', () => choose(control.checked ? 'dark' : 'light')));
  buttons.forEach(button => button.addEventListener('click', () => choose(root.dataset.theme === 'dark' ? 'light' : 'dark')));
  media.addEventListener('change', () => { if (!valid(choice)) paint(); });
  addEventListener('storage', event => {
    if (event.key === 'sv-theme' || event.key === null) {
      choice = event.newValue;
      paint();
    }
  });
})();
