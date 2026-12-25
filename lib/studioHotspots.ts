// Where each object sits in the studio photo, as percentages of the PHOTO (not the screen).
// Replacing the photo? Update this file only. Open /?place=1 to click out new positions.
export const studioPhoto = {
  src: 'https://media.visheshvs.com/site/backgrounds/studio-2.jpg',
  ratio: 2400 / 1076,
};

// The 3D room. The camera settles at five stops, in this order along the route. Six sections
// share them, because the computer serves About and Projects.
export type StopId = 'computer' | 'notebook' | 'shelf' | 'turntable' | 'projector';
export type Vec3 = [number, number, number];
// Where a camera stands, the point it looks at, and its lens (degrees tall). `shift` is the
// share of the picture's height by which the horizon is drawn above the middle: a lens shift,
// as an architecture photographer uses, so the camera can stay level. 0 or absent is none.
export type RoomView = { position: Vec3; target: Vec3; fov: number; shift?: number };
export type RoomStop = RoomView & { id: StopId; object: string; anchor: Vec3; portrait: RoomView };

// The wide view of the whole room: the start of the route, not a stop. It never moves.
// `portrait` is the same view composed again for an upright window: at eye height and exactly
// level (the walls stay upright), with the lens shifted so the room sits in the upper middle of
// the picture and not under a third of bare ceiling.
export const wideView: RoomView & { portrait: RoomView } = {
  position: [0, 1.72, 9.0], target: [0, 0.56, 0], fov: 31.5,
  portrait: { position: [-0.2, 1.45, 8.9], target: [-0.2, 1.45, 0], fov: 62, shift: 0.08 },
};

// The five stops, in route order. All plain numbers, in metres, in the room's own space.
// `anchor` is a point on the object that can be seen from its stop.
export const stops: RoomStop[] = [
  {
    id: 'computer', object: 'the computer', anchor: [-1.4927, 1.362, 0.2532],
    position: [-1.6, 1.45, 4.2], target: [-2.2, 1.28, 0.355], fov: 23,
    portrait: { position: [-1.15, 1.55, 5.65], target: [-2.15, 1.28, 0.3], fov: 52 },
  },
  {
    id: 'notebook', object: 'the notebook', anchor: [-0.34, 0.45, 2.14],
    position: [-0.36, 1.32, 3.05], target: [-0.33, 0.43, 2.22], fov: 38,
    portrait: { position: [-0.34, 1.75, 2.9], target: [-0.34, 0.43, 2.3], fov: 54 },
  },
  {
    id: 'shelf', object: 'the shelf', anchor: [1.165, 0.48, 0.32],
    position: [1.38, 1.2, 2.2], target: [1.15, 1.17, 0.16], fov: 57,
    portrait: { position: [1.17, 1.2, 3.1], target: [1.17, 1.02, 0.16], fov: 56 },
  },
  {
    id: 'turntable', object: 'the record player', anchor: [2.1, 0.9376, 0.9095],
    position: [0.7, 1.42, 1.75], target: [2.1, 0.9, 1.05], fov: 40,
    portrait: { position: [0.55, 1.55, 1.2], target: [2.1, 1.05, 1.12], fov: 60 },
  },
  {
    id: 'projector', object: 'the projector', anchor: [2.29, 1.755, 2.76],
    position: [0.1, 1.25, 4.5], target: [2.3, 0.95, 2.78], fov: 46,
    portrait: { position: [-0.5, 1.25, 2.95], target: [2.3, 1.02, 2.82], fov: 60 },
  },
];

// The order here is the order of the dock and of the number keys 1 to 6.
// `note` is the side of the object its note opens on, picked so it never covers another dot.
// `stop` is where the 3D room's camera settles for the section. `x`, `y`, `w`, `h`, `object` and
// `note` still describe the 2D room's picture.
// `items` are the lines on the note. Journal, Music and Photobooks replace theirs with the
// newest real entries when the site is built (see lib/studioNotes.ts).
export const hotspots = [
  { id: 'about', stop: 'computer' as StopId, label: 'About', object: 'the armchair', line: 'Who I am', items: ['A diary page about me'], note: 'left-up', href: '/about', x: 92.1, y: 68.8, w: 14, h: 40 },
  { id: 'projects', stop: 'computer' as StopId, label: 'Projects', object: 'the boxes', line: 'Things built', items: ['ConTech Landscape', 'Nexportify', 'Chat with P6 Schedule'], note: 'left-up', href: '/projects', x: 66.5, y: 60.4, w: 15, h: 13 },
  { id: 'journal', stop: 'notebook' as StopId, label: 'Journal', object: 'the notebook', line: 'Thoughts and reflections', items: [] as string[], note: 'left-up', href: '/journal', x: 45.3, y: 79.9, w: 23, h: 12 },
  { id: 'photobooks', stop: 'shelf' as StopId, label: 'Photobooks', object: 'the books', line: 'Visual stories', items: [], note: 'right-down', href: '/photobooks', x: 38.8, y: 25.1, w: 10, h: 21 },
  { id: 'music', stop: 'turntable' as StopId, label: 'Music', object: 'the records', line: 'Sounds, lists and listening bars', items: [], note: 'right-up', href: '/music', x: 41.3, y: 52.5, w: 12, h: 21 },
  { id: 'moving', stop: 'projector' as StopId, label: 'Moving Images', object: 'the camera', line: 'Music videos and travel films', items: ['The Local Train music videos', 'Things To Do in Pushkar'], note: 'right-down', href: '/moving-images', x: 56, y: 68.3, w: 9, h: 11 },
];

export type Hotspot = (typeof hotspots)[number];

// Where the 3D room's "plain site" button leads.
export const PLAIN_SITE = '/';

// The space a note needs beside its object, in pixels.
export const NOTE_ROOM = 310;

// A note opens on its usual side, unless there it would run off the screen.
// `at` is how far the object is from the left edge of a screen `width` pixels wide.
export function noteOpensLeft(prefersLeft: boolean, at: number, width: number): boolean {
  const fitsLeft = at >= NOTE_ROOM;
  const fitsRight = width - at >= NOTE_ROOM;
  if (prefersLeft) return fitsLeft || !fitsRight;
  return !fitsRight && fitsLeft;
}
