'use client';

import StudioRoom from '@/components/StudioRoom';
import MenuView from '@/components/MenuView';
import ViewSwitcher from '@/components/ViewSwitcher';
import { useViewMode } from '@/lib/useViewMode';
import type { StudioNotes } from '@/lib/studioNotes';

export default function StudioHome({ notes }: { notes: StudioNotes }) {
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
        <StudioRoom notes={notes} />
      ) : (
        <MenuView />
      )}
    </>
  );
}
