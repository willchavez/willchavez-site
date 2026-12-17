import { motion, motionEnabled } from './motion-settings';
import type { TransitionBeforePreparationEvent, TransitionBeforeSwapEvent } from 'astro:transitions/client';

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
  if (!sharedSlug || !motionEnabled()) return;
  sharedTarget=sharedElement(event.newDocument,sharedSlug,sharedKind);
  if (sharedTarget) sharedTarget.style.viewTransitionName='motion-project';
});
document.addEventListener('astro:page-load', () => {
  const id=sharedGeneration;
  setTimeout(() => {if(id===sharedGeneration) clearShared();},motion.shared + 300);
});
