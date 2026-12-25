// Day or evening, for the whole site: the visitor's own choice, remembered, or else whatever the
// system is set to. The choice lies on <html data-light>, which app/tokens.css reads.
export type LightChoice = 'day' | 'evening';
const KEY = 'studio-light';
const CHANGED = 'studio-light';
export const DARK = '(prefers-color-scheme: dark)';

const valid = (value: string | null | undefined): LightChoice | null => (value === 'day' || value === 'evening' ? value : null);
export function lightChoice(): LightChoice | null {
  try { return valid(localStorage.getItem(KEY)) ?? valid(document.documentElement.dataset.light); } catch { return valid(document.documentElement.dataset.light); }
}
export function chooseLight(light: LightChoice) {
  if (lightChoice() === light && document.documentElement.dataset.light === light) return;
  document.documentElement.dataset.light = light;
  try { localStorage.setItem(KEY, light); } catch { /* it is only not remembered */ }
  window.dispatchEvent(new Event(CHANGED));
}

// The media query of a picture's evening <source>: the system's setting, or always / never once
// the visitor has chosen. `also` is a further condition it must meet.
export function eveningMedia(choice: LightChoice | null, also?: string): string {
  if (choice === 'day') return 'not all';
  if (choice === 'evening') return also ?? 'all';
  return also ? `${also} and ${DARK}` : DARK;
}

// Runs in the page's head, before anything is painted, so a remembered choice never flashes the
// other light. The evening sources carry data-evening with their further condition (or nothing).
export const lightBeforePaint = `{
  let light = null;
  try { light = localStorage.getItem('${KEY}'); } catch {}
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
