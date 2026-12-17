// Shared motion tokens for the site. Keep the CSS timings in motion.css aligned.
export const motion = {
  press: 100, enter: 200, exit: 160, move: 300, shared: 350, stagger: 30,
  enterEase: 'cubic-bezier(.22, 1, .36, 1)',
  moveEase: 'cubic-bezier(.45, 0, .25, 1)',
  exitEase: 'cubic-bezier(.4, 0, 1, 1)',
} as const;

// The standalone project presentations retain their own motion behavior.
export const motionEnabled = () => document.documentElement.hasAttribute('data-motion-system')
  && !matchMedia('(prefers-reduced-motion: reduce)').matches;
