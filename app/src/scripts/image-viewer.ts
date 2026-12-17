import '../styles/image-viewer.css';
import { motion, motionEnabled, motionDuration } from './motion-settings';

let viewer: HTMLDialogElement | null = null;
let opener: HTMLElement | null = null;
let priorOverflow = '';
let generation = 0;
let viewerAnimations: Animation[] = [];
let closing = false;
const cancelViewerMotion = () => { viewerAnimations.forEach(a => a.cancel()); viewerAnimations = []; };
const visibleRect = (r: DOMRect) => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
const fromRect = (from: DOMRect, to: DOMRect) => 'translate('+(from.left-to.left)+'px,'+(from.top-to.top)+'px) scale('+from.width/to.width+','+from.height/to.height+')';
let animationManifest: Promise<Record<string, string>> | undefined;

function togglePlayback() {
  const video = viewer?.querySelector('video');
  if (!video || video.hidden) return;
  if (video.paused) void video.play().catch(() => {});
  else video.pause();
}

function updatePlayback() {
  const video = viewer?.querySelector('video');
  const button = viewer?.querySelector<HTMLButtonElement>('.image-viewer-playback');
  if (video && button) {
    button.textContent = video.paused ? 'Resume animation' : 'Pause animation';
    button.setAttribute('aria-label', button.textContent);
  }
}

async function loadAnimation(url: string, request: number) {
  // Revalidate on the first opening so a newly deployed animation map is used.
  animationManifest ??= fetch('/animation-media.json', { cache: 'no-cache' })
    .then(response => response.ok ? response.json() : {}).catch(() => ({}));
  const manifest = await animationManifest;
  if (!viewer?.open || request !== generation) return;
  const src = manifest[decodeURIComponent(new URL(url, location.href).pathname)];
  if (!src) return;
  const video = viewer.querySelector('video')!;
  const image = viewer.querySelector('img')!;
  video.setAttribute('aria-label', image.alt ? `Enlarged animation: ${image.alt}` : 'Enlarged animation');
  const button = viewer.querySelector<HTMLButtonElement>('.image-viewer-playback')!;
  video.onloadeddata = () => {
    if (!viewer?.open || request !== generation) return;
    image.hidden = true;
    video.hidden = false;
    button.hidden = false;
    updatePlayback();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) void video.play().catch(() => {});
  };
  video.onerror = () => {
    image.hidden = false;
    video.hidden = true;
    button.hidden = true;
  };
  video.src = src;
  video.load();
}

function closeViewer() {
  if (!viewer?.open) return;
  closing = false;
  cancelViewerMotion();
  generation++;
  const video = viewer.querySelector('video')!;
  video.onloadeddata = null;
  video.onerror = null;
  video.pause();
  video.removeAttribute('src');
  video.load();
  video.hidden = true;
  viewer.querySelector<HTMLButtonElement>('.image-viewer-playback')!.hidden = true;
  viewer.close();
  document.documentElement.style.overflow = priorOverflow;
  viewer.querySelector('img')?.removeAttribute('src');
  opener?.focus({ preventScroll: true });
}

function requestCloseViewer() {
  if (!viewer?.open || closing) return;
  if (!motionEnabled() || !opener?.isConnected) { closeViewer(); return; }
  const media = viewer.querySelector<HTMLElement>('video:not([hidden]), img:not([hidden])');
  const from = media?.getBoundingClientRect();
  const to = opener.getBoundingClientRect();
  if (!media || !from || !visibleRect(from) || !visibleRect(to)) { closeViewer(); return; }
  closing = true;
  cancelViewerMotion();
  const request = generation;
  const duration = motionDuration(Math.round(motion.shared * .8));
  const geometry = media.animate([{transform:'none', transformOrigin:'top left'}, {transform:fromRect(to,from),transformOrigin:'top left',opacity:0}], {duration,easing:motion.moveEase,fill:'both'});
  viewerAnimations.push(geometry, viewer.animate([{backgroundColor:'#17191af5'},{backgroundColor:'transparent'}],{duration,easing:motion.exitEase,fill:'both'}));
  void geometry.finished.catch(()=>{}).then(()=>{ if (closing && generation === request) closeViewer(); });
}
function openImage(source: HTMLImageElement) {
  const sourceRect = source.getBoundingClientRect();
  if (!viewer?.isConnected) {
    viewer = document.createElement('dialog');
    viewer.className = 'image-viewer';
    viewer.setAttribute('aria-label', 'Enlarged image');
    viewer.innerHTML = '<button class="image-viewer-close" type="button" aria-label="Close enlarged image">Close ×</button><figure><img alt=""><video muted loop playsinline preload="metadata" hidden aria-label="Enlarged animation"></video><figcaption id="image-viewer-caption"></figcaption><button class="image-viewer-playback" type="button" hidden>Pause animation</button></figure>';
    document.body.append(viewer);
    viewer.addEventListener('click', requestCloseViewer);
    viewer.querySelector('.image-viewer-playback')!.addEventListener('click', event => {
      event.stopPropagation();
      togglePlayback();
    });
    const video = viewer.querySelector('video')!;
    video.muted = true;
    video.addEventListener('play', updatePlayback);
    video.addEventListener('pause', updatePlayback);
    viewer.addEventListener('cancel', event => {
      event.preventDefault();
      requestCloseViewer();
    });
  }
  const image = viewer.querySelector('img')!;
  const caption = source.closest('figure')?.querySelector('figcaption')?.textContent?.trim() || source.alt;
  // Use the largest supplied responsive asset; retain animated originals otherwise.
  const candidates = source.srcset.split(',').map(item => item.trim().split(/\s+/));
  const largest = candidates.filter(([, size]) => /^\d+w$/.test(size || '')).sort((a, b) => parseInt(b[1]) - parseInt(a[1]))[0];
  image.src = largest?.[0] || source.currentSrc || source.src;
  image.hidden = false;
  image.alt = source.alt;
  const captionElement = viewer.querySelector('figcaption')!;
  captionElement.textContent = caption;
  captionElement.hidden = !caption;
  if (caption) viewer.setAttribute('aria-describedby', 'image-viewer-caption');
  else viewer.removeAttribute('aria-describedby');
  opener = source;
  priorOverflow = document.documentElement.style.overflow;
  document.documentElement.style.overflow = 'hidden';
  viewer.showModal();
  const request = ++generation;
  if (motionEnabled() && visibleRect(sourceRect)) {
    const dialog = viewer;
    const duration = motionDuration(motion.shared);
    // Fade the overlay while expanding the decoded image from the thumbnail.
    const backdrop = dialog.animate([{backgroundColor:'transparent'},{backgroundColor:'#17191af5'}],{duration,easing:motion.enterEase});
    viewerAnimations.push(backdrop);
    const run = () => {
      if (!dialog.open || closing || request !== generation || !motionEnabled()) return;
      const destination = image.getBoundingClientRect();
      if (!visibleRect(destination)) return;
      const a = image.animate([{transform:fromRect(sourceRect,destination),transformOrigin:'top left',opacity:.8},{transform:'none',transformOrigin:'top left',opacity:1}],{duration,easing:motion.moveEase});
      viewerAnimations.push(a);
    };
    if (image.complete && image.naturalWidth) run();
    else void image.decode().then(run).catch(()=>{});
  }
  void loadAnimation(image.src, request);
}

function enhanceImages() {
  document.querySelectorAll<HTMLImageElement>('.project-figure img, .note-reading img, .prose img, main > .photo-full, .slide-media img').forEach(image => {
    if (image.dataset.zoomReady || image.closest('a, button') || image.matches('.fluent-emoji, .emoji, [data-no-zoom]') || image.src.includes('/emoji/')) return;
    image.dataset.zoomReady = 'true';
    image.tabIndex = 0;
    image.setAttribute('role', 'button');
    image.setAttribute('aria-haspopup', 'dialog');
    image.setAttribute('aria-label', image.alt ? `Enlarge image: ${image.alt}` : 'Enlarge image');
    image.addEventListener('click', () => openImage(image));
    image.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        event.stopPropagation();
        openImage(image);
      }
    });
  });
}
// Keep slide shortcuts from advancing the deck behind the modal.
document.addEventListener('keydown', event => {
  if (!viewer?.open) return;
  if (event.key === ' ' && !viewer.querySelector('video')!.hidden && event.target !== viewer.querySelector('.image-viewer-close')) {
    event.preventDefault();
    togglePlayback();
  }
  if (event.key === 'Escape') {
    event.preventDefault();
    requestCloseViewer();
  }
  event.stopImmediatePropagation();
}, true);
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => { if (closing) closeViewer(); else cancelViewerMotion(); });
document.addEventListener('astro:before-swap', closeViewer);
document.addEventListener('astro:page-load', enhanceImages);
enhanceImages();
