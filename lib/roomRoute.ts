// The 3D room's route as plain numbers, and the arithmetic of walking it. No three.js here,
// so `npm test` can load this file. The stops themselves are in lib/studioHotspots.ts.
import { hotspots, stops, type RoomView, type StopId } from './studioHotspots.ts';

// ---- the route: everything to tune is in this one table ----

// Between two stops the camera passes through that leg's `via` points, in order: where the
// camera is, what it looks at, and the lens (degrees tall). A leg with no via points is a
// straight glide. `wide` is for windows wider than tall, `tall` for upright phone windows.
export type FitSet = { fov: number; fill: number[] };
export type Route = {
  screens: { wide: number[]; tall: number[] };
  rest: number;
  restTop: number;
  smoothing: number;
  topSpeed: number;
  jumpLegs: number;
  wide: RoomView[][];
  tall: RoomView[][];
  laps: number;
  recentreAfter: number;
  glow: Record<'wide' | 'stop' | 'shelf', Record<'day' | 'evening', number>>;
  close: { wide: { fov: number }; tall: { fov: number }; seconds: number };
  journal: { wide: FitSet; tall: FitSet };
  shelf: { wide: FitSet; tall: FitSet };
  films: { fov: number; seconds: number };
  peek: { amount: number; turn: number; seconds: number; leaveMs: number };
  lean: number;
  filmSeconds: number;
};

export const ROUTE: Route = {
  // How many window heights of scrolling each leg takes under a finger. A long walk or a wide
  // turn gets more, so the pace is about the same everywhere. (The wheel has its own pace: SCROLL.)
  screens: { wide: [1.5, 1.0, 1.15, 1.3, 1.2, 1.4], tall: [1.2, 1.2, 1.2, 1.45, 1.3, 1.4] },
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
    /* projector to room      */ [{ position: [0.05, 1.5, 6.7], target: [2.0, 0.85, 2.8], fov: 38 }],
  ],
  tall: [
    /* room to computer       */ [],
    /* computer to notebook   */ [{ position: [-0.35, 1.7, 4.7], target: [-0.9, 0.7, 1.6], fov: 54 }],
    /* notebook to shelf      */ [{ position: [0.45, 1.5, 3.2], target: [0.45, 0.55, 0.7], fov: 55 }],
    /* shelf to turntable     */ [{ position: [0.9, 1.4, 2.15], target: [1.75, 1.05, 0.45], fov: 58 }],
    /* turntable to projector */ [{ position: [0.0, 1.42, 2.1], target: [2.25, 1.03, 1.95], fov: 60 }],
    /* projector to room      */ [{ position: [0.0, 1.45, 5.4], target: [2.2, 1.2, 3.0], fov: 60 }],
  ],
  // The route goes round without end: after the projector the camera pulls back out to the wide
  // view and the next lap starts. The page holds this many laps and opens in the middle one.
  // Whenever the camera rests `recentreAfter` laps or more from the middle, the page quietly
  // moves back by whole laps, which changes nothing in the picture.
  laps: 201,
  recentreAfter: 8,
  // How strongly the things to click glow: all of them at the wide view, at a stop only its own,
  // and close to the shelf still the photobooks, fainter.
  glow: { wide: { day: 0.75, evening: 0.6 }, stop: { day: 0.85, evening: 0.9 }, shelf: { day: 0.6, evening: 0.5 } },
  // The close look at the monitor, when the computer is open: straight at the glass, so near that
  // the screen covers the whole window. Over the last fifth of the way the page's own desktop
  // fades in over it.
  close: { wide: { fov: 40 }, tall: { fov: 50 }, seconds: 1.15 }, // seconds: how long moving in or out takes, here and below
  // The close look at the notebook, when the Journal is stepped into: the camera hangs over the
  // open pages and looks straight down. `fill` is how much of the window the spread may take.
  journal: { wide: { fov: 34, fill: [0.86, 0.8] }, tall: { fov: 50, fill: [0.96, 0.6] } },
  // The close look at the photobook shelf: the whole bay the books stand in.
  shelf: { wide: { fov: 40, fill: [0.86, 0.6] }, tall: { fov: 56, fill: [0.96, 0.4] } },
  // The close look at the projector's picture on the wall: it grows until it covers the window.
  films: { fov: 40, seconds: 1.4 },
  // At the computer, with the mouse on the monitor's glass, the camera leans in by this share of
  // the way to the close look, and back once the mouse has been off the glass for `leaveMs`.
  // `turn` is how much faster the look turns to the monitor than the camera moves to it.
  peek: { amount: 0.3, turn: 1.6, seconds: 0.5, leaveMs: 120 },
  lean: 3,              // at a stop, the most the view leans toward the mouse, in degrees
  filmSeconds: 6,       // how long the projector shows one film's title card
};

// ---- the wheel and the trackpad: every amount in one table ----

// The wheel moves a place on the route, not the page. At a stop it is held: a small push does
// nothing, and what is left of the push that brought it there does nothing either. Single notches
// of a mouse wheel, or slow nudges, add up. Left standing between two stops, it goes on to the
// next one. The four most worth changing by feel are travelPx, leavePx, capture and quietMs.
export const SCROLL = {
  travelPx: 1500,       // wheel pixels for one whole leg: a lower number is more sensitive
  maxEventPx: 120,      // the most one wheel event may count for
  linePx: 32,           // a wheel that reports lines instead of pixels
  capture: 0.24,        // the share of a leg before a stop where the camera is pulled in and held
  leavePx: 140,         // how much push it takes to leave a stop
  quietMs: 140,         // this long without a wheel event ends a push
  riseRatio: 1.8,       // or: events that grow again to this many times the smallest seen ...
  riseMinPx: 10,        //     ... and are at least this large are a new push
  fadeMs: 1200,         // a push at a stop fades: after this long about a third of it still counts ...
  forgetMs: 1500,       //     ... and after this long nothing does
  nudgeMs: 40,          // events further apart than this are single nudges (a notched wheel), not one glide
  strayMs: 220,         // left standing between stops this long, the camera goes on to one
};

export const STOPS = 5; // the computer, the notebook, the shelf, the turntable, the projector
export const LEGS = 6;  // one lap: the wide view, the five stops, and back out to the wide view
export const DESIGN_ASPECT = 1.6; // the wide views are composed for 16:10

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (t: number) => t * t * (3 - 2 * t);

// ---- places along the route ----

// A place on the route is a number `p` that runs on without end, in both directions. The whole
// part is the lap and the rest is the place in it: stop i is at i / 6, and 1 is the wide view
// again. Stop 0 is the wide view; stops 1 to 5 are the five stops.

// The place inside its lap: 0 up to, but not, 1.
export function wrap01(p: number): number {
  const w = p - Math.floor(p);
  return w >= 1 ? 0 : w; // a hair below a whole number rounds up to 1
}
export const lapOf = (p: number) => Math.floor(p);

// How many legs a place is from a stop, the shorter way round.
export function legsFrom(p: number, index: number): number {
  const d = Math.abs(wrap01(p) * LEGS - index) % LEGS;
  return Math.min(d, LEGS - d);
}

// Which stop the camera is at (or near enough to call it), or -1 on the way between two.
export function stopNear(p: number, rest: number = ROUTE.rest): number {
  const near = Math.round(wrap01(p) * LEGS) % LEGS;
  return legsFrom(p, near) < rest + 0.07 ? near : -1;
}

// Of all the copies of a stop, one a lap, the nearest. A tie goes forward.
export function nearestCopy(fromP: number, index: number): number {
  const at = index / LEGS, lower = Math.floor(fromP - at);
  const back = fromP - (lower + at), ahead = lower + 1 + at - fromP;
  return ahead <= back + 1e-9 ? lower + 1 + at : lower + at;
}

// How many whole laps the page should be moved back by: 0 while it is near enough to the middle.
export function recentreBy(p: number, after: number = ROUTE.recentreAfter): number {
  const lap = lapOf(p);
  return Math.abs(lap) >= after ? lap : 0;
}

// Inside one leg (local runs 0 to 1): the camera rests, eases away and eases into the next stop.
export function legEase(local: number, leg: number, route: Pick<Route, 'rest' | 'restTop'> = ROUTE): number {
  const from = leg === 0 ? route.restTop : route.rest, to = 1 - route.rest;
  return smooth(clamp01((local - from) / (to - from)));
}

// Which leg of its lap a place is in, and how far into it.
export function legOf(p: number): { leg: number; local: number } {
  const x = wrap01(p) * LEGS, leg = Math.min(LEGS - 1, Math.floor(x));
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

// The tall page is `laps` copies of that track, one under the other; p = 0 is the top of the
// middle one.
const lapsAbove = (laps: number) => Math.floor(laps / 2);
export const loopHeight = (track: Track, laps: number = ROUTE.laps) => track.total * laps;

export function yOfLoop(track: Track, p: number, laps: number = ROUTE.laps): number {
  const lap = lapOf(p);
  const y = (lap + lapsAbove(laps)) * track.total + yOfProgress(track, p - lap);
  return Math.min(loopHeight(track, laps), Math.max(0, y));
}

export function progressOfLoopY(track: Track, scrollY: number, laps: number = ROUTE.laps): number {
  const y = Math.min(loopHeight(track, laps), Math.max(0, scrollY));
  const lap = Math.floor(y / track.total);
  return lap - lapsAbove(laps) + progressOfY(track, y - lap * track.total);
}

// ---- following the scroll position ----

export type Follow = { p: number; v: number };

// A soft spring with a top speed: it starts gently, never whips, and never passes its goal. A
// spring alone could: one at top speed whose goal is set down close in front of it runs a
// little past. So a step that would cross the goal lands on it instead.
export function springStep(state: Follow, goal: number, dt: number, route: Pick<Route, 'smoothing' | 'topSpeed'> = ROUTE): Follow {
  let { p, v } = state;
  const w = route.smoothing, top = route.topSpeed / LEGS;
  for (let left = dt; left > 1e-6; left -= 1 / 120) {
    const h = Math.min(left, 1 / 120);
    v += (w * w * (goal - p) - 2 * w * v) * h;
    v = Math.min(top, Math.max(-top, v));
    const before = goal - p;
    p += v * h;
    if (before !== 0 && before * (goal - p) <= 0) { p = goal; v = 0; }
  }
  if (Math.abs(goal - p) < 0.00012 && Math.abs(v) < 0.0006) { p = goal; v = 0; }
  return { p, v };
}

// A jump longer than `jumpLegs` cross-fades instead of racing through the room.
export const isJump = (fromP: number, toP: number, route: Pick<Route, 'jumpLegs'> = ROUTE) => Math.abs(toP - fromP) * LEGS > route.jumpLegs;

// Less motion: the picture is always one of the stops, the nearest to the scroll position.
// Counted on without end, like `p`: 6 is the wide view of the next lap.
export const calmStop = (p: number) => Math.round(p * LEGS);

// The stop a scroll key goes to from a place: the next one in that direction.
export function stepFrom(p: number, direction: number): number {
  const x = p * LEGS, near = Math.round(x);
  if (Math.abs(x - near) < 0.02) return near + Math.sign(direction);
  return direction > 0 ? Math.ceil(x) : Math.floor(x);
}

// ---- the wheel and the trackpad ----

// A trackpad goes on sending wheel events for a second or more after the fingers have lifted,
// each a little smaller than the last. These functions turn that stream into a place on the
// route which is always in one of two states:
//   held        at a stop (`held` is that stop, counted on without end). On arriving the lock is
//               shut: everything is swallowed until the wheel has been quiet for a moment, or the
//               events clearly grow again. Then it is armed: pushes one way add up, and at
//               `leavePx` it lets go. Let go by single nudges, it is the next stop at once.
//   travelling  `held` is null. The wheel moves the place. As soon as it comes near the next stop
//               it is that stop exactly, and held. So one push never reaches a second stop. Left
//               standing on the way, it goes on to the stop ahead (see wheelIdle).
export type Wheel = {
  p: number;
  held: number | null;
  armed: boolean;
  push: number;        // held: how much push has added up, with its sign
  top: number;         // held and shut: the largest event seen since arriving ...
  tail: number;        //     ... and the smallest one after it
  from: number | null; // travelling: the stop just left
  way: number;         // travelling: 1 onwards, -1 back, 0 not known
  last: number;        // when the last event came, in ms
};

const caught = (stop: number, size: number, last: number, armed: boolean): Wheel => ({ p: stop / LEGS, held: stop, armed, push: 0, top: size, tail: size, from: null, way: 0, last });

// The state for a place reached some other way: a key, a link, a finger, a new window size.
// `last` is when the wheel last moved, so what is left of an old push stays swallowed. `way` is
// the direction it was reached in, if it is on the way between two stops.
export function wheelAt(p: number, last: number, way = 0): Wheel {
  const near = Math.round(p * LEGS);
  if (Math.abs(p * LEGS - near) < 0.002) return caught(near, 0, last, false);
  return { p, held: null, armed: false, push: 0, top: 0, tail: 0, from: null, way, last };
}

// The state when a glide the page did itself arrives at `p`. `during` is what the wheel did
// meanwhile (or null): none of it counts, but what is left of it is known for what it is, so it
// does not carry the camera off the stop it has just reached.
export function wheelArrive(p: number, during: Wheel | null, last: number): Wheel {
  const there = wheelAt(p, last);
  return during && during.held !== null && there.held !== null ? { ...there, top: during.top, tail: during.tail } : there;
}

// One wheel event. `arrived` is whether the camera is at the held stop yet: until it is, a new
// push is noticed but does not count, so the camera is seen to stop at every stop.
export function wheelPush(state: Wheel, deltaPx: number, at: number, set: typeof SCROLL = SCROLL, arrived = true): Wheel {
  const size = Math.min(set.maxEventPx, Math.abs(deltaPx)), way = Math.sign(deltaPx);
  if (!size) return state;
  const gap = at - state.last;
  if (state.held !== null) {
    // Growing again only counts once the events have been shrinking: the first half of a hard
    // push also grows, and is still that same push.
    const shrunk = state.top > 0 && state.tail * 1.25 <= state.top;
    const armed = state.armed || gap > set.quietMs || (shrunk && size >= set.riseMinPx && size >= state.tail * set.riseRatio);
    if (!armed || !arrived) {
      const higher = !shrunk && size > state.top;
      return { ...state, armed, push: 0, top: higher ? size : state.top, tail: higher ? size : Math.min(state.tail, size), last: at };
    }
    const kept = gap > set.forgetMs || Math.sign(state.push) !== way ? 0 : state.push * Math.exp(-gap / set.fadeMs);
    const push = kept + way * size;
    if (Math.abs(push) < set.leavePx) return { ...state, armed, push, last: at };
    // Single nudges have no glide to follow: straight on to the next stop.
    if (gap > set.nudgeMs) return caught(state.held + way, size, at, false);
    // Let go, at the edge of the stop's rest: the camera has not moved up to there, so nothing jumps.
    const edge = way > 0 && state.held % LEGS === 0 ? ROUTE.restTop : ROUTE.rest;
    return { p: (state.held + way * edge) / LEGS, held: null, armed: false, push: 0, top: 0, tail: 0, from: state.held, way, last: at };
  }
  const x = state.p * LEGS + way * Math.min(set.capture, size / set.travelPx);
  const near = Math.round(x);
  const inside = Math.abs(x - near) <= set.capture;
  const leaving = near === state.from && (x - near) * way > 0;
  if (inside && !leaving) return caught(near, size, at, false);
  return { ...state, p: x / LEGS, way, last: at };
}

// Once a frame: a place left standing near a stop is pulled in, one left further out goes on to the
// stop ahead (where the direction is known), and an old push is forgotten.
export function wheelIdle(state: Wheel, at: number, set: typeof SCROLL = SCROLL): Wheel {
  const gap = at - state.last;
  if (state.held !== null) return state.push !== 0 && gap > set.forgetMs ? { ...state, push: 0 } : state;
  if (gap <= set.strayMs) return state;
  const x = state.p * LEGS, near = Math.round(x);
  if (Math.abs(x - near) <= set.capture) return caught(near, 0, state.last, true);
  return state.way ? caught(state.way > 0 ? Math.ceil(x) : Math.floor(x), 0, state.last, true) : state;
}

export const wheelPixels = (event: { deltaY: number; deltaMode: number }, pageHeight = 800) =>
  event.deltaY * (event.deltaMode === 1 ? SCROLL.linePx : event.deltaMode === 2 ? pageHeight : 1);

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

// Number keys 1 to 6 are the sections in dock order.
export function sectionForKey(key: string) {
  return /^[1-9]$/.test(key) ? hotspots[Number(key) - 1] : undefined;
}

// The sections a stop serves (two at the computer, one elsewhere), in dock order.
export const sectionsAtStop = (index: number) => (index >= 1 && index <= stops.length ? hotspots.filter((h) => h.stop === stops[index - 1].id) : []);

// How much of an oblong's height a window of this shape shows when the oblong covers it all, with
// nothing beside it: its whole height, or less in a window wider than the oblong.
export const coverHeight = (width: number, height: number, aspect: number) => Math.min(height, width / aspect);
// How much height a window has to show to fit all of the oblong in the given share of itself.
export const fitHeight = (width: number, height: number, aspect: number, fill: number[]) => Math.max(height / fill[1], width / (fill[0] * aspect));
