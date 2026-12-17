import { motion, motionEnabled, motionDuration, proposedMotion } from './motion-settings';
import type { TransitionBeforePreparationEvent, TransitionBeforeSwapEvent } from 'astro:transitions/client';

const root = () => document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const pref = (key: string, fallback: string) => { try { return sessionStorage.getItem(key) || fallback; } catch { return fallback; } };
const save = (key: string, value: string) => { try { sessionStorage.setItem(key, value); } catch {} };
let mode = pref('motion-preview-mode', 'proposed') === 'current' ? 'current' : 'proposed';
let speed = pref('motion-preview-speed', 'normal') === 'slow' ? 'slow' : 'normal';
const apply = (element = root()) => { element.dataset.motionMode = mode; element.dataset.motionSpeed = speed; };
apply();

const lab = document.querySelector<HTMLElement>('[data-motion-lab]')!;
const panel = lab.querySelector<HTMLElement>('#motion-lab-panel')!;
const launch = lab.querySelector<HTMLButtonElement>('[data-motion-launch]')!;
const close = lab.querySelector<HTMLButtonElement>('[data-motion-close]')!;
const trigger = lab.querySelector<HTMLButtonElement>('.motion-demo-trigger')!;
const menu = lab.querySelector<HTMLElement>('.motion-demo-menu')!;
const demoCard = lab.querySelector<HTMLButtonElement>('.motion-demo-card')!;
const list = lab.querySelector<HTMLElement>('.motion-example-list')!;
const explanation = lab.querySelector<HTMLElement>('[data-motion-explanation]')!;
const speedControl = lab.querySelector<HTMLSelectElement>('#motion-speed')!;
const animations = new Set<Animation>();
let activeExample = 'menu';
let menuOpen = false;
let menuGeneration = 0;
const descriptions: Record<string, [string,string]> = {
  menu: ['Menu appears and disappears immediately.', 'Menu opens from its trigger at 95% scale with a 200ms entrance and a 160ms exit.'],
  list: ['Rows jump directly to their new positions.', 'Rows keep their identity and glide into place, staggered by 30ms.'],
  card: ['The compact card is replaced by its expanded state.', 'The same card expands or contracts over 350ms, preserving its identity.'],
  press: ['The label confirms the action.', 'Press compresses to 97% scale; a small, single pulse confirms success.'],
};
const refresh = () => {
  lab.querySelectorAll<HTMLInputElement>('[name="motion-mode"]').forEach(input => input.checked = input.value === mode);
  speedControl.value = speed;
  lab.querySelector<HTMLElement>('[data-motion-indicator]')!.textContent = mode === 'proposed' ? 'Proposed' : 'Current';
  lab.querySelector<HTMLElement>('[data-motion-reduced]')!.hidden = !reduced.matches;
  explanation.textContent = descriptions[activeExample][proposedMotion() ? 1 : 0];
};
const animate = (element: HTMLElement, frames: Keyframe[], ms: number, easing: string, delay = 0) => {
  const a = element.animate(frames, { duration: motionDuration(ms), delay: motionDuration(delay), easing, fill: 'both' });
  animations.add(a);
  void a.finished.catch(() => {}).then(() => { animations.delete(a); a.cancel(); });
  return a;
};
const settle = () => {
  ++menuGeneration;
  animations.forEach(a => a.cancel()); animations.clear();
  menu.hidden = !menuOpen;
};
const togglePanel = (open: boolean) => {
  panel.hidden = !open; launch.setAttribute('aria-expanded', String(open));
  if (open) {
    if (motionEnabled()) animate(panel, [{opacity:0, transform:'translateY(6px) scale(.98)',transformOrigin:'bottom right'}, {opacity:1,transform:'none',transformOrigin:'bottom right'}], motion.enter, motion.enterEase);
    close.focus({preventScroll:true});
  } else { settle(); launch.focus({preventScroll:true}); }
};
launch.addEventListener('click', () => togglePanel(panel.hidden));
close.addEventListener('click', () => togglePanel(false));
lab.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  event.preventDefault(); event.stopPropagation();
  if (activeExample === 'menu' && menuOpen) { setMenu(false); trigger.focus(); }
  else if (!panel.hidden) togglePanel(false);
});
lab.querySelectorAll<HTMLInputElement>('[name="motion-mode"]').forEach(input => input.addEventListener('change', () => {
  if (!input.checked) return;
  settle(); mode = input.value === 'current' ? 'current' : 'proposed';
  save('motion-preview-mode',mode); apply(); refresh();
}));
speedControl.addEventListener('change', () => { settle(); speed = speedControl.value === 'slow' ? 'slow' : 'normal'; save('motion-preview-speed',speed); apply(); refresh(); });
reduced.addEventListener('change', () => { settle(); refresh(); });
lab.querySelectorAll<HTMLButtonElement>('[data-motion-example]').forEach(button => button.addEventListener('click', () => {
  settle();
  activeExample = button.dataset.motionExample!;
  lab.querySelectorAll<HTMLButtonElement>('[data-motion-example]').forEach(b => b.setAttribute('aria-pressed',String(b===button)));
  lab.querySelectorAll<HTMLElement>('[data-motion-scene]').forEach(scene => scene.hidden = scene.dataset.motionScene !== activeExample);
  refresh();
}));

function setMenu(open: boolean) {
  const id = ++menuGeneration;
  const opacity = menu.hidden ? 0 : Number(getComputedStyle(menu).opacity);
  menu.getAnimations().forEach(a => a.cancel());
  menuOpen = open; trigger.setAttribute('aria-expanded', String(open));
  if (open) menu.hidden = false;
  if (!motionEnabled()) { menu.hidden = !open; return; }
  const a = animate(menu, open
    ? [{opacity:0,scale:'.95',translate:'0 -4px'}, {opacity:1,scale:'1',translate:'0 0'}]
    : [{opacity,scale:'1',translate:'0 0'}, {opacity:0,scale:'.95',translate:'0 -4px'}],
    open ? motion.enter : motion.exit, open ? motion.enterEase : motion.exitEase);
  if (!open) void a.finished.catch(()=>{}).then(() => { if (id === menuGeneration && !menuOpen) menu.hidden = true; });
}
trigger.addEventListener('click', () => setMenu(!menuOpen));
menu.querySelectorAll('button').forEach(button => button.addEventListener('click', () => { setMenu(false); trigger.focus({preventScroll:true}); }));
lab.querySelector('[data-motion-list]')!.addEventListener('click', () => {
  const rows = Array.from(list.children) as HTMLElement[];
  const before = new Map(rows.map(row => [row, row.getBoundingClientRect()]));
  rows.forEach(row => row.getAnimations().forEach(a => a.cancel()));
  [...rows].reverse().forEach(row => list.append(row));
  if (!motionEnabled()) return;
  Array.from(list.children).forEach((element,index) => {
    const row = element as HTMLElement;
    const last = row.getBoundingClientRect();
    const distance = before.get(row)!.top - last.top;
    animate(row, [{transform:'translateY('+distance+'px)'},{transform:'none'}],motion.move,motion.moveEase,index*motion.stagger);
  });
});
demoCard.addEventListener('click', () => {
  demoCard.getAnimations().forEach(a => a.cancel());
  const before = demoCard.getBoundingClientRect();
  const open = demoCard.getAttribute('aria-expanded') !== 'true';
  demoCard.setAttribute('aria-expanded',String(open));
  demoCard.querySelector('.motion-demo-card-copy span')!.textContent = open ? 'Close project' : 'Open project';
  if (!motionEnabled()) return;
  const after = demoCard.getBoundingClientRect();
  animate(demoCard,[{transformOrigin:'top left', transform:'translate('+(before.left-after.left)+'px,'+(before.top-after.top)+'px) scale('+before.width/after.width+','+before.height/after.height+')'}, {transformOrigin:'top left',transform:'none'}],open ? motion.shared : Math.round(motion.shared*.8),motion.moveEase);
});
const saveButton = lab.querySelector<HTMLButtonElement>('[data-motion-save]')!;
saveButton.addEventListener('click', () => {
  saveButton.getAnimations().forEach(a=>a.cancel());
  const saved = saveButton.textContent !== 'Saved ✓';
  saveButton.textContent = saved ? 'Saved ✓' : 'Save preference';
  lab.querySelector('[role="status"]')!.textContent = saved ? 'Preference saved' : 'Nothing saved yet';
  if (saved && motionEnabled()) animate(saveButton,[{scale:'.97'},{scale:'1.04',offset:.45},{scale:'1'}],motion.enter,motion.enterEase);
});
refresh();

// Capture one uniquely named project element only when navigating between a
// project list/home and its detail page. This avoids conflicting names in a grid.
const routeSlug = (url: URL) => url.pathname.match(/\/portfolio\/([^/]+)\/?$/)?.[1];
let sharedSlug: string | undefined;
let sharedKind: 'art' | 'title' = 'title';
let sharedSource: HTMLElement | undefined;
let sharedGeneration = 0;
let sharedTarget: HTMLElement | undefined;
const clearShared = () => { if(sharedSource) sharedSource.style.removeProperty('view-transition-name'); if(sharedTarget) sharedTarget.style.removeProperty('view-transition-name'); sharedSource = sharedTarget = undefined; sharedSlug=undefined; };
const sharedElement = (doc: Document, slug: string, kind: string) => Array.from(doc.querySelectorAll<HTMLElement>('[data-motion-project]')).find(e => e.dataset.motionProject === slug && e.dataset.motionKind === kind);
document.addEventListener('astro:before-preparation', (event: TransitionBeforePreparationEvent) => {
  clearShared(); ++sharedGeneration;
  if (!motionEnabled() || innerWidth <= 820 || !('startViewTransition' in document)) return;
  const a = routeSlug(event.from), b = routeSlug(event.to);
  if (Boolean(a) === Boolean(b)) return;
  const slug = a || b;
  if (!slug) return;
  const other = a ? event.to : event.from;
  if (!(/\/portfolio\/?$/.test(other.pathname) || other.pathname === '/' || /\/willchavez-site-preview\/?$/.test(other.pathname))) return;
  const art = sharedElement(document,slug,'art');
  const title = sharedElement(document,slug,'title');
  const visible = (element?: HTMLElement) => { const r = element?.getBoundingClientRect(); return !!r && r.width>0 && r.height>0 && r.bottom>0 && r.top<innerHeight; };
  sharedKind = visible(art) ? 'art' : 'title';
  const element = sharedKind === 'art' ? art : title;
  if (!visible(element)) return;
  sharedSlug=slug; sharedSource=element;
  element!.style.viewTransitionName='motion-project';
});
document.addEventListener('astro:before-swap',(event: TransitionBeforeSwapEvent) => {
  apply(event.newDocument.documentElement);
  if (!sharedSlug || !motionEnabled()) return;
  sharedTarget=sharedElement(event.newDocument,sharedSlug,sharedKind);
  if (sharedTarget) sharedTarget.style.viewTransitionName='motion-project';
});
document.addEventListener('astro:page-load', () => {
  apply(); refresh();
  const id=sharedGeneration;
  setTimeout(() => {if(id===sharedGeneration) clearShared();},motionDuration(motion.shared)+300);
});
