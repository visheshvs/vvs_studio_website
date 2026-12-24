'use client';

import { useState, useEffect } from 'react';

export type ViewMode = 'studio' | 'menu';

const STORAGE_KEY = 'studio-view-mode';

export function useViewMode() {
  const [viewMode, setViewMode] = useState<ViewMode>('studio');
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    // Every screen size opens the room first; the menu is only shown to
    // visitors who switched to it before.
    if (localStorage.getItem(STORAGE_KEY) === 'menu') setViewMode('menu');

    setIsInitialized(true);
  }, []);

  const toggleViewMode = () => {
    setViewMode((current) => {
      const newMode = current === 'studio' ? 'menu' : 'studio';
      localStorage.setItem(STORAGE_KEY, newMode);
      return newMode;
    });
  };

  return {
    viewMode,
    toggleViewMode,
    isInitialized,
  };
}

