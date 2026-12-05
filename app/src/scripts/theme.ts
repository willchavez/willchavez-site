import type { TransitionBeforeSwapEvent } from 'astro:transitions/client';
declare global { interface Window { willThemePreference?: 'light' | 'dark' | null } }
const system = matchMedia('(prefers-color-scheme: dark)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const buttons = new WeakSet<HTMLButtonElement>();
const paletteControls = new WeakSet<HTMLElement>();
const angles = new WeakMap<HTMLButtonElement, number>();
const theme = () => window.willThemePreference || (system.matches ? 'dark' : 'light');
const palette = () => document.documentElement.dataset.palette || 'original';
const palettes = new Set(['original', 'cobalt', 'pine', 'violet']);
function sync(animate = false) {
  const selected = theme();
  document.documentElement.dataset.theme = selected;
  document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]').forEach(button => {
    const nextLabel = `Switch to ${selected === 'dark' ? 'light' : 'dark'} mode`;
    button.setAttribute('aria-label', nextLabel);
    button.title = nextLabel;
    button.setAttribute('aria-pressed', String(selected === 'dark'));
    if (animate && angles.has(button)) {
      const angle = angles.get(button)!;
      // Keep rotating forward through each half turn, including rapid clicks.
      const next = angle + (Math.round(angle / 180) % 2 === (selected === 'dark' ? 1 : 0) ? 0 : 180);
      angles.set(button, next);
      button.style.setProperty('--orbit-angle', `${next}deg`);
    }
  });
  document.querySelectorAll<HTMLButtonElement>('[data-palette-mode]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.paletteMode === selected));
  });
}
function setTheme(selected: 'light' | 'dark') {
  window.willThemePreference = selected;
  try { sessionStorage.setItem('will-theme', selected); } catch {}
  sync(true);
}
function syncPalette() {
  const selected = palette();
  document.querySelectorAll<HTMLElement>('[data-palette-picker]').forEach(picker => {
    picker.hidden = false;
    picker.querySelectorAll<HTMLInputElement>('[data-palette-choice]').forEach(input => {
      input.checked = input.value === selected;
    });
    const name = picker.querySelector<HTMLElement>('[data-palette-name]');
    const choice = picker.querySelector<HTMLInputElement>(`[data-palette-choice][value="${selected}"]`);
    if (name && choice) name.textContent = choice.parentElement?.lastElementChild?.textContent || 'Current';
  });
}
function setPalette(selected: string) {
  if (!palettes.has(selected)) return;
  if (selected === 'original') delete document.documentElement.dataset.palette;
  else document.documentElement.dataset.palette = selected;
  try { sessionStorage.setItem('will-palette', selected); } catch {}
  syncPalette();
}
function init() {
  sync();
  syncPalette();
  document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]').forEach(button => {
    if (buttons.has(button)) return;
    buttons.add(button);
    button.hidden = false;
    document.querySelectorAll<HTMLElement>('[data-theme-fallback]').forEach(fallback => fallback.hidden = true);
    const angle = theme() === 'dark' ? 180 : 0;
    angles.set(button, angle);
    button.style.setProperty('--orbit-angle', `${reducedMotion.matches ? angle : angle - 110}deg`);
    button.addEventListener('click', () => {
      setTheme(theme() === 'dark' ? 'light' : 'dark');
    });
    const image = button.querySelector('img');
    void (image?.decode().catch(() => {}) || Promise.resolve()).then(() => {
      // Two frames establish the below-horizon start before the first rise.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        button.dataset.orbitReady = '';
        button.style.setProperty('--orbit-angle', `${angles.get(button)}deg`);
      }));
    });
  });
  document.querySelectorAll<HTMLInputElement>('[data-palette-choice]').forEach(input => {
    if (paletteControls.has(input)) return;
    paletteControls.add(input);
    input.addEventListener('change', () => { if (input.checked) setPalette(input.value); });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-palette-mode]').forEach(button => {
    if (paletteControls.has(button)) return;
    paletteControls.add(button);
    button.addEventListener('click', () => setTheme(button.dataset.paletteMode === 'dark' ? 'dark' : 'light'));
  });
}
system.addEventListener('change', () => { if (!window.willThemePreference) sync(true); });
addEventListener('storage', event => {
  try { if (event.storageArea !== sessionStorage) return; } catch { return; }
  if (event.key === 'will-theme' || event.key === null) {
    window.willThemePreference = event.newValue === 'light' || event.newValue === 'dark' ? event.newValue : null;
    sync(true);
  }
  if (event.key === 'will-palette' || event.key === null) {
    const selected = event.newValue && palettes.has(event.newValue) ? event.newValue : 'original';
    if (selected === 'original') delete document.documentElement.dataset.palette;
    else document.documentElement.dataset.palette = selected;
    syncPalette();
  }
});
document.addEventListener('astro:before-swap', (event: TransitionBeforeSwapEvent) => {
  event.newDocument.documentElement.dataset.theme = theme();
  if (palette() === 'original') event.newDocument.documentElement.removeAttribute('data-palette');
  else event.newDocument.documentElement.dataset.palette = palette();
});
document.addEventListener('astro:page-load', init);
init();
