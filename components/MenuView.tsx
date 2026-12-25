'use client';

// The plain site: the home page without the room, for people who chose it (see lib/useViewMode.ts).
// It is the printed programme, one of the three designs on the local test page /lofi.
import Programme from '@/components/lofi/Programme';
import type { StudioNotes } from '@/lib/studioNotes';

export default function MenuView({ notes, onRoom }: { notes: StudioNotes; onRoom: () => void }) {
  return <Programme notes={notes} onRoom={onRoom} />;
}
