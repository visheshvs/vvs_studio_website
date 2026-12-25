// The 3D room's route as plain numbers, and the arithmetic of walking it. No three.js here,
// so `npm test` can load this file. The stops themselves are in lib/studioHotspots.ts.
import { hotspots, stops, type RoomView, type StopId } from './studioHotspots.ts';

// ---- the route: everything to tune is in this one table ----

// Between two stops the camera passes through that leg's `via` points, in order: where the
// camera is, what it looks at, and the lens (degrees tall). A leg with no via points is a
// straight glide. `wide` is for windows wider than tall, `tall` for upright phone windows.
export type CloseSet = { fov: number; frame: number[]; fill: number[]; window: number[] };
export type Route = {
  screens: { wide: number[]; tall: number[] };
  rest: number;
  restTop: number;
  smoothing: number;
  topSpeed: number;
  jumpLegs: number;
  wide: RoomView[][];
  tall: RoomView[][];
  close: { wide: CloseSet; tall: CloseSet; seconds: number };
  journal: { wide: { fov: number; fill: number[] }; tall: { fov: number; fill: number[] } };
  lean: number;
  filmSeconds: number;
};

export const ROUTE: Route = {
  // How many window heights of scrolling each leg takes. A long walk or a wide turn gets more,
  // so the pace under the finger is about the same everywhere.
  screens: { wide: [1.5, 1.0, 1.15, 1.3, 1.2], tall: [1.2, 1.2, 1.2, 1.45, 1.3] },
  rest: 0.15,           // the share of a leg, at each end, where the camera rests at the stop
  restTop: 0.05,        // the same at the very top: a small push already starts the walk
  smoothing: 11,        // how fast the camera catches up with the scroll position (a soft spring)
  topSpeed: 0.85,       // the fastest the camera ever walks, in legs a second
  jumpLegs: 1.5,        // a jump longer than this many legs cross-fades instead of racing through the room
  wide: [
    /* room to computer       */ [{ position: [-0.62, 1.6, 6.5], target: [-1.05, 0.95, 0.2], fov: 28 }],
    /* computer to notebook   */ [{ position: [-1.02, 1.44, 3.78], target: [-1.3, 0.9, 1.3], fov: 31 }],
    /* notebook to shelf      */ [{ position: [0.5, 1.3, 2.86], target: [0.45, 0.62, 0.7], fov: 48 }],
    /* shelf to turntable     */ [{ position: [0.98, 1.33, 2.12], target: [1.72, 1.05, 0.5], fov: 50 }],
    /* turntable to projector */ [{ position: [0.36, 1.38, 3.25], target: [2.25, 1.02, 1.98], fov: 42 }],
  ],
  tall: [
    /* room to computer       */ [],
    /* computer to notebook   */ [{ position: [-0.35, 1.7, 4.7], target: [-0.9, 0.7, 1.6], fov: 54 }],
    /* notebook to shelf      */ [{ position: [0.45, 1.5, 3.2], target: [0.45, 0.55, 0.7], fov: 55 }],
    /* shelf to turntable     */ [{ position: [0.9, 1.4, 2.15], target: [1.75, 1.05, 0.45], fov: 58 }],
    /* turntable to projector */ [{ position: [0.0, 1.42, 2.1], target: [2.25, 1.03, 1.95], fov: 60 }],
  ],
  // The close look at the monitor, when About or Projects is open. `frame` is the part of the
  // screen the camera fits into the window, and `window` the part the page's window covers,
  // both as (u0, u1, v0, v1) from the screen's top left corner; v past 1 is below the screen.
  // `fill` is how much of the window's width and height that frame may take.
  close: {
    wide: { fov: 46, frame: [0, 1, 0, 1], fill: [0.9, 0.82], window: [0.035, 0.965, 0.11, 0.955] },
    tall: { fov: 62, frame: [0, 1, 0, 2.15], fill: [0.94, 0.78], window: [0.02, 0.98, 0.11, 2.1] },
    seconds: 1.15,      // how long moving in or out takes
  },
  // The close look at the notebook, when the Journal is stepped into: the camera hangs over the
  // open pages and looks straight down. `fill` is how much of the window the spread may take.
  journal: { wide: { fov: 34, fill: [0.86, 0.8] }, tall: { fov: 50, fill: [0.96, 0.6] } },
  lean: 3,              // at a stop, the most the view leans toward the mouse, in degrees
  filmSeconds: 6,       // how long the projector shows one film's title card
};

export const LEGS = 5;
export const DESIGN_ASPECT = 1.6; // the wide views are composed for 16:10

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (t: number) => t * t * (3 - 2 * t);

// ---- places along the route ----

// Stop 0 is the wide view; stops 1 to 5 are the five stops. Each is a fifth of the way on.
export const progressOfStop = (index: number) => clamp01(index / LEGS);

// Which stop the camera is at (or near enough to call it), or -1 on the way between two.
export function stopNear(p: number, rest: number = ROUTE.rest): number {
  const x = clamp01(p) * LEGS, near = Math.round(x);
  return Math.abs(x - near) < rest + 0.07 ? near : -1;
}

// Inside one leg (local runs 0 to 1): the camera rests, eases away and eases into the next stop.
export function legEase(local: number, leg: number, route: Pick<Route, 'rest' | 'restTop'> = ROUTE): number {
  const from = leg === 0 ? route.restTop : route.rest, to = 1 - route.rest;
  return smooth(clamp01((local - from) / (to - from)));
}

// Which leg a place on the route is in, and how far into it.
export function legOf(p: number): { leg: number; local: number } {
  const x = clamp01(p) * LEGS, leg = Math.min(LEGS - 1, Math.floor(x));
  return { leg, local: x - leg };
}

// ---- the page's height: scroll pixels to route and back ----

export type Track = { legPx: number[]; startPx: number[]; total: number };

// A leg's share of the scrolling is its entry in `screens`, in window heights.
export function layoutTrack(height: number, screens: number[]): Track {
  const legPx: number[] = [], startPx: number[] = [];
  let y = 0;
  for (const share of screens) {
    startPx.push(y);
    const px = Math.max(1, Math.round(share * height));
    legPx.push(px);
    y += px;
  }
  return { legPx, startPx, total: y };
}

export function yOfProgress(track: Track, p: number): number {
  const legs = track.legPx.length;
  const x = clamp01(p) * legs, leg = Math.min(legs - 1, Math.floor(x));
  return Math.round(track.startPx[leg] + (x - leg) * track.legPx[leg]);
}

export function progressOfY(track: Track, scrollY: number): number {
  const legs = track.legPx.length;
  const y = Math.min(track.total, Math.max(0, scrollY));
  let leg = legs - 1;
  while (leg > 0 && y < track.startPx[leg]) leg--;
  return clamp01((leg + (y - track.startPx[leg]) / track.legPx[leg]) / legs);
}

// ---- following the scroll position ----

export type Follow = { p: number; v: number };

// A soft spring with a top speed: it starts gently, never overshoots, and never whips.
export function springStep(state: Follow, goal: number, dt: number, route: Pick<Route, 'smoothing' | 'topSpeed'> = ROUTE): Follow {
  let { p, v } = state;
  const w = route.smoothing, top = route.topSpeed / LEGS;
  for (let left = dt; left > 1e-6; left -= 1 / 120) {
    const h = Math.min(left, 1 / 120);
    v += (w * w * (goal - p) - 2 * w * v) * h;
    v = Math.min(top, Math.max(-top, v));
    p += v * h;
  }
  if (Math.abs(goal - p) < 0.00012 && Math.abs(v) < 0.0006) { p = goal; v = 0; }
  return { p, v };
}

// A jump longer than `jumpLegs` cross-fades instead of racing through the room.
export const isJump = (fromP: number, toP: number, route: Pick<Route, 'jumpLegs'> = ROUTE) => Math.abs(toP - fromP) * LEGS > route.jumpLegs;

// Less motion: the picture is always one of the stops, the nearest to the scroll position.
export const calmStop = (p: number) => Math.round(clamp01(p) * LEGS);
export const calmNext = (stop: number, direction: number) => Math.min(LEGS, Math.max(0, stop + Math.sign(direction)));

// ---- curves ----

// A smooth line through values y at places x (x rising): a cubic through every point, with
// the slope at each taken from its two neighbours. Used for the look's direction and the lens.
export function through1(x: number[], y: number[], at: number): number {
  const n = x.length;
  if (n === 2) return y[0] + (y[1] - y[0]) * (at - x[0]) / (x[1] - x[0]);
  let k = 0;
  while (k < n - 2 && at > x[k + 1]) k++;
  const slope = (i: number) => i === 0 ? (y[1] - y[0]) / (x[1] - x[0]) : i === n - 1 ? (y[n - 1] - y[n - 2]) / (x[n - 1] - x[n - 2]) : (y[i + 1] - y[i - 1]) / (x[i + 1] - x[i - 1]);
  const h = x[k + 1] - x[k], t = clamp01((at - x[k]) / h), t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * y[k] + (t3 - 2 * t2 + t) * h * slope(k) + (-2 * t3 + 3 * t2) * y[k + 1] + (t3 - t2) * h * slope(k + 1);
}

export type Point2 = [number, number];

// The 4 by 4 matrix (in CSS order) that lays a w by h box exactly onto four page points (top
// left, top right, bottom right, bottom left): the squeeze a flat screen gets seen at an angle.
export function ontoQuadMatrix(w: number, h: number, q: Point2[]): number[] {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / den, k = (dx1 * dy3 - dx3 * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + k * x3, d = y1 - y0 + g * y1, e = y3 - y0 + k * y3;
  return [a / w, d / w, 0, g / w, b / h, e / h, 0, k / h, 0, 0, 1, 0, x0, y0, 0, 1];
}

export const ontoQuad = (w: number, h: number, q: Point2[]) => 'matrix3d(' + ontoQuadMatrix(w, h, q).map((v) => +v.toFixed(7)).join(',') + ')';

// On wide windows a little narrower than the design, the lens widens so the sides are kept.
export function widenFov(fov: number, aspect: number): number {
  if (aspect >= DESIGN_ASPECT) return fov;
  const half = Math.atan(Math.tan(fov * Math.PI / 360) * DESIGN_ASPECT / aspect);
  return Math.min(80, half * 360 / Math.PI);
}

// At a stop the view leans a little toward the mouse. `mouse` runs -1 to 1 across the picture
// (x to the right, y up); the answer is a turn and a tilt in degrees, never more than `max`.
export function leanOffset(mouse: { x: number; y: number }, max: number = ROUTE.lean): { turn: number; tilt: number } {
  const cap = (n: number) => Math.min(1, Math.max(-1, Number.isFinite(n) ? n : 0));
  return { turn: cap(mouse.x) * max, tilt: cap(mouse.y) * max * 0.6 };
}

// ---- sections, stops and addresses ----

// The place of a stop on the route: 1 for the computer up to 5 for the projector.
export const stopIndex = (id: StopId) => stops.findIndex((s) => s.id === id) + 1;

// A section's address inside the room: '/moving-images' gives 'moving-images'.
export const hashForSection = (section: { href: string }) => section.href.replace(/^\//, '');

// The section an address names ('#music', 'music'), or undefined.
export function sectionForHash(hash: string) {
  const name = hash.replace(/^#/, '').toLowerCase();
  return name ? hotspots.find((h) => hashForSection(h) === name) : undefined;
}

// The stop an address opens at (1 to 5), or 0 for the wide view.
export function stopForHash(hash: string): number {
  const section = sectionForHash(hash);
  return section ? stopIndex(section.stop) : 0;
}

// Number keys 1 to 6 are the sections in dock order.
export function sectionForKey(key: string) {
  return /^[1-9]$/.test(key) ? hotspots[Number(key) - 1] : undefined;
}

// The sections a stop serves (two at the computer, one elsewhere), in dock order.
export const sectionsAtStop = (index: number) => (index >= 1 && index <= stops.length ? hotspots.filter((h) => h.stop === stops[index - 1].id) : []);
