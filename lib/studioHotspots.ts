// Where each object sits in the studio photo, as percentages of the PHOTO (not the screen).
// Replacing the photo? Update this file only. Open /?place=1 to click out new positions.
export const studioPhoto = {
  src: 'https://media.visheshvs.com/site/backgrounds/studio-2.jpg',
  ratio: 2400 / 1076,
};

// The order here is the order of the dock and of the number keys 1 to 6.
// `note` is the side of the object its note opens on, picked so it never covers another dot.
// `items` are the lines on the note. Journal, Music and Photobooks replace theirs with the
// newest real entries when the site is built (see lib/studioNotes.ts).
export const hotspots = [
  { id: 'about', label: 'About', object: 'the armchair', line: 'Who I am', items: ['A diary page about me'], note: 'left-up', href: '/about', x: 92.1, y: 68.8, w: 14, h: 40 },
  { id: 'projects', label: 'Projects', object: 'the boxes', line: 'Things built', items: ['ConTech Landscape', 'Nexportify', 'Chat with P6 Schedule'], note: 'left-up', href: '/projects', x: 66.5, y: 60.4, w: 15, h: 13 },
  { id: 'journal', label: 'Journal', object: 'the notebook', line: 'Thoughts and reflections', items: [] as string[], note: 'left-up', href: '/journal', x: 45.3, y: 79.9, w: 23, h: 12 },
  { id: 'photobooks', label: 'Photobooks', object: 'the books', line: 'Visual stories', items: [], note: 'right-down', href: '/photobooks', x: 38.8, y: 25.1, w: 10, h: 21 },
  { id: 'music', label: 'Music', object: 'the records', line: 'Sounds, lists and listening bars', items: [], note: 'right-up', href: '/music', x: 41.3, y: 52.5, w: 12, h: 21 },
  { id: 'moving', label: 'Moving Images', object: 'the camera', line: 'Music videos and travel films', items: ['The Local Train music videos', 'Things To Do in Pushkar'], note: 'right-down', href: '/moving-images', x: 56, y: 68.3, w: 9, h: 11 },
];

export type Hotspot = (typeof hotspots)[number];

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
