'use client';

import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { track } from './analytics.ts';

// 'studio' is the room, 'menu' the Pages view.
export type ViewMode = 'studio' | 'menu';

export const STORAGE_KEY = 'studio-view-mode';

// For a visitor who last chose the Pages view, or whose address asks for it, this runs before the
// first paint and shows it at once.
export const showPagesFirst = `{
  let asked = new URLSearchParams(location.search).get('view'), kept = null;
  try { kept = localStorage.getItem('${STORAGE_KEY}'); } catch {}
  if (asked ? asked === 'pages' : kept === 'menu') document.currentScript.parentElement.dataset.plain = 'true';
}`;

// The kept view, for pages other than the home page.
const VIEW_CHANGED = 'studio-view';
export const pagesKept = () => { try { return localStorage.getItem(STORAGE_KEY) === 'menu'; } catch { return false; } };
export function keepView(mode: ViewMode) {
  if (mode !== (pagesKept() ? 'menu' : 'studio')) track('view_changed', { view: mode === 'menu' ? 'pages' : 'room', why: 'chosen' });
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

  // Before the browser paints. The address (/?view=pages, /?view=room) comes first and is
  // remembered; without it the last choice counts; without that it is the room.
  useLayoutEffect(() => {
    const asked = new URLSearchParams(window.location.search).get('view');
    if (asked === 'pages' || asked === 'room') return setViewMode(asked === 'pages' ? 'menu' : 'studio');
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
