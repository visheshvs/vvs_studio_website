import { useSyncExternalStore } from 'react';

// The Pages view's two layouts: the picture beside the words, or above them. The same width as in
// pages-view.module.css and the site's other pages.
const WIDE = '(min-width: 900px)';
const onWide = (tell: () => void) => { const query = window.matchMedia(WIDE); query.addEventListener('change', tell); return () => query.removeEventListener('change', tell); };
export const useWide = () => useSyncExternalStore(onWide, () => window.matchMedia(WIDE).matches, () => false);

export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const topOf = (el: Element) => el.getBoundingClientRect().top + window.scrollY;
export const glide = (top: number) => window.scrollTo({ top, behavior: calm() ? 'instant' : 'smooth' });
// A click that asks for a new tab or window is the browser's own business.
export const plainClick = (e: { metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; button: number }) => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0);
