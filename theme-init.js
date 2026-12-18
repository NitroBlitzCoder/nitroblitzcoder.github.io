// Resolve the palette before the first paint, even when storage is blocked.
(() => {
  let saved;
  try { saved = localStorage.getItem('sv-theme'); } catch {}
  const system = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  document.documentElement.dataset.theme = ['light', 'dark'].includes(saved) ? saved : system;
})();
