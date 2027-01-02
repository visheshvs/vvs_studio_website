// The still pictures of the 3D room (public/images/room), and how each is taken: the address to open and
// the size of the window. lib/studioHotspots.ts says where they are used; lib/roomStills.ts takes them.
import { stops } from './studioHotspots.ts';

export type StillShot = { file: string; address: string; width: number; height: number; light: 'day' | 'evening' };

const LIGHTS = ['day', 'evening'] as const;
export const stillShots: StillShot[] = LIGHTS.flatMap((light) => [
  { file: `room-${light}.jpg`, address: `/room?still=1&master=1&light=${light}`, width: 2400, height: 2000, light },
  { file: `room-tall-${light}.jpg`, address: `/room?still=1&force=1&light=${light}`, width: 1080, height: 2340, light },
  ...stops.map((stop, i) => ({ file: `stop-${stop.id}-${light}.jpg`, address: `/room?still=1&stop=${i + 1}&light=${light}`, width: 1600, height: 1000, light })),
]);

// Whether a picture shows something: the spread of each colour across it. A page that never drew is one
// flat colour, with no spread at all.
export const drew = (spread: number[]) => spread.some((s) => s > 4);
