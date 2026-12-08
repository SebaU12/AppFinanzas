/**
 * Reads chart colors from CSS custom properties at render time.
 * When dark mode is active the CSS variables change and the next
 * render automatically picks up the new values — no extra state needed.
 */
export function getChartColors() {
  const s = getComputedStyle(document.documentElement);
  const get = (v) => s.getPropertyValue(v).trim();
  return {
    primary:  get('--color-primary'),
    expense:  get('--color-expense'),
    accent:   get('--color-accent'),
    grid:     get('--color-border'),
    axisFill: get('--color-text-muted'),
    surface:  get('--color-surface'),
    border:   get('--color-border'),
  };
}
