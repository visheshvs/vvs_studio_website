'use client';

import PrototypeStudio from '@/components/PrototypeStudio';
import MenuView from '@/components/MenuView';
import ViewSwitcher from '@/components/ViewSwitcher';
import { useViewMode } from '@/lib/useViewMode';

export default function StudioHomepage() {
  const { viewMode, toggleViewMode, isInitialized } = useViewMode();

  // Prevent flash of wrong content during hydration
  if (!isInitialized) {
    return null;
  }

  return (
    <>
      {/* View Switcher - Always visible on homepage */}
      <ViewSwitcher viewMode={viewMode} onToggle={toggleViewMode} />

      {/* Conditionally render based on view mode */}
      {viewMode === 'studio' ? (
        <PrototypeStudio />
      ) : (
        <MenuView />
      )}
    </>
  );
}

