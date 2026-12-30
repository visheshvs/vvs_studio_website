import type { StopId } from '@/lib/studioHotspots';

// Which part of each picture's width a panel narrower than the picture keeps, in percent from the
// left. The still picture and the live view over it (PanelRoom.tsx) both follow this.
export const keep: Record<StopId | 'wide', number> = { wide: 36, computer: 78, notebook: 50, shelf: 50, turntable: 50, gallery: 56, projector: 50 };
