// Day or evening, for the whole site: whatever the system is set to. The switch changes it for this
// visit only (the browser tab), and as soon as the system changes, the system counts again. The
// choice lies on <html data-light>, which app/tokens.css reads.
import { track } from './analytics.ts';

export type LightChoice = 'day' | 'evening';
const KEY = 'studio-light';
const CHANGED = 'studio-light';
export const DARK = '(prefers-color-scheme: dark)';

const valid = (value: string | null | undefined): LightChoice | null => (value === 'day' || value === 'evening' ? value : null);
export function lightChoice(): LightChoice | null {
  try { return valid(sessionStorage.getItem(KEY)) ?? valid(document.documentElement.dataset.light); } catch { return valid(document.documentElement.dataset.light); }
}
export function chooseLight(light: LightChoice) {
  if (lightChoice() === light && document.documentElement.dataset.light === light) return;
  track('light_changed', { light });
  document.documentElement.dataset.light = light;
  try { sessionStorage.setItem(KEY, light); } catch { /* then for this page only */ }
  window.dispatchEvent(new Event(CHANGED));
}

// The media query of a picture's evening <source>: the system's setting, or always / never once
// the visitor has chosen. `also` is a further condition it must meet.
export function eveningMedia(choice: LightChoice | null, also?: string): string {
  if (choice === 'day') return 'not all';
  if (choice === 'evening') return also ?? 'all';
  return also ? `${also} and ${DARK}` : DARK;
}

// Runs in the page's head, before anything is painted, so the visit's choice never flashes the
// other light. The evening sources carry data-evening with their further condition (or nothing).
// It is also the first to hear that the system has changed, and lets go of the choice then.
export const lightBeforePaint = `{
  let light = null;
  try { localStorage.removeItem('${KEY}'); } catch {} // where it was kept for good before
  matchMedia('${DARK}').addEventListener('change', () => {
    try { sessionStorage.removeItem('${KEY}'); } catch {}
    delete document.documentElement.dataset.light;
    dispatchEvent(new Event('${CHANGED}'));
  });
  try { light = sessionStorage.getItem('${KEY}'); } catch {}
  if (light === 'day' || light === 'evening') {
    document.documentElement.dataset.light = light;
    const fix = (s) => { s.media = light === 'day' ? 'not all' : s.dataset.evening || 'all'; };
    const seen = new MutationObserver((all) => all.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeName === 'SOURCE' && 'evening' in n.dataset) fix(n); })));
    seen.observe(document.documentElement, { childList: true, subtree: true });
    document.addEventListener('DOMContentLoaded', () => seen.disconnect());
  }
}`;

export function onLightChange(tell: () => void) {
  const query = window.matchMedia(DARK);
  window.addEventListener(CHANGED, tell);
  query.addEventListener('change', tell);
  return () => { window.removeEventListener(CHANGED, tell); query.removeEventListener('change', tell); };
}
