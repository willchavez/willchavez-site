// Preview-only motion tokens. Current mode retains the production timings.
export const motion = {
  press: 100, enter: 200, exit: 160, move: 300, shared: 350, stagger: 30,
  enterEase: 'cubic-bezier(.22, 1, .36, 1)',
  moveEase: 'cubic-bezier(.45, 0, .25, 1)',
  exitEase: 'cubic-bezier(.4, 0, 1, 1)',
} as const;
export const proposedMotion = () => document.documentElement.dataset.motionMode === 'proposed';
export const motionEnabled = () => proposedMotion() && !matchMedia('(prefers-reduced-motion: reduce)').matches;
export const motionDuration = (value: number) => value * (document.documentElement.dataset.motionSpeed === 'slow' ? 3 : 1);
