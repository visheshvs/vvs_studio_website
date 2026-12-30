// The 3D room. The camera settles at six stops, in this order along the route. Seven sections
// share them, because the computer serves About and Projects.
export type StopId = 'computer' | 'notebook' | 'shelf' | 'turntable' | 'gallery' | 'projector';
export type Vec3 = [number, number, number];
// Where a camera stands, the point it looks at, and its lens (degrees tall). `shift` is the
// share of the picture's height by which the horizon is drawn above the middle: a lens shift,
// as an architecture photographer uses, so the camera can stay level. 0 or absent is none.
export type RoomView = { position: Vec3; target: Vec3; fov: number; shift?: number };
export type RoomStop = RoomView & { id: StopId; object: string; anchor: Vec3; portrait: RoomView };

// The wide view of the whole room: the start of the route, not a stop. It never moves.
// `portrait` is for an upright window, which is too narrow for the whole room: it stands closer
// and looks across the rug at the desk, the sofa and the round table, so the picture is full of
// room and not of ceiling and floor. It looks down far enough that the rug fills the foot of the
// picture: the site's name is written there, and reads well on the rug's dark wool. The other stops are reached by scrolling or from the bar.
export const wideView: RoomView & { portrait: RoomView } = {
  position: [0, 1.72, 9.0], target: [0.33, 0.56, 0], fov: 31.5,
  portrait: { position: [1.0, 1.6, 6.6], target: [-0.9, 0.62, 0.5], fov: 48 },
};

// The six stops, in route order. All plain numbers, in metres, in the room's own space.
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
    position: [0.5, 1.4, 1.8], target: [2.1, 0.7, 1.05], fov: 42,
    portrait: { position: [0.45, 1.5, 1.2], target: [2.1, 0.78, 1.12], fov: 62 },
  },
  // The whole gallery wall (WALL in lib/galleryWall.ts), nearly square on.
  {
    id: 'gallery', object: 'the gallery wall', anchor: [2.29, 1.75, 1.8],
    position: [-0.4, 1.55, 1.9], target: [2.3, 1.62, 1.68], fov: 46,
    portrait: { position: [-1.6, 1.5, 1.85], target: [2.3, 1.36, 1.8], fov: 75 },
  },
  {
    id: 'projector', object: 'the projector', anchor: [2.29, 1.755, 3.91],
    position: [-0.35, 1.25, 5.0], target: [2.3, 0.95, 3.85], fov: 46,
    portrait: { position: [-0.5, 1.25, 4.1], target: [2.3, 1.02, 3.95], fov: 60 },
  },
];

// The order here is the order of the names in the bar and of the number keys 1 to 7.
// `stop` is where the 3D room's camera settles for the section; the 2D room shows that stop's
// close-up on the way out. `line` is the section in a few words, `plain` the same on the plain
// site. `items` are its newest things. Journal, Music and Photobooks replace theirs with the
// newest real entries when the site is built (see lib/studioNotes.ts).
export const hotspots = [
  { id: 'about', stop: 'computer' as StopId, label: 'About', line: 'Who I am', items: ['A diary page about me'], href: '/about' },
  { id: 'projects', stop: 'computer' as StopId, label: 'Projects', line: 'Things built', items: ['Studia Medio', 'ConTech Landscape', 'Nexportify', 'Heard', 'Chat with P6 Schedule', 'Awareness of Cost Dashboard'], href: '/projects' },
  { id: 'journal', stop: 'notebook' as StopId, label: 'Journal', line: 'Thoughts and reflections', items: [] as string[], href: '/journal' },
  { id: 'photobooks', stop: 'shelf' as StopId, label: 'Photobooks', line: 'Visual stories', items: [], href: '/photobooks' },
  { id: 'music', stop: 'turntable' as StopId, label: 'Music', line: 'Sounds, lists and listening bars', items: [], href: '/music' },
  { id: 'photos', stop: 'gallery' as StopId, label: 'Photo Gallery', line: 'Single photographs, framed', items: [], href: '/photos' },
  { id: 'moving', stop: 'projector' as StopId, label: 'Moving Images', line: 'Music videos and travel films', items: ['The Local Train music videos', 'Things To Do in Pushkar'], href: '/moving-images' },
];

export type Hotspot = (typeof hotspots)[number];

// The home page's two views, and the addresses that ask for one of them (see lib/useViewMode.ts).
// PAGES_SITE is where the 3D room's "Pages view" button leads.
export const PAGES_SITE = '/?view=pages';
export const ROOM_SITE = '/?view=room';

// ---- pictures of the 3D room ----

// Stills taken from the 3D room, for the wait before it runs and for the pages' room panels. If the
// room or a camera here changes, take them again: /room?still=1&stop=1..6&light=day|evening in a
// 1600 x 1000 window for the close-ups; components/room3d/RoomShell.tsx says how for the wide view.
export type Still = { ratio: number; day: string; evening: string };
export const stills: { wide: Still; tall: Still } = {
  wide: { ratio: 2400 / 2000, day: '/images/room/room-day.jpg', evening: '/images/room/room-evening.jpg' },
  tall: { ratio: 1080 / 2340, day: '/images/room/room-tall-day.jpg', evening: '/images/room/room-tall-evening.jpg' }, // for an upright window
};
export const CLOSE_UP_RATIO = 1600 / 1000;
export const closeUp = (stop: StopId, light: 'day' | 'evening') => `/images/room/stop-${stop}-${light}.jpg`;

// The computer with its Projects window open, for the Pages view: the close-up with a photograph of the
// open desktop (/room?open=projects) set into its monitor. It is made by hand, so take it again with the others.
export const computerProjects: Still = { ratio: CLOSE_UP_RATIO, day: '/images/room/computer-projects-day.jpg', evening: '/images/room/computer-projects-evening.jpg' };

// ---- kept from before: the real studio photo ----

// The photo the home page showed until the 3D room's stills replaced it, where each section's object sat in it
// (percent of the photo), and the plain menu's photos. Nothing uses these now.
export const oldStudioPhoto = {
  src: 'https://media.visheshvs.com/site/backgrounds/studio-2.jpg',
  ratio: 2400 / 1076,
  places: {
    about: { object: 'the armchair', note: 'left-up', x: 92.1, y: 68.8, w: 14, h: 40 },
    projects: { object: 'the boxes', note: 'left-up', x: 66.5, y: 60.4, w: 15, h: 13 },
    journal: { object: 'the notebook', note: 'left-up', x: 45.3, y: 79.9, w: 23, h: 12 },
    photobooks: { object: 'the books', note: 'right-down', x: 38.8, y: 25.1, w: 10, h: 21 },
    music: { object: 'the records', note: 'right-up', x: 41.3, y: 52.5, w: 12, h: 21 },
    moving: { object: 'the camera', note: 'right-down', x: 56, y: 68.3, w: 9, h: 11 },
  },
};
export const oldMenuPhotos = {
  journal: 'https://media.visheshvs.com/site/backgrounds/journal.jpg',
  photobooks: 'https://media.visheshvs.com/site/backgrounds/photobooks.jpg',
  music: 'https://media.visheshvs.com/site/backgrounds/music.jpg',
  moving: 'https://media.visheshvs.com/site/backgrounds/moving-images.png',
  projects: 'https://media.visheshvs.com/site/backgrounds/projects.jpg',
  about: 'https://media.visheshvs.com/about/headshot.webp',
};
