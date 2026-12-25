import { Jost } from 'next/font/google';
import type { StudioNotes } from '@/lib/studioNotes';

// The geometric letter of the projector's title card and of mid-century programmes.
export const jost = Jost({ subsets: ['latin'], variable: '--font-jost', display: 'swap', preload: false });

// What every light home page is handed. `onRoom` switches to the room without loading a page; the
// link itself (ROOM_SITE) works without it.
export type LofiProps = { notes: StudioNotes; onRoom?: () => void };

export const goToRoom = (onRoom: LofiProps['onRoom']) => (e: React.MouseEvent) => {
  if (!onRoom || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  onRoom();
};
