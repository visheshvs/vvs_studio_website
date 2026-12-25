'use client';

import { useCallback, useEffect, useLayoutEffect, useState } from 'react';

// 'studio' is the 2D room, 'menu' the plain view.
export type ViewMode = 'studio' | 'menu';

export const STORAGE_KEY = 'studio-view-mode';

// The published page is the room. For a visitor who last chose the plain view, or whose address
// asks for it, this runs before the first paint and hides the room until the page's own code has
// put the plain view in its place (for four seconds at most, in case that code never comes).
export const hideRoomForPlainSite = `{
  let asked = new URLSearchParams(location.search).get('view'), kept = null;
  try { kept = localStorage.getItem('${STORAGE_KEY}'); } catch {}
  if (asked ? asked === 'plain' : kept === 'menu') {
    const home = document.currentScript.parentElement;
    home.dataset.waiting = 'true';
    setTimeout(() => delete home.dataset.waiting, 4000);
  }
}`;

// The kept view, for pages other than the home page.
const VIEW_CHANGED = 'studio-view';
export const plainKept = () => { try { return localStorage.getItem(STORAGE_KEY) === 'menu'; } catch { return false; } };
export function keepView(mode: ViewMode) {
  try { localStorage.setItem(STORAGE_KEY, mode); } catch { /* it is only not remembered */ }
  window.dispatchEvent(new Event(VIEW_CHANGED));
}
export function onViewChange(tell: () => void) {
  window.addEventListener(VIEW_CHANGED, tell);
  return () => window.removeEventListener(VIEW_CHANGED, tell);
}

export function useViewMode() {
  const [viewMode, setMode] = useState<ViewMode>('studio');

  const setViewMode = useCallback((mode: ViewMode) => {
    setMode(mode);
    keepView(mode);
  }, []);

  // Before the browser paints. The address (/?view=plain, /?view=room) comes first and is
  // remembered; without it the last choice counts; without that it is the room.
  useLayoutEffect(() => {
    const asked = new URLSearchParams(window.location.search).get('view');
    if (asked === 'plain' || asked === 'room') return setViewMode(asked === 'plain' ? 'menu' : 'studio');
    try { if (localStorage.getItem(STORAGE_KEY) === 'menu') setMode('menu'); } catch { /* the room */ }
  }, [setViewMode]);

  // Then the address is plain again, so that a reload or a shared link does not ask twice.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('view')) return;
    url.searchParams.delete('view');
    window.history.replaceState(null, '', url);
  }, []);

  return { viewMode, setViewMode };
}
