import type { TransitionBeforeSwapEvent } from 'astro:transitions/client';
import { fontChoices } from '../data/font-choices';
declare global { interface Window { willThemePreference?: 'light' | 'dark' | null } }
const system = matchMedia('(prefers-color-scheme: dark)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const buttons = new WeakSet<HTMLButtonElement>();
const paletteControls = new WeakSet<HTMLElement>();
const angles = new WeakMap<HTMLButtonElement, number>();
const theme = () => window.willThemePreference || (system.matches ? 'dark' : 'light');
const palette = () => document.documentElement.dataset.palette || 'original';
const palettes = new Set(['original', 'cobalt', 'pine', 'violet']);
const font = () => document.documentElement.dataset.font || 'source-serif';
const fonts = new Set<string>(fontChoices.map(choice => choice.id));
type Mode = 'light' | 'dark';
const backgroundDefaults: Record<Mode, string> = { light: '#f4f4f4', dark: '#17191a' };
const backgrounds: Record<Mode, string | null> = { light: null, dark: null };
const validBackground = (value: string | null): value is string => /^#[0-9a-f]{6}$/i.test(value || '');
for (const mode of ['light', 'dark'] as const) {
  try {
    const stored = sessionStorage.getItem(`will-background-${mode}`);
    if (validBackground(stored)) backgrounds[mode] = stored.toLowerCase();
  } catch {}
}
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
  syncBackground(selected);
}
function syncBackground(selected: Mode) {
  const color = backgrounds[selected] || backgroundDefaults[selected];
  if (backgrounds[selected]) document.documentElement.style.setProperty('--paper', color);
  else document.documentElement.style.removeProperty('--paper');
  document.querySelectorAll<HTMLInputElement>('[data-background-color]').forEach(input => { input.value = color; });
  document.querySelectorAll<HTMLOutputElement>('[data-background-hex]').forEach(output => { output.value = color.toUpperCase(); });
  document.querySelectorAll<HTMLButtonElement>('[data-background-choice]').forEach(button => {
    button.hidden = button.dataset.backgroundFor !== selected;
    button.setAttribute('aria-pressed', String(!button.hidden && button.dataset.backgroundChoice === color));
  });
}
function setBackground(value: string) {
  if (!validBackground(value)) return;
  const selected = theme();
  backgrounds[selected] = value.toLowerCase();
  try { sessionStorage.setItem(`will-background-${selected}`, backgrounds[selected]); } catch {}
  syncBackground(selected);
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
function syncFont() {
  const selected = font();
  document.querySelectorAll<HTMLInputElement>('[data-font-choice]').forEach(input => {
    input.checked = input.value === selected;
  });
}
function setFont(selected: string) {
  if (!fonts.has(selected)) return;
  if (selected === 'source-serif') delete document.documentElement.dataset.font;
  else document.documentElement.dataset.font = selected;
  try { sessionStorage.setItem('will-font', selected); } catch {}
  syncFont();
}
function init() {
  sync();
  syncPalette();
  syncFont();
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
  document.querySelectorAll<HTMLInputElement>('[data-font-choice]').forEach(input => {
    if (paletteControls.has(input)) return;
    paletteControls.add(input);
    input.addEventListener('change', () => { if (input.checked) setFont(input.value); });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-palette-mode]').forEach(button => {
    if (paletteControls.has(button)) return;
    paletteControls.add(button);
    button.addEventListener('click', () => setTheme(button.dataset.paletteMode === 'dark' ? 'dark' : 'light'));
  });
  document.querySelectorAll<HTMLInputElement>('[data-background-color]').forEach(input => {
    if (paletteControls.has(input)) return;
    paletteControls.add(input);
    input.addEventListener('input', () => setBackground(input.value));
  });
  document.querySelectorAll<HTMLButtonElement>('[data-background-choice]').forEach(button => {
    if (paletteControls.has(button)) return;
    paletteControls.add(button);
    button.addEventListener('click', () => setBackground(button.dataset.backgroundChoice || ''));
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
  if (event.key === 'will-font' || event.key === null) {
    const selected = event.newValue && fonts.has(event.newValue) ? event.newValue : 'source-serif';
    if (selected === 'source-serif') delete document.documentElement.dataset.font;
    else document.documentElement.dataset.font = selected;
    syncFont();
  }
  if (event.key === null) {
    backgrounds.light = null;
    backgrounds.dark = null;
    syncBackground(theme());
  } else if (event.key === 'will-background-light' || event.key === 'will-background-dark') {
    const mode = event.key.endsWith('light') ? 'light' : 'dark';
    backgrounds[mode] = validBackground(event.newValue) ? event.newValue.toLowerCase() : null;
    syncBackground(theme());
  }
});
document.addEventListener('astro:before-swap', (event: TransitionBeforeSwapEvent) => {
  event.newDocument.documentElement.dataset.theme = theme();
  const background = backgrounds[theme()];
  if (background) event.newDocument.documentElement.style.setProperty('--paper', background);
  else event.newDocument.documentElement.style.removeProperty('--paper');
  if (palette() === 'original') event.newDocument.documentElement.removeAttribute('data-palette');
  else event.newDocument.documentElement.dataset.palette = palette();
  if (font() === 'source-serif') event.newDocument.documentElement.removeAttribute('data-font');
  else event.newDocument.documentElement.dataset.font = font();
});
document.addEventListener('astro:page-load', init);
init();
