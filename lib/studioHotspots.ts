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
// `portrait` is for an upright window, which is too narrow for the whole room: it stands closer
// and looks across the rug at the desk, the sofa and the round table, so the picture is full of
// room and not of ceiling and floor. The other stops are reached by scrolling or from the bar.
export const wideView: RoomView & { portrait: RoomView } = {
  position: [0, 1.72, 9.0], target: [0, 0.56, 0], fov: 31.5,
  portrait: { position: [1.0, 1.6, 6.6], target: [-0.9, 0.95, 0.5], fov: 48 },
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

// The order here is the order of the names in the bar and of the number keys 1 to 6.
// `stop` is where the 3D room's camera settles for the section; the 2D room shows that stop's
// close-up on the way out. `line` is the section in a few words, `plain` the same on the plain
// site. `items` are its newest things. Journal, Music and Photobooks replace theirs with the
// newest real entries when the site is built (see lib/studioNotes.ts).
export const hotspots = [
  { id: 'about', stop: 'computer' as StopId, label: 'About', line: 'Who I am', plain: 'Who I am/What this is', items: ['A diary page about me'], href: '/about' },
  { id: 'projects', stop: 'computer' as StopId, label: 'Projects', line: 'Things built', plain: 'Things built', items: ['ConTech Landscape', 'Nexportify', 'Chat with P6 Schedule'], href: '/projects' },
  { id: 'journal', stop: 'notebook' as StopId, label: 'Journal', line: 'Thoughts and reflections', plain: 'Thoughts and reflections', items: [] as string[], href: '/journal' },
  { id: 'photobooks', stop: 'shelf' as StopId, label: 'Photobooks', line: 'Visual stories', plain: 'Visual stories', items: [], href: '/photobooks' },
  { id: 'music', stop: 'turntable' as StopId, label: 'Music', line: 'Sounds, lists and listening bars', plain: 'Sonic experiments', items: [], href: '/music' },
  { id: 'moving', stop: 'projector' as StopId, label: 'Moving Images', line: 'Music videos and travel films', plain: 'Visual narratives', items: ['The Local Train music videos', 'Things To Do in Pushkar'], href: '/moving-images' },
];

export type Hotspot = (typeof hotspots)[number];

// The home page's two views, and the addresses that ask for one of them (see lib/useViewMode.ts).
// PLAIN_SITE is where the 3D room's "plain site" button leads.
export const PLAIN_SITE = '/?view=plain';
export const ROOM_SITE = '/?view=room';

// ---- the 2D room's pictures ----

// Stills taken from the 3D room, each with the camera it was taken with, so that where an object
// lies in a picture is worked out and not measured by eye. If the room or a camera here changes,
// take the pictures again: /room?still=1&stop=1..5&light=day|evening in a 1600 x 1000 window for the
// close-ups; components/room3d/RoomShell.tsx says how for the wide view. The upright picture is taken
// with the 3D room's upright wide view, so nothing moves when 3D fades in over it. It shows only
// some of the objects; the 2D room leaves out the links of the ones outside it.
export type Still = { view: RoomView; ratio: number; day: string; evening: string };
export const stills: { wide: Still; tall: Still } = {
  wide: {
    // the lens the wide picture is taken with (MASTER_FOV in components/room3d/engine.ts)
    view: { ...wideView, fov: (2 * Math.atan(0.564) * 180) / Math.PI }, ratio: 2400 / 2000,
    day: '/images/room/room-day.jpg', evening: '/images/room/room-evening.jpg',
  },
  tall: {
    view: wideView.portrait, ratio: 1080 / 2340,
    day: '/images/room/home-tall-day.jpg', evening: '/images/room/home-tall-evening.jpg',
  },
};
export const CLOSE_UP_RATIO = 1600 / 1000;
export const closeUp = (stop: StopId, light: 'day' | 'evening') => `/images/room/stop-${stop}-${light}.jpg`;

// The outline points of each stop's object, in metres in the room's own space: the numbers the 3D
// room gives for the same objects (window.__room.room.handles on /room in development).
const box = ([x0, y0, z0]: Vec3, [x1, y1, z1]: Vec3): Vec3[] =>
  [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [z0, z1].map((z): Vec3 => [x, y, z])));
export const objects: Record<StopId, Vec3[]> = {
  computer: [[-1.887, 1.335, 0.295], [-1.098, 1.335, 0.216], [-1.096, 0.876, 0.237], [-1.885, 0.876, 0.316]],
  notebook: [[-0.529, 0.4325, 2.149], [-0.13, 0.4325, 2.181], [-0.151, 0.4325, 2.451], [-0.55, 0.4325, 2.419]],
  shelf: box([0.58, 0, 0], [1.75, 2, 0.32]),
  // the cabinet, and what stands on it against the wall
  turntable: [...box([1.88, 0, 0.485], [2.3, 0.74, 1.915]), [2, 0.99, 0.6], [2.25, 0.99, 0.6], [2, 0.99, 1.86], [2.25, 0.99, 1.86]],
  projector: box([2, 0.5, 2.58], [2.26, 0.622, 2.94]),
};

type Point = [number, number];
// Where a point of the room lies in a picture taken from `view`, in percent from its top left.
export function inPicture(view: RoomView, ratio: number, point: Vec3): Point {
  const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = (a: Vec3): Vec3 => { const d = Math.hypot(...a); return [a[0] / d, a[1] / d, a[2] / d]; };
  const ahead = unit(minus(view.target, view.position));
  const right = unit([-ahead[2], 0, ahead[0]]); // the camera never rolls
  const up: Vec3 = [right[1] * ahead[2] - right[2] * ahead[1], right[2] * ahead[0] - right[0] * ahead[2], right[0] * ahead[1] - right[1] * ahead[0]];
  const to = minus(point, view.position);
  const reach = dot(to, ahead) * Math.tan((view.fov * Math.PI) / 360); // half the picture's height, out there
  return [50 + (50 * dot(to, right)) / (reach * ratio), 50 - (50 * dot(to, up)) / reach - 100 * (view.shift ?? 0)];
}

// The outline of a set of points as seen in the picture: their convex hull, going round.
function outline(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: Point[]) => {
    const kept: Point[] = [];
    for (const p of list) {
      for (let n = kept.length; n > 1; n = kept.length) {
        const [a, b] = [kept[n - 2], kept[n - 1]];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        kept.pop();
      }
      kept.push(p);
    }
    return kept.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

// Where a section's link lies in a picture (percent of the picture), and the outline of its object
// (percent of the link). About and Projects share the computer: a half of the screen each.
export function placeInStill(section: Hotspot, still: Still) {
  const points = outline(objects[section.stop].map((p) => inPicture(still.view, still.ratio, p)));
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  let x = Math.min(...xs), w = Math.max(...xs) - x;
  const y = Math.min(...ys), h = Math.max(...ys) - y;
  if (section.stop === 'computer') { w /= 2; if (section.id === 'projects') x += w; }
  return { x, y, w, h, outline: points.map((p) => [((p[0] - x) / w) * 100, ((p[1] - y) / h) * 100] as Point) };
}

// How far along a close-up its object is, in percent, so a window narrower than the picture keeps
// the object and crops the rest. (0.29 is the share of the picture's width an upright phone shows.)
export function closeUpFocus(id: StopId): number {
  const xs = objects[id].map((p) => inPicture(stops.find((s) => s.id === id)!, CLOSE_UP_RATIO, p)[0]);
  const middle = (Math.min(...xs) + Math.max(...xs)) / 2;
  return Math.min(100, Math.max(0, (middle - 14.5) / 0.71));
}

// ---- kept from before: the real studio photo ----

// The photo the 2D room showed until the stills replaced it, where each section's object sat in it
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

// Is this place inside its picture (enough to be seen and tapped)?
export const inStill = (p: { x: number; y: number; w: number; h: number }) => p.x + p.w / 2 > 2 && p.x + p.w / 2 < 98 && p.y + p.h / 2 > 2 && p.y + p.h / 2 < 98;
