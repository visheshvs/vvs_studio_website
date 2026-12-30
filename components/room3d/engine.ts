// The 3D room's page code as one function: startRoom(options) returns a handle, and
// handle.dispose() undoes everything. No React here. The room itself (what is in it and how it
// is drawn) is scene/room.js; this file walks the camera round the route as the page scrolls,
// lights the things that can be clicked, and holds the step-in views on their objects.
//
// Who owns what: React (RoomShell) makes the elements and keeps the few things that change a
// few times a minute. This file owns every frame. It writes transforms and opacity straight
// onto the elements it was handed, and tells React only when one of the values in RoomState
// changes.
//
// Address options (all for testing; the page works without any):
//   light=day|evening   without it, follows the system's light or dark setting
//   stop=0..6           the stop to start at (0 the room, 1 computer, 2 notebook, 3 shelf,
//                       4 turntable, 5 gallery wall, 6 projector). A #section in the address does the same.
//   p=0..1              the same as a place in the lap, for anywhere between: stop i is at i / 7
//   open=about|projects starts at the computer with that window open; open=<any id of lib/roomOpen.ts>
//   step=journal        starts at the notebook, stepped in
//   still=1             draws exactly that moment, moves nothing, hides the controls and the glows
//   ui=1                with still=1, shows the bar, the glows and the buttons anyway
//   glow=0              never lights the things that can be clicked
//   calm=1              behaves as for people who asked for less motion (cuts between stops)
//   quality=high|low    without it, touch devices get low and everything else gets high
//   bare=1              with open= or step=, leaves the page's own window out, to see the view behind it
//   keep=1              never falls back to the picture for slow frames (for measuring a slow machine)
//   master=1            with still=1, the wide view through the lens the opening picture is taken with
//   debug=1             shows the frame-rate readout (in development also "Save wide view")
//   check=1, test=1     development only: see dev/check.ts and dev/selftest.ts
import * as THREE from 'three';
import { buildRoom, setupRenderer, type Light, type RoomWords, type TargetId, type Triple, type View } from './scene/room.js';
import { createFinish } from './scene/finish.js';
import {
  LEGS, SCROLL, STOPS, calmStop, clamp01, isJump, legEase, legOf, lapOf, legsFrom, smooth, through1, ontoQuad, widenFov, layoutTrack, coverHeight, fitHeight,
  loopHeight, nearestCopy, progressOfLoopY, recentreBy, springStep, stepFrom, stopNear, wheelArrive, wheelAt, wheelIdle, wheelPixels,
  wheelPush, yOfLoop, leanOffset, type Point2, type Route, type Track, type Wheel,
} from '../../lib/roomRoute.ts';
import type { WinId } from '../../lib/roomWindows.ts';
import { hashOf, lookOf, openChain, openInfo, parseHash, targetOf, type CloseLook, type DeskWindow, type OpenId } from '../../lib/roomOpen.ts';
import { chooseLight, lightChoice } from '../../lib/light.ts';
import { roomReading, track as count } from '../../lib/analytics.ts';
import { nextId, type Hung } from '../../lib/galleryWall.ts';
import { afterSlowReading, framesTooSlow } from '../../lib/roomSupport.ts';
import { onePage } from '../../lib/roomJournal.ts';
import type { RoomStop, RoomView } from '../../lib/studioHotspots.ts';

export type RoomState = {
  stop: number;               // 0 the wide view, 1 to 6 a stop, -1 on the way between two
  lap: number;                // which time round: 0 is the lap the page opened on, -1 the one before it
  open: OpenId | null;        // what is open (lib/roomOpen.ts), or nothing
  depth: number;              // how many things are open, one inside the other: Back closes one
  window: DeskWindow | null;  // the window in front on the computer, while it is open
  near: CloseLook | null;     // the close look the camera is in, or on its way in or out of
  onScreen: boolean;          // at the computer, with the mouse on the monitor's glass
  light: Light;
  away: boolean;              // the camera has left the wide view
  top: boolean;               // the camera rests at the wide view
  hover: TargetId | null;     // the thing the mouse is on
  front: string | null;       // with the photobooks in a row, the one in front
  ready: boolean;             // the first 3D picture has been drawn
};

export type RoomElements = {
  root: HTMLElement;
  mount: HTMLElement;                 // the canvas is put in here
  track: HTMLElement;                 // the tall element that gives the page its scroll length
  fader: HTMLCanvasElement;
  poster: HTMLElement | null;
  desk: HTMLElement;                  // the computer's desktop, over the whole window
  deskFocus: () => HTMLElement | null; // what takes the keyboard when it opens
  journal: HTMLElement;               // the open pages laid over the notebook
  journalFocus: () => HTMLElement | null;
  shelf: HTMLElement;                 // one real button (data-book) per photobook, laid over the row, and the way back
  frame: HTMLElement;                 // the gallery wall, one frame close up: its label (data-label), the arrows and the way back
  films: HTMLElement;                 // the projector's picture, over the whole window
  panel: HTMLElement;                 // holds the page that is open over the room, if one is
  targets: Partial<Record<TargetId, HTMLElement>>; // one real button per thing to click, for the keyboard and screen readers
  dock: HTMLElement;                  // the bar at the top right
  readout: HTMLElement | null;
};

export type RoomOptions = {
  elements: RoomElements;
  params: URLSearchParams;
  hash: string;
  words: RoomWords;
  wideView: RoomView & { portrait: RoomView };
  stops: RoomStop[];
  route: Route;
  targets: { id: TargetId; stop: number }[]; // the things to click, in Tab order
  onTarget: (id: TargetId, detail?: { book?: string; frame?: string }) => void; // one was clicked at its own stop
  known: (id: OpenId) => boolean;     // is there such a thing to open? (an old address can name one that is gone)
  onWindow: (window: WinId) => void; // the computer is to show this window
  onState: (state: RoomState) => void;
  onFail: (reason: 'context' | 'slow' | 'error', error?: unknown) => void;
  onEnter: (stop: number) => void;    // Enter was pressed at a stop with nothing focused
  dev: boolean;
};

export type RoomHandle = {
  goToStop: (index: number, focusTarget?: boolean) => void; // the nearest copy of that stop
  choose: (id: TargetId) => void;     // the button on a thing in the room: goes to its stop, or chooses it there
  open: (id: OpenId, window?: DeskWindow) => void;
  close: (levels?: number) => void;   // one step back, as Esc and the browser's Back do
  stepFrame: (way: 1 | -1) => void;   // to the next frame on the gallery wall, or the one before
  stepBook: (way: 1 | -1) => void;    // with the photobooks in a row: the next one to the front, or the one before
  noteWindow: (window: DeskWindow | null) => void; // another window is in front on the computer
  hoverBook: (slug: string | null) => void; // the keyboard is on a photobook's button
  setLight: (mode: Light) => void;
  setRecord: (art: string | null) => void; // the artwork on the record
  setPlaying: (on: boolean) => void;       // the record turns while music plays
  saveWideView: () => void;
  stopNow: () => number;
  dispose: () => void;
};

// The lens the opening picture is taken with: it holds everything the wide view can show in
// any window between 0.8 and 2.4 times as wide as tall. See RoomShell and its styles.
const MASTER_FOV = THREE.MathUtils.radToDeg(2 * Math.atan(0.564));
const MASTER_SIZE = [2400, 2000];
// The upright picture for phones, which never get the 3D room: the wide view's upright version.
const TALL_SIZE = [1080, 2340];

type Close = { position: THREE.Vector3; target: THREE.Vector3; up: THREE.Vector3; fov: number; quad: THREE.Vector3[] | null; width: number; height: number };
type Leg = { position: THREE.CatmullRomCurve3; along: number[]; turn: number[]; tilt: number[]; reach: number[]; fov: number[]; shift: number[] };

// What the two development tools (and the browser's console, as window.__room) are handed.
export type DevApi = {
  room: ReturnType<typeof buildRoom>;
  camera: THREE.PerspectiveCamera;
  canvas: HTMLCanvasElement;
  renderer: THREE.WebGLRenderer;
  ROUTE: Route;
  routeAt: (p: number, out: { position: THREE.Vector3; target: THREE.Vector3; fov: number }) => unknown;
  closes: Record<CloseLook, Close>;
  poseCamera: (cam: THREE.PerspectiveCamera, p: number, z: number) => void;
  calm: () => boolean;
  elements: RoomElements;
  state: () => { p: number; goal: number; stop: number; lap: number; held: number | null; open: OpenId | null; stack: OpenId[]; window: DeskWindow | null; near: CloseLook | null; onScreen: boolean; hover: TargetId | null; zoom: number; covered: boolean; walking: boolean; light: Light; tall: boolean; pictures: number; wanted: number; tweening: boolean; locked: boolean; lean: { turn: number; tilt: number } };
  goToStop: (index: number) => void;
  open: (id: OpenId, window?: DeskWindow) => void;
  close: () => void;
  recentre: (atOnce?: boolean) => number;
  yOf: (p: number) => number;
  readScroll: () => number;
  sleepNow: () => void;
  views: View[];
};

// What a room has made so far, so that one which fails half way can be taken down again.
type Made = {
  off?: AbortController; canvas?: HTMLCanvasElement; renderer?: THREE.WebGLRenderer; watcher?: ResizeObserver | null;
  room?: { dispose: () => void }; finish?: { dispose: () => void };
};

// Lets go of the graphics card. (A context that is already lost cannot be lost again, and
// three.js warns when asked to.)
function release(renderer: THREE.WebGLRenderer) {
  renderer.dispose();
  if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
}

export function startRoom(options: RoomOptions): RoomHandle {
  const made: Made = {};
  try {
    return begin(options, made);
  } catch (error) {
    // Building failed part way: nothing came back to dispose of, so undo what was made here.
    made.off?.abort();
    made.watcher?.disconnect();
    try { made.room?.dispose(); } catch { /* it is going anyway */ }
    try { made.finish?.dispose(); } catch { /* it is going anyway */ }
    try { if (made.renderer) release(made.renderer); } catch { /* it is going anyway */ }
    made.canvas?.remove();
    const { root, track } = options.elements;
    track.style.height = '';
    for (const key of ['still', 'ui', 'calm', 'locked', 'debug']) delete root.dataset[key];
    try { history.scrollRestoration = 'auto'; } catch { /* not ours to insist on */ }
    throw error;
  }
}

function begin(options: RoomOptions, made: Made): RoomHandle {
  const { elements, params, words, route: ROUTE, onState, onFail, dev } = options;
  const { root, mount, track, fader, poster, desk, journal, shelf, frame: frameEl, films: filmsEl, panel, readout } = elements;
  const off = new AbortController();
  made.off = off;
  const signal = off.signal;
  let disposed = false;

  // ---- the address ----------------------------------------------------------------------------

  // panel=1: one fixed view in a box on one of the site's pages (components/room3d/PanelRoom.tsx).
  // The camera stays where the address puts it and the room takes no keys, wheel, touch or
  // address, exactly as with still=1; but it is alive: things move and the view leans to the mouse.
  const boxed = params.get('panel') === '1';
  const still = boxed || params.get('still') === '1';
  const frozen = still && !boxed; // nothing moves at all
  // The box shows the part of the view its still picture shows, so the one can fade into the other:
  // the picture's shape (`ratio`), and which part of its width is kept (`keep`, 0 to 1, as CSS's
  // object-position has it).
  const cropRatio = Number(params.get('ratio')) || 1.6, cropKeep = clamp01(Number(params.get('keep') ?? 0.5));
  const testing = dev && params.get('test') === '1';
  const checking = dev && params.get('check') === '1';
  const master = still && params.get('master') === '1';
  // Development only: the camera stood somewhere of its own, as from=x,y,z,lookX,lookY,lookZ,fov.
  // The Camera app's picture of the room, seen from the monitor, was taken this way.
  const spy = dev && params.has('from') ? (params.get('from') || '').split(',').map(Number) : null;
  const keep = params.get('keep') === '1';
  const bare = params.get('bare') === '1';
  const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
  const calmQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const calmAsked = params.get('calm') === '1';
  const calm = () => calmAsked || calmQuery.matches;
  const askedLight = params.get('light') ?? lightChoice(); // the address, or what the visitor chose before
  const lightFromAddress = askedLight === 'day' || askedLight === 'evening';
  let light: Light = lightFromAddress ? (askedLight as Light) : (darkQuery.matches ? 'evening' : 'day');
  const openParam = params.get('open');
  const hashAsks = parseHash(options.hash);
  let askedOpen: OpenId | null = null, askedWindow: DeskWindow | null = null;
  if (openParam === 'about' || openParam === 'projects') { askedOpen = 'desk'; askedWindow = openParam; }
  else if (openParam && openInfo(openParam) && options.known(openParam)) askedOpen = openParam;
  else if (params.get('step') === 'journal') askedOpen = 'journal';
  else if (hashAsks.open && options.known(hashAsks.open)) { askedOpen = hashAsks.open; askedWindow = hashAsks.window ?? null; }
  const askedP = askedOpen ? openInfo(askedOpen)!.stop / LEGS : params.has('p') ? parseFloat(params.get('p') || '')
    : params.has('stop') ? parseFloat(params.get('stop') || '') / LEGS : hashAsks.stop > 0 ? hashAsks.stop / LEGS : NaN;
  const hasP = Number.isFinite(askedP);
  const glowing = params.get('glow') !== '0' && (!still || params.get('ui') === '1');
  const askedQuality = params.get('quality');
  const touch = window.matchMedia('(pointer: coarse)').matches;
  const quality = askedQuality === 'high' || askedQuality === 'low' ? askedQuality : (touch ? 'low' : 'high');

  root.dataset.still = String(still);
  root.dataset.ui = String(params.get('ui') === '1');
  root.dataset.calm = String(calm());
  root.dataset.debug = String(params.get('debug') === '1');

  // ---- the room -------------------------------------------------------------------------------

  // The canvas is made here, not by React: a canvas whose graphics context has been thrown
  // away cannot get a new one, and React mounts twice in development.
  const canvas = document.createElement('canvas');
  canvas.tabIndex = -1;
  canvas.setAttribute('aria-hidden', 'true');
  mount.append(canvas);
  made.canvas = canvas;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  made.renderer = renderer;
  // A phone's screen has three pixels to the point: half of them more than pays for itself there.
  let sharpnessCap = quality === 'low' ? 1.5 : 2;
  const sharpness = () => Math.min(window.devicePixelRatio || 1, sharpnessCap);
  renderer.setPixelRatio(sharpness());
  renderer.info.autoReset = false;
  setupRenderer(renderer);
  if (dev) console.log('three revision ' + THREE.REVISION + ', quality ' + quality);
  const built = performance.now();
  let wanted = 3; // frames still to draw; the page only draws when something changed
  const views: View[] = [options.wideView, ...options.stops];
  const room = buildRoom({
    light, still: frozen, quality, content: words, views, kitchen: !!spy,
    onChange: () => { wanted = Math.max(wanted, 3); },
    onPictureError: (name, src) => console.warn('picture "' + name + '" could not be loaded from ' + src + '; its drawing is shown instead'),
  });
  made.room = room;
  if (dev) console.log('room built in ' + Math.round(performance.now() - built) + ' ms');
  // How the room ran on this device, told once a visit (lib/analytics.ts): when the visitor
  // leaves it, when it gives up, or after a minute. Only numbers this file has anyway.
  const reading = { buildMs: performance.now() - built, firstPictureMs: 0, frameMs: 0, lowered: 0, told: still || testing || checking };
  function tellReading(gaveUp: string | null) {
    if (reading.told || (!gaveUp && pictures === 0)) return;
    reading.told = true;
    count('room_reading', roomReading({
      quality, sharpness: sharpness(), lowered: reading.lowered, buildMs: reading.buildMs, firstPictureMs: reading.firstPictureMs, frameMs: reading.frameMs, gaveUp,
      width: window.innerWidth, height: window.innerHeight, touch: window.matchMedia('(pointer: coarse)').matches,
    }), true);
  }
  const finish = createFinish(renderer, quality === 'low' ? { samples: 2, glowLevels: 3 } : { samples: 4, glowLevels: 5 });
  made.finish = finish;
  const camera = new THREE.PerspectiveCamera(30, 1.6, 0.1, 400);

  // Each stop's anchor in lib/studioHotspots.ts is a point on its object. The room works out its
  // own; if the furniture is ever moved, this says so.
  if (dev) {
    for (const stop of options.stops) {
      const own = room.handles.anchors[stop.id];
      if (Math.hypot(own[0] - stop.anchor[0], own[1] - stop.anchor[1], own[2] - stop.anchor[2]) > 0.005) {
        console.warn('the ' + stop.id + ' anchor is ' + JSON.stringify(stop.anchor) + ' in lib/studioHotspots.ts, but the room has that object at ' + JSON.stringify(own.map((n) => +n.toFixed(4))));
      }
    }
  }

  // ---- the path -------------------------------------------------------------------------------

  let tall = false;          // an upright window uses the portrait stops and the `tall` via points
  let curves: Leg[] = [];    // one per leg: curves through stop, via points, stop
  const scratch = new THREE.Vector3();

  function stopView(index: number): View {
    const view = views[index];
    return tall && view.portrait ? view.portrait : view;
  }

  // One leg: a curve for the camera's place, walked by distance so the pace is even, and, at
  // each of its points (stop, via points, stop), which way the camera looks there (as a turn
  // round and a tilt), how far away the thing it looks at is, and the lens. `along` is how far
  // along the curve each point lies, 0 to 1. Turning by angle, not by a second curve for the
  // looked-at point, is what keeps the look from swinging ahead of the walk.
  function buildCurves() {
    const vias = tall ? ROUTE.tall : ROUTE.wide;
    curves = [];
    const offset = new THREE.Vector3();
    for (let leg = 0; leg < LEGS; leg++) {
      const points: RoomView[] = [stopView(leg), ...vias[leg], stopView((leg + 1) % LEGS)]; // the last leg ends where the first began
      const position = new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(...q.position)), false, 'centripetal');
      const PER = 120;
      position.arcLengthDivisions = PER * (points.length - 1);
      const lengths = position.getLengths();
      const total = lengths[lengths.length - 1] || 1;
      const along = points.map((q, k) => lengths[k * PER] / total);
      const turn: number[] = [], tilt: number[] = [], reach: number[] = [], fov: number[] = [], shift: number[] = [];
      points.forEach((q, k) => {
        offset.set(q.target[0] - q.position[0], q.target[1] - q.position[1], q.target[2] - q.position[2]);
        const d = offset.length();
        let a = Math.atan2(offset.x, offset.z);
        // Always the short way round from the point before.
        if (k > 0) while (a - turn[k - 1] > Math.PI) a -= 2 * Math.PI;
        if (k > 0) while (a - turn[k - 1] < -Math.PI) a += 2 * Math.PI;
        turn.push(a); tilt.push(Math.asin(offset.y / d)); reach.push(d); fov.push(q.fov); shift.push(q.shift ?? 0);
      });
      curves.push({ position, along, turn, tilt, reach, fov, shift });
    }
  }

  type Pose = { position: THREE.Vector3; target: THREE.Vector3; fov: number; shift?: number };
  // Where the camera is for a place p. Each sixth of a lap is one leg; inside a leg the camera rests, eases away, passes the via points and eases into the next stop.
  function routeAt(p: number, out: Pose): Pose {
    const { leg, local } = legOf(p);
    const e = legEase(local, leg, ROUTE);
    const c = curves[leg];
    c.position.getPointAt(e, out.position);
    const turn = through1(c.along, c.turn, e), tilt = through1(c.along, c.tilt, e), reach = through1(c.along, c.reach, e);
    out.target.set(Math.sin(turn) * Math.cos(tilt), Math.sin(tilt), Math.cos(turn) * Math.cos(tilt)).multiplyScalar(reach).add(out.position);
    out.fov = through1(c.along, c.fov, e);
    out.shift = through1(c.along, c.shift, e);
    return out;
  }

  // The close looks: straight at the monitor, straight down at the notebook, at the shelf with
  // the photobooks, and at the projector's picture. The monitor's and the picture's cover the
  // window; the notebook's and the shelf's fit into it. The notebook's has the four corners (in the
  // room) the page's own element is laid over, and the size that element is laid out at.
  const UP = new THREE.Vector3(0, 1, 0);
  const newClose = (): Close => ({ position: new THREE.Vector3(), target: new THREE.Vector3(), up: UP.clone(), fov: 40, quad: null, width: 800, height: 450 });
  const closes: Record<CloseLook, Close> = { screen: newClose(), journal: newClose(), shelf: newClose(), projection: newClose(), frame: newClose() };
  let close = closes.screen; // the one in use (it stays while the camera pulls back)

  // Points one straight at a rectangle of the room, given its corners (top left, top right, bottom
  // right, bottom left) and how much of the room's height the picture then shows.
  function aimAt(c: Close, corners: Triple[], normal: THREE.Vector3, fov: number, shows: (w: number, h: number) => number) {
    const quad = corners.map((corner) => new THREE.Vector3(...corner));
    const w = quad[0].distanceTo(quad[1]), h = quad[0].distanceTo(quad[3]), tallness = shows(w, h);
    c.target.set(0, 0, 0);
    for (const corner of quad) c.target.addScaledVector(corner, 0.25);
    c.position.copy(c.target).addScaledVector(normal, tallness / 2 / Math.tan(THREE.MathUtils.degToRad(fov) / 2));
    c.fov = fov;
    return { quad, w, h, tallness };
  }

  // What the bars leave free for a page laid over the picture: the strips at the top and the foot of
  // a narrow window, the rail at the left of a wide one (room3d.module.css).
  const pageRoom = (width: number) => (width < 900 ? { left: 0, top: 104, bottom: 66 } : { left: 244, top: 40, bottom: 40 });

  // One frame on the gallery wall, square on. It stands in the middle of what the bars, its label (beside
  // it, or under it in a narrow window) and the arrows leave free, with some wall round it.
  const gallery = room.handles.gallery, frameIds = gallery.map((f) => f.id);
  const frameOf = (id: OpenId | null | undefined) => (id?.startsWith('photos/') ? id.slice('photos/'.length) : null);
  const LABEL = { width: 260, gap: 28, line: 21 };
  function labelHeight({ title, caption, place, year }: Hung) { // about as high as it will be, for a narrow window
    if (!title && !caption && !place && !year) return 0;
    return 28 + LABEL.line * ((title ? 1.3 : 0) + Math.ceil((caption?.length ?? 0) / 40) + (place || year ? 1.2 : 0));
  }
  function aimFrame(id: string, c: { position: THREE.Vector3; target: THREE.Vector3 }) {
    const corners = gallery.find((f) => f.id === id)?.corners, words = options.words.gallery?.find((f) => f.id === id);
    if (!corners || !words) return;
    const W = canvas.clientWidth || window.innerWidth, H = canvas.clientHeight || window.innerHeight, { fov, nearest, farthest } = ROUTE.frame;
    const narrow = W < 900, label = labelHeight(words);
    const x0 = narrow ? 16 : pageRoom(W).left + 32, x1 = W - (narrow ? 16 : 32 + (label ? LABEL.width + LABEL.gap : 0));
    const y0 = narrow ? pageRoom(W).top : 40, y1 = Math.min(H, window.innerHeight) - (narrow ? 146 : 96) - (narrow ? Math.min(label, H * 0.3) : 0);
    const w = corners[1][2] - corners[0][2], h = corners[0][1] - corners[3][1], half = Math.tan(THREE.MathUtils.degToRad(fov) / 2);
    const most = Math.min((x1 - x0) * 0.94 / w, (y1 - y0) * 0.94 / h); // pixels to the metre
    const shows = Math.min(farthest * 2 * half, Math.max(nearest, H / most)), metre = shows / H;
    c.target.set(corners[0][0], (corners[0][1] + corners[3][1]) / 2 + ((y0 + y1) / 2 - H / 2) * metre, (corners[0][2] + corners[1][2]) / 2 - ((x0 + x1) / 2 - W / 2) * metre);
    c.position.copy(c.target); c.position.x -= shows / 2 / half;
  }
  // The walk from one frame to the next: sideways along the wall, stepping back a little on the way.
  type Spot = { position: THREE.Vector3; target: THREE.Vector3 };
  const newSpot = (): Spot => ({ position: new THREE.Vector3(), target: new THREE.Vector3() });
  let walk: { from: Spot; to: Spot; t: number; back: number } | null = null;
  function goToFrame(id: string) {
    const c = closes.frame;
    room.showPhoto(id);
    c.fov = ROUTE.frame.fov;
    walk = null;
    if (still || zoom === 0 || close !== c) return aimFrame(id, c);
    if (calm()) return cut(() => aimFrame(id, c));
    const from = newSpot(), to = newSpot();
    from.position.copy(c.position); from.target.copy(c.target);
    aimFrame(id, to);
    walk = { from, to, t: 0, back: Math.min(0.6, from.target.distanceTo(to.target) * 0.3) };
  }
  function stepWalk(dt: number) {
    if (!walk) return false;
    walk.t = Math.min(1, walk.t + dt / ROUTE.frame.seconds);
    const e = smooth(walk.t), { from, to, back } = walk, c = closes.frame;
    c.target.lerpVectors(from.target, to.target, e);
    c.position.lerpVectors(from.position, to.position, e);
    c.position.x = Math.max(-1.6, c.position.x - Math.sin(Math.PI * e) * back);
    if (walk.t === 1) walk = null;
    cameraMoved = true;
    return true;
  }
  function stepFrame(way: number) {
    const now = frameOf(opened);
    if (now && frameIds.length > 1) open('photos/' + nextId(frameIds, now, way));
  }

  // The shelf with its books in a row: brings a book to the front, by name or the next one along.
  const inRow = () => opened === 'shelf' && room.handles.photobooks.inRow;
  function bringBook(slug: string) { room.bookInFront(slug, { instant: calm() }); wanted = Math.max(wanted, 2); say(); }
  function stepBook(way: number) {
    const slugs = room.handles.photobooks.books.map((b) => b.slug), next = slugs[slugs.indexOf(room.bookInFront() ?? '') + way];
    if (next) bringBook(next);
  }

  function buildClose() {
    const height = canvas.clientHeight || window.innerHeight, shape = tall ? 'tall' : 'wide', { aspect } = camera;
    const cover = (w: number, h: number) => coverHeight(w, h, aspect);
    const { screen, projector, photobooks, notebook } = room.handles;
    aimAt(closes.screen, screen.corners, new THREE.Vector3(...screen.normal), ROUTE.close[shape].fov, cover);
    aimAt(closes.projection, projector.corners, new THREE.Vector3(-1, 0, 0), ROUTE.films.fov, cover);
    walk = null;
    const hung = frameOf(opened) ?? frameIds[0];
    if (hung) { closes.frame.fov = ROUTE.frame.fov; aimFrame(hung, closes.frame); }
    const bay = ROUTE.shelf[shape];
    aimAt(closes.shelf, photobooks.corners, new THREE.Vector3(...photobooks.normal), bay.fov, (w, h) => fitHeight(w, h, aspect, bay.fill));
    {
      const set = ROUTE.journal[shape], c = closes.journal;
      const [tl, tr, , bl] = notebook.corners.map((corner) => new THREE.Vector3(...corner));
      const down = bl.clone().sub(tl), normal = tr.clone().sub(tl).cross(down).normalize();
      if (normal.y < 0) normal.negate();
      // Beside the rail, not under it: the notebook is fitted to what the rail leaves free, and stands in the middle of that.
      const wide = canvas.clientWidth || window.innerWidth, single = onePage(window.innerWidth, window.innerHeight), rail = single ? 0 : pageRoom(wide).left;
      const { quad, w, h, tallness } = aimAt(c, notebook.corners, normal, set.fov, (w, h) => fitHeight(w, h, aspect * (1 - rail / wide), set.fill));
      const aside = tr.clone().sub(tl).setLength(rail / 2 * tallness / height);
      c.target.sub(aside); c.position.sub(aside);
      c.up.copy(down).negate().normalize(); // the top of the page is "up" in the picture
      if (single) {
        // A phone, or a narrow window: the pages are too small to read on, so one page takes most
        // of the window, between the bars (or beside the rail, where the window is wide enough for it).
        const { left, top, bottom } = pageRoom(wide);
        c.quad = null;
        c.width = Math.round(Math.min(720, (wide - left) * 0.92));
        c.height = Math.round(Math.min(window.innerHeight, height) - top - bottom);
      } else {
        // Laid out at the size it has in the close view, so its text is sharp there.
        c.quad = quad;
        c.width = Math.round(w * height / tallness);
        c.height = Math.round(h * height / tallness);
      }
    }
  }

  // ---- state ----------------------------------------------------------------------------------

  let pGoal = 0;       // where on the route the camera should be. It runs on without end: 1 is the next lap
  let pShown = 0;      // where it is: follows pGoal with a little smoothing
  let lapsMoved = 0;   // whole laps the page has quietly been moved back by, so the lap still counts on
  let stack: OpenId[] = [];          // what is open, the outermost first; Back closes the last
  let opened: OpenId | null = null;  // that last one
  let deskWindow: DeskWindow | null = null;
  let hover: TargetId | null = null;
  let vShown = 0;      // how fast pShown is moving, in p a second
  let zoom = 0;        // 0 at the stop's distance, 1 at the close look
  let onScreen = false;
  let lockUntil = 0;   // a moment after a window closes, scrolling is still swallowed
  let cameraMoved = true, overlayAsked = true, focusAsked = false;
  let focusTarget: TargetId | null = null; // the button that gets the keyboard once its object shows
  let focusBook: string | null = null;     // the same for a photobook's button at the shelf
  let chosen: TargetId | null = null;      // the thing chosen last: closing gives the keyboard back to it
  let pictures = 0;
  const at: Pose = { position: new THREE.Vector3(), target: new THREE.Vector3(), fov: 30 };
  const lean = { turn: 0, tilt: 0 };
  const mouse = { x: 0, y: 0, over: false };

  const closeStop = (id: OpenId) => openInfo(id)?.stop ?? 0;
  // Is the camera standing at a stop (anywhere in that stop's rest)?
  const atStop = (index: number) => legsFrom(pShown, index) < ROUTE.rest - 0.02;
  const goalAtStop = (index: number) => legsFrom(pGoal, index) < ROUTE.rest - 0.02;
  // The close look the camera is in, or on its way in or out of.
  const lookNow = () => (zoom > 0 ? (Object.keys(closes) as CloseLook[]).find((name) => closes[name] === close)! : null);
  // Nothing of the room is in sight: the computer or the projector's picture fills the window.
  // (Not before the first pictures: the page waits for them.)
  const covered = () => !bare && !still && pictures > 2 && zoom === 1 && (opened === 'desk' || opened === 'films');
  // For a moment after something closes, the keys and the wheel still move nothing.
  const locked = () => opened !== null || performance.now() < lockUntil;
  // Which stop the camera is at (or near enough to call it), or -1 on the way between two.
  const stopNow = () => stopNear(pShown, ROUTE.rest);

  const said: Partial<RoomState> = {};
  function say() {
    const next: RoomState = {
      stop: stopNow(), lap: lapOf(pShown + 0.5 / LEGS) + lapsMoved, open: opened, depth: stack.length, window: opened === 'desk' ? deskWindow : null, near: lookNow(), onScreen, light, hover, front: room.bookInFront(),
      away: legsFrom(pShown, 0) > 0.15, top: legsFrom(pShown, 0) < 0.06 && legsFrom(pGoal, 0) < 0.06 && !opened, ready: pictures > 0,
    };
    let changed = false;
    for (const key of Object.keys(next) as (keyof RoomState)[]) if (said[key] !== next[key]) changed = true;
    if (!changed) return;
    const stopChanged = said.stop !== next.stop || said.open !== next.open || said.window !== next.window;
    Object.assign(said, next);
    onState(next);
    if (stopChanged) noteAddress(next);
    syncGlow();
  }

  // Passing a stop puts its section in the address, without adding an entry to the history.
  let lastHash: string | null = null;
  function noteAddress(state: RoomState) {
    if (still || checking || ignorePop > 0 || (state.stop < 0 && !state.open)) return; // (while the history steps back, the address is not ours yet)
    // (With something open the address is that thing's, also while the camera is on its way to it.)
    const hash = hashOf(state.stop, state.open, state.window);
    if (hash === lastHash) return;
    lastHash = hash;
    if ((location.hash.replace(/^#/, '') || '') === hash) return;
    keepRouterState();
    try { history.replaceState(history.state, '', location.pathname + location.search + (hash ? '#' + hash : '')); } catch { /* the address is a nicety */ }
  }

  // Draws the horizon `shift` of the picture's height above its middle while the camera stays
  // level, as an architecture photographer's lens does. Call it after updateProjectionMatrix.
  function shiftLens(cam: THREE.PerspectiveCamera, shift: number) {
    if (!shift) return;
    cam.projectionMatrix.elements[9] -= 2 * shift;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  }

  // Puts a camera where the route has it for scroll position p, moved `z` of the way (0 to 1)
  // towards a close look, and leaned a little toward the mouse.
  function poseCamera(cam: THREE.PerspectiveCamera, p: number, z: number, to: Close = close, leanBy: { turn: number; tilt: number } | null = null) {
    routeAt(p, at);
    let fov = at.fov, shift = at.shift ?? 0;
    // On wide windows a little narrower than the design, widen the lens so the sides are kept.
    if (!tall) fov = widenFov(fov, cam.aspect);
    if (master) fov = MASTER_FOV;
    cam.up.set(0, 1, 0); // never rolls, except to square up with the notebook's page
    if (z > 0) {
      const e = smooth(z);
      // The camera covers most of the way early, so the screen grows at an even pace instead of
      // rushing at the end.
      const ratio = clamp01(to.position.distanceTo(to.target) / Math.max(0.01, at.position.distanceTo(to.target)));
      const g = ratio > 0.98 ? e : (1 - Math.pow(ratio, e)) / (1 - ratio);
      at.position.lerp(to.position, g);
      // To the monitor the look turns ahead of the walk, so the lean in does not push it out at the side.
      at.target.lerp(to.target, to === closes.screen ? smooth(clamp01(z * ROUTE.close.turn)) : e);
      fov += (to.fov - fov) * e;
      shift *= 1 - e;
      cam.up.lerp(to.up, e).normalize();
    }
    cam.fov = fov;
    cam.position.copy(at.position);
    cam.lookAt(at.target);
    if (leanBy && (leanBy.turn !== 0 || leanBy.tilt !== 0)) {
      cam.rotateOnWorldAxis(UP, -THREE.MathUtils.degToRad(leanBy.turn));
      cam.rotateX(THREE.MathUtils.degToRad(leanBy.tilt));
    }
    cam.updateProjectionMatrix();
    shiftLens(cam, shift);
    cam.updateMatrixWorld();
  }

  function placeCamera() {
    poseCamera(camera, pShown, zoom, close, lean);
    cameraMoved = false;
    overlayAsked = true;
    wanted = Math.max(wanted, 2);
  }

  // ---- scrolling ------------------------------------------------------------------------------

  // The page is tall only so it can be scrolled. Its height is set in pixels from the picture's
  // own height, once per real change of size, so a phone's address bar sliding away (which
  // changes the window's height, not the picture's) moves nothing.
  let scrollMap: Track = layoutTrack(window.innerHeight, ROUTE.screens.wide);
  function layTrack() {
    const height = canvas.clientHeight || window.innerHeight;
    scrollMap = layoutTrack(height, tall ? ROUTE.screens.tall : ROUTE.screens.wide);
    track.style.height = (height + loopHeight(scrollMap, ROUTE.laps)) + 'px';
  }
  const yOf = (p: number) => yOfLoop(scrollMap, p, ROUTE.laps);
  const readScroll = () => progressOfLoopY(scrollMap, window.scrollY, ROUTE.laps);

  // The page's scroll position and pGoal always mean the same place. `ownY` is the position this
  // file last wrote, so that a move made by anything else (a finger, a script, a screen reader)
  // can be told apart, and so that whole pixels never round pGoal.
  let ownY = 0;
  let wheel: Wheel = wheelAt(0, -1e9);
  let lastWheel = -1e9; // when the last wheel event came
  let fingers = 0;
  // Once another page of the site has taken the room's place, the scrolling is that page's: the room
  // may still run for a moment, and would push it down.
  const holdScroll = () => { if (track.isConnected) window.scrollTo(0, ownY); };
  function setGoal(p: number) {
    pGoal = p;
    ownY = yOf(p);
    holdScroll();
  }

  type Tween = { from: number; to: number; start: number; duration: number }; // places on the route
  let tween: Tween | null = null; // a glide the page is doing itself, for a key or a link
  let tweenPush: Wheel | null = null; // what the wheel has pushed against that glide
  // The scroll position is read once a frame (see frame), not in the scroll event: the two can
  // fall in either order, and reading it there keeps the camera exactly one frame behind at most.
  function followScroll(now: number) {
    const y = window.scrollY, before = pGoal;
    if (!track.isConnected || tween || Math.abs(y - ownY) < 1.5) return;
    // What is left of a flick, after the finger let go: the page stays where the room put it.
    if (fingers === 0 && now < pinUntil) { holdScroll(); return; }
    if (opened) { holdScroll(); return; } // with something open the page behind it stays put
    ownY = y;
    pGoal = readScroll();
    // From here the same rule as for the wheel: left standing, it goes on to a stop.
    wheel = wheelAt(pGoal, now, Math.sign(pGoal - before) || wheel.way);
    leaveTarget();
    woke();
  }

  // A finger lets go: the room goes to a stop at once, the one ahead, or the one it has barely
  // left. The flick's own glide is not waited for, and for a while after arriving it moves nothing,
  // so one swipe ends at one stop.
  let pinUntil = 0;
  function letGo(now: number) {
    if (still || opened || tween) return;
    followScroll(now);
    const x = pGoal * LEGS, near = Math.round(x), way = wheel.way;
    const to = Math.abs(x - near) <= 0.08 || !way ? near : way > 0 ? Math.ceil(x) : Math.floor(x);
    goToPlace(to / LEGS);
    const glide = tween as Tween | null; // goToPlace may have started one
    pinUntil = (glide ? glide.start + glide.duration : now) + 700;
  }

  // Once a frame: a place left standing between stops goes on to one (not under a finger).
  function settle(now: number) {
    if (tween) return;
    if (fingers > 0) { if (wheel.held === null) wheel = { ...wheel, last: now }; return; }
    const next = wheelIdle(wheel, now);
    if (next === wheel) return;
    const moved = next.p !== wheel.p;
    wheel = next;
    if (moved) { setGoal(next.p); woke(); }
  }

  // While the camera rests far from the page's middle, the page is moved back by whole laps. The
  // place in the lap is the same, so the picture is too. Returns how many laps it moved by.
  function recentre(atOnce = false) {
    if (still || tween || fingers > 0 || pGoal !== pShown || vShown !== 0) return 0;
    const laps = atOnce ? lapOf(pGoal) : recentreBy(pGoal, ROUTE.recentreAfter);
    if (!laps) return 0;
    // Counted in whole legs where it stands at a stop, so no rounding creeps in lap after lap.
    const back = (p: number) => { const x = p * LEGS, near = Math.round(x); return Math.abs(x - near) < 1e-6 ? (near - laps * LEGS) / LEGS : p - laps; };
    lapsMoved += laps;
    pShown = back(pShown);
    wheel = { ...wheel, p: back(wheel.p), held: wheel.held === null ? null : wheel.held - laps * LEGS, from: wheel.from === null ? null : wheel.from - laps * LEGS };
    setGoal(pShown);
    return laps;
  }

  // Goes to a stop: the nearest copy of it, so from the projector the wide view is one leg ahead.
  // One leg away or less, the place glides there, so the camera takes the same path it would
  // under a finger. Further than that, the picture cross-fades to the stop: racing through two
  // or more legs would whip the room past.
  function goToStop(index: number, { keepOpen = false } = {}) {
    goToPlace(nearestCopy(pGoal, index), keepOpen);
  }
  function goToPlace(p: number, keepOpen = false) {
    if (!keepOpen && opened) closeLevels(Infinity, { focus: false });
    leaveTarget(p);
    if (still) { pGoal = pShown = p; cameraMoved = true; return; }
    wheel = wheelAt(p, lastWheel);
    tweenPush = null;
    if (calm()) { tween = null; setGoal(p); return; }
    const legs = Math.abs(p - pGoal) * LEGS;
    if (legs < 0.004 && Math.abs(p - pShown) * LEGS < 0.004) { tween = null; setGoal(p); return; }
    if (isJump(pGoal, p, ROUTE) || isJump(pShown, p, ROUTE)) {
      tween = null;
      setGoal(p);
      cut(() => { pShown = p; vShown = 0; if (!opened) zoom = 0; });
      return;
    }
    tween = { from: pGoal, to: p, start: performance.now(), duration: 900 + 1600 * legs };
  }

  // A scroll key: one stop on, or one back.
  function step(direction: number) {
    const from = tween ? tween.to : pGoal;
    goToPlace(stepFrom(from, direction) / LEGS);
  }

  function stepTween(now: number) {
    if (!tween) return false;
    const t = clamp01((now - tween.start) / tween.duration);
    const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    setGoal(t >= 1 ? tween.to : tween.from + (tween.to - tween.from) * e);
    if (t >= 1) { wheel = wheelArrive(tween.to, tweenPush, lastWheel); tween = null; tweenPush = null; }
    return true;
  }

  let lastCut = -1e9;
  function stepScroll(dt: number, now: number) {
    if (calm()) {
      // No gliding: the picture is always one of the stops, the nearest to the scroll position.
      const stop = calmStop(pGoal) / LEGS;
      if (stop !== pShown) cut(() => { pShown = stop; vShown = 0; });
      return false;
    }
    if (pGoal === pShown && vShown === 0) return false;
    // The scroll position has run far ahead (End, Home, a hard flick): cross-fade, do not race.
    if (isJump(pShown, pGoal, ROUTE) && !tween && now - lastCut > 700) {
      cut(() => { pShown = pGoal; vShown = 0; });
      return true;
    }
    const next = springStep({ p: pShown, v: vShown }, pGoal, dt, ROUTE);
    pShown = next.p; vShown = next.v;
    cameraMoved = true;
    return true;
  }

  function stepZoom(dt: number) {
    // A thing can only be open at its own stop. If the camera has been taken somewhere else
    // with one open (whatever the cause), close it, so the page is never left locked on nothing.
    if (opened && !tween && !atStop(closeStop(opened)) && !goalAtStop(closeStop(opened))) closeLevels(Infinity, { focus: false });
    const look = opened && atStop(closeStop(opened)) ? lookOf(stack) : null;
    if (look === 'projection') stepProjector();
    const goal = look && (look !== 'projection' || filmsReady()) ? 1 : 0;
    if (zoom === goal) return false;
    if (calm()) { cut(() => { zoom = goal; }); return false; }
    const step = dt / (close === closes.projection ? ROUTE.films.seconds : ROUTE.close.seconds);
    zoom = goal > zoom ? Math.min(goal, zoom + step) : Math.max(goal, zoom - step);
    cameraMoved = true;
    return true;
  }

  // The projector's sequence: the room turns to evening, the start-up plays on the wall, and only
  // then does the camera go in until the picture fills the window. `lightBefore` is the light to
  // go back to: null when the visitor chose the evening, or has touched the light since.
  let projecting = false, lightBefore: Light | null = null;
  function stepProjector() {
    if (projecting) return;
    projecting = true;
    lightBefore = light === 'evening' ? null : light;
    if (lightBefore) changeLight('evening', calm());
    if (calm()) room.projector.skip(); else room.projector.play();
    woke();
  }
  const filmsReady = () => projecting && room.projector.progress() === 1;
  function endProjector() {
    if (!projecting) return;
    projecting = false;
    if (calm()) room.projector.rest(); else room.projector.off(); // it goes out as the camera draws back
    woke();
    if (lightBefore) changeLight(lightBefore, calm());
    lightBefore = null;
  }

  // At the computer, the mouse on the monitor's glass means the room's own arrow is the pointer.
  // The camera does not move for it: only a click goes in.
  function watchGlass() {
    const here = !opened && zoom === 0 && !tween && pGoal === pShown && legsFrom(pShown, 1) < 1e-6;
    const on = here && mouse.over && !!room.screenAt(mouse, camera);
    if (on === onScreen) return;
    onScreen = on;
    if (!on) room.pressPointer(false);
    styleCursor();
    say();
  }

  // At a stop, with nothing open, the view leans a few degrees toward the mouse and settles
  // back. Never at the wide view, nor at the computer, whose screen must hold still under the mouse.
  function stepLean(dt: number) {
    const x = pShown * LEGS, index = Math.round(x);
    const at = ((index % LEGS) + LEGS) % LEGS;
    const may = mouse.over && !calm() && !opened && zoom === 0 && !tween && at > 1 && Math.abs(x - index) < 0.01 && pGoal === pShown;
    const goal = may ? leanOffset(mouse, ROUTE.lean) : { turn: 0, tilt: 0 };
    if (lean.turn === goal.turn && lean.tilt === goal.tilt) return false;
    const k = 1 - Math.exp(-dt * 5);
    lean.turn += (goal.turn - lean.turn) * k;
    lean.tilt += (goal.tilt - lean.tilt) * k;
    if (Math.abs(goal.turn - lean.turn) < 0.003 && Math.abs(goal.tilt - lean.tilt) < 0.003) { lean.turn = goal.turn; lean.tilt = goal.tilt; }
    cameraMoved = true;
    return true;
  }

  // Reduced motion and long jumps: instead of gliding, the old picture is laid over the new
  // one and faded out.
  let fadeIn = 0, grainSeed = 0;
  function cut(change: () => void) {
    if (pictures > 0 && !still) {
      try {
        // Draw the old picture once more and copy it in the same breath, while the canvas still holds it.
        finish.render(room.scene, camera, room.look, grainSeed);
        fader.width = Math.max(2, canvas.width >> 1); fader.height = Math.max(2, canvas.height >> 1);
        fader.getContext('2d')!.drawImage(canvas, 0, 0, fader.width, fader.height);
        fader.style.transition = 'none';
        fader.style.opacity = '1';
        fadeIn = 2;
        lastCut = performance.now();
      } catch { /* a plain cut is fine too */ }
    }
    change();
    cameraMoved = true;
  }

  // ---- opening and closing -----------------------------------------------------------------------

  // Each open thing adds one entry to the browser's history, with its own address, so Back closes
  // one at a time. Closing it any other way takes its entry away again. Every entry remembers
  // what is open there, so Back and Forward can put it right.
  let entries: OpenId[] = []; // the open things the history holds an entry for
  let ignorePop = 0;          // steps back this file has asked for and not yet heard of
  // Next.js marks each entry of the history as its own, and loads the page anew when Back meets one
  // without the mark. An address typed by hand makes such an entry, so the last mark seen is kept
  // and put on it.
  let routerState: Record<string, unknown> = {};
  function keepRouterState() {
    if (!history.state?.__NA) return;
    routerState = { ...history.state };
    delete routerState.roomOpen;
  }
  const address = (hash: string) => location.pathname + location.search + (hash ? '#' + hash : '');
  function syncHistory() {
    if (still || ignorePop > 0) return;
    keepRouterState();
    // From one frame on the gallery wall to the next: the same entry, so Back still leads out to the stop.
    if (stack.length === 1 && entries.length === 1 && entries[0] !== stack[0] && frameOf(entries[0]) && frameOf(stack[0])) {
      const hash = hashOf(closeStop(stack[0]), stack[0]);
      try { history.replaceState({ ...(history.state || {}), roomOpen: [...stack] }, '', address(hash)); } catch { return; /* no history, no harm */ }
      entries = [...stack];
      lastHash = hash;
      return;
    }
    let same = 0;
    while (same < entries.length && same < stack.length && entries[same] === stack[same]) same++;
    if (entries.length > same) {
      const back = entries.length - same;
      entries = entries.slice(0, same);
      ignorePop++;
      history.go(-back); // the rest follows once that has happened
      return;
    }
    for (; same < stack.length; same++) {
      const level = stack.slice(0, same + 1), id = level[same];
      const hash = hashOf(closeStop(id), id, id === 'desk' ? deskWindow : null);
      try { history.pushState({ ...routerState, ...(history.state || {}), roomOpen: level }, '', address(hash)); } catch { return; /* no history, no harm */ }
      entries = level;
      lastHash = hash;
    }
  }
  window.addEventListener('popstate', () => {
    if (boxed) return;
    lastHash = null;
    const typed = !history.state;
    if (typed && routerState.__NA) { try { history.replaceState({ ...routerState }, ''); } catch { /* the address is a nicety */ } }
    else keepRouterState();
    if (ignorePop > 0) {
      ignorePop--;
      syncHistory();
      // The step back has put back the address from before the thing opened, which can be another
      // stop's. Write where the camera really is.
      if (said.stop !== undefined) noteAddress(said as RoomState);
      return;
    }
    const kept: unknown = history.state?.roomOpen, asks = parseHash(location.hash);
    if (Array.isArray(kept)) {
      // Back from one open thing to the one it was opened from, or Forward again.
      entries = kept as OpenId[];
      if (asks.window) options.onWindow(deskWindow = asks.window);
      show(entries);
    } else if (entries.length > 0 && !typed) {
      entries = [];
      show([]);
    } else {
      // An address typed by hand, or a step through the browser's history: go where it says.
      entries = [];
      if (asks.open && options.known(asks.open)) {
        try { history.replaceState(history.state, '', address(hashOf(asks.stop, null))); } catch { /* the address is a nicety */ }
        open(asks.open, asks.window ?? null);
      } else goToStop(asks.stop);
    }
    if (said.stop !== undefined) noteAddress(said as RoomState);
  }, { signal });

  // Opens something: goes to its stop if the camera is elsewhere, then moves close, or lays its
  // page over the room. With the computer open already, only the window asked for changes.
  function open(id: OpenId, window: DeskWindow | null = null) {
    const chain = openChain(id, stack);
    if (!chain.length || !options.known(id)) return;
    if (id === 'desk' && window) { deskWindow = window; options.onWindow(window); }
    show(chain);
  }

  // Makes `next` what is open. Everything that opens or closes goes through here.
  function show(next: OpenId[], giveFocusBack = true) {
    const before = stack, was = lookOf(before), look = lookOf(next);
    const stop = closeStop(next[0] ?? before[0] ?? '');
    const inside = [desk, journal, shelf, frameEl, filmsEl, panel].some((el) => el.contains(document.activeElement));
    const elsewhere = before.length > 0 && next.length > 0 && closeStop(before[0]) !== stop;
    stack = [...next];
    opened = stack[stack.length - 1] ?? null;
    focusTarget = null; focusBook = null;
    if (was !== look) {
      if (was === 'shelf') {
        room.setBooksOut(false, { instant: calm() });
        hover = null; hoverBook = null;
        room.setHover(null, null, { instant: calm() });
        styleCursor();
      }
      if (was === 'projection') endProjector();
      if (look === 'shelf') room.setBooksOut(true, { instant: calm() });
      if (look && zoom > 0 && closes[look] !== close) {
        // Straight from one close look to another: a cross-fade by way of the new one's stop.
        const p = nearestCopy(pGoal, stop);
        cut(() => { tween = null; setGoal(p); wheel = wheelAt(p, lastWheel); pShown = p; vShown = 0; zoom = 0; });
      }
      if (look) {
        close = closes[look];
      }
      focusAsked = look !== null; // once it can be used, the keyboard is put inside it
    }
    const hung = frameOf(opened);
    if (hung && hung !== frameOf(before[0])) goToFrame(hung);
    if (next.length < before.length) {
      wheel = wheelAt(pGoal, lastWheel); // what is left of the push that closed it moves nothing
      if (!next.length) lockUntil = performance.now() + 450;
      if (giveFocusBack && (inside || document.activeElement === document.body)) {
        // The keyboard goes back to the thing's button, as soon as that shows again.
        (document.activeElement as HTMLElement | null)?.blur();
        // At the music corner that is the thing this page belongs to (Digging has two).
        const own = targetOf(before[0]);
        if (!next.length) focusTarget = own ? (own === 'musicBooks' && chosen === 'records' ? chosen : own) : firstTarget(stop);
        else if (opened === 'shelf') focusBook = before[1]?.slice('photobooks/'.length) ?? null;
      }
    }
    syncLock();
    closePush = 0;
    pickAsked = true;
    if (still) {
      if (next.length) pGoal = pShown = stop / LEGS;
      zoom = look ? 1 : 0;
    } else {
      syncHistory();
      if (next.length && (elsewhere || !atStop(stop) || !goalAtStop(stop))) goToStop(stop, { keepOpen: true });
    }
    woke();
    cameraMoved = true;
    overlayAsked = true;
    say();
  }

  // One step back, or all of them: a button, Esc, or a push of the wheel.
  function closeLevels(levels = 1, { focus = true } = {}) {
    if (opened) show(stack.slice(0, Math.max(0, stack.length - levels)), focus);
  }

  // ---- the things to click ----------------------------------------------------------------------

  // Each has a glow in the room and a real button laid over it. The mouse never touches the
  // button: the room itself says what is under the pointer (room.pick). The button is for the
  // Tab key and for screen readers, and shows an outline only when it has the keyboard.
  const targets = options.targets.flatMap(({ id, stop }) => {
    const el = elements.targets[id], place = room.handles.targets[id];
    if (!el || !place) return [];
    const { min, max } = place.box;
    const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Vector3(i & 1 ? max[0] : min[0], i & 2 ? max[1] : min[1], i & 4 ? max[2] : min[2]));
    return [{ id, stop, el, corners, centre: place.centre, point: new THREE.Vector3(...place.centre) }];
  });
  const stopOfTarget = (id: TargetId) => options.targets.find((t) => t.id === id)?.stop ?? 0;
  const firstTarget = (stop: number): TargetId | null => options.targets.find((t) => t.stop === stop)?.id ?? null;

  // A thing's button that has the keyboard gives it up when the camera leaves for another stop, or
  // its outline would travel along. (Tab goes on from there.)
  function leaveTarget(p = pGoal) {
    const active = document.activeElement as HTMLElement | null, own = targets.find((t) => t.el === active);
    if (own && legsFrom(p, own.stop) > ROUTE.rest) active!.blur();
  }
  // Opened with the mouse, a thing gets the keyboard back without its outline, until a key is used.
  let byMouse = false;
  const showOutline = () => { for (const { el } of targets) delete el.dataset.quiet; };

  // At the wide view everything that can be clicked glows a little; at a stop only its own
  // things do, and close to the shelf the photobooks; on the way, and with anything else open,
  // nothing does.
  let glowKey = '';
  function syncGlow() {
    if (!glowing) return;
    const stop = opened ? -1 : stopNow(), atShelf = opened === 'shelf';
    const key = [stop, atShelf, light, calm()].join();
    if (key === glowKey) return;
    glowKey = key;
    const levels: Partial<Record<TargetId, number>> = {};
    for (const { id, stop: own } of options.targets) if (stop === 0) levels[id] = ROUTE.glow.wide[light]; else if (stop === own) levels[id] = ROUTE.glow.stop[light];
    if (atShelf) levels.photobooks = ROUTE.glow.shelf[light];
    room.setGlow(levels, { pulse: !calm() });
    wanted = Math.max(wanted, 1);
  }

  // ---- what lies over the picture: the buttons, the computer's page, the journal -----------------

  const projected = new THREE.Vector3();

  // A point of the room in page pixels, or null when it is behind the camera.
  function toPage(point: THREE.Vector3, box: DOMRect): Point2 | null {
    projected.copy(point).project(camera);
    if (projected.z > 1 || projected.z < -1) return null;
    return [(projected.x + 1) / 2 * box.width + box.left, (1 - projected.y) / 2 * box.height + box.top];
  }

  // Puts the keyboard inside what has just opened. What it goes to may not be on the page yet (with
  // less motion the camera is there before React is), so it is tried again until it has it.
  let insideTries = 0, focusAgain = false;
  function focusInside(focusOn: () => HTMLElement | null) {
    const el = focusOn();
    el?.focus({ preventScroll: true });
    if ((el && document.activeElement === el) || ++insideTries > 60) { focusAsked = false; insideTries = 0; }
    else focusAgain = true;
  }

  // Something over the whole window: it fades in over the last part of the way in, from zoom `from`.
  function layOver(el: HTMLElement, look: CloseLook, from: number, focusOn: () => HTMLElement | null) {
    const asked = opened !== null && lookOf(stack) === look;
    const strength = close === closes[look] && !bare ? smooth(clamp01((zoom - from) / (1 - from))) : 0;
    if (el.inert !== !asked) el.inert = !asked;
    if (el.hidden !== (strength === 0)) el.hidden = strength === 0;
    if (strength === 0) return;
    el.style.opacity = strength.toFixed(3);
    el.style.pointerEvents = strength > 0.6 && asked ? 'auto' : 'none';
    if (focusAsked && strength > 0.6 && asked && !still) focusInside(focusOn);
  }

  // The photobooks' buttons, each over its book, once the camera is close.
  function layShelf(box: DOMRect) {
    const asked = opened === 'shelf', show = !bare && close === closes.shelf && lookOf(stack) === 'shelf' && zoom > 0.9;
    if (shelf.inert !== !asked) shelf.inert = !asked;
    if (shelf.hidden !== !show) shelf.hidden = !show;
    if (!show) return;
    for (const { slug, box: { min, max } } of room.handles.photobooks.books) {
      const el = shelf.querySelector<HTMLElement>('[data-book="' + slug + '"]');
      const a = toPage(new THREE.Vector3(min[0], max[1], max[2]), box), b = toPage(new THREE.Vector3(max[0], min[1], max[2]), box);
      if (!el || !a || !b) continue;
      el.style.transform = 'translate(' + a[0].toFixed(1) + 'px,' + a[1].toFixed(1) + 'px)';
      el.style.width = (b[0] - a[0]).toFixed(1) + 'px';
      el.style.height = (b[1] - a[1]).toFixed(1) + 'px';
      if (asked && !still && (focusBook === slug || (focusAsked && (!inRow() || slug === room.bookInFront())))) { focusBook = null; focusAsked = false; el.focus({ preventScroll: true }); }
    }
  }

  // One frame close up: the arrows and the way back at the foot, and the label on the wall beside the frame
  // (under it in a narrow window), which waits until the camera stands before it.
  function layFrame(box: DOMRect) {
    const id = lookOf(stack) === 'frame' ? frameOf(opened) : null, asked = id !== null;
    const show = !bare && asked && close === closes.frame && zoom > 0.9;
    if (frameEl.inert !== !asked) frameEl.inert = !asked;
    if (frameEl.hidden !== !show) frameEl.hidden = !show;
    if (!show) return;
    const label = frameEl.querySelector<HTMLElement>('[data-label]'), corners = gallery.find((f) => f.id === id)?.corners;
    if (label && corners) {
      const a = toPage(projected.clone().set(...corners[0]), box), b = toPage(projected.clone().set(...corners[2]), box);
      const ready = zoom === 1 && !walk && label.dataset.label === id && !!a && !!b;
      if (label.dataset.on !== String(ready)) label.dataset.on = String(ready);
      if (ready) {
        const narrow = box.width < 900, w = label.offsetWidth, h = label.offsetHeight;
        const x = narrow ? Math.max(16, Math.min(a[0], box.width - w - 16)) : Math.min(b[0] + LABEL.gap, box.width - w - 16);
        const y = narrow ? Math.min(b[1] + 18, window.innerHeight - 136 - h) : Math.max(24, b[1] - h);
        label.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
      }
    }
    if (focusAsked && !still) focusInside(() => frameEl.querySelector<HTMLElement>('[data-back]'));
  }

  function layOnto(el: HTMLElement, c: Close, box: DOMRect, z: number, asked: boolean, focusOn: () => HTMLElement | null) {
    // While it is not the opened thing (fading in or out, or closed), it takes no click and no Tab.
    if (el.inert !== !asked) el.inert = !asked;
    const show = !bare && z > 0.35;
    let corners: (Point2 | null)[] | null = null;
    if (show) {
      if (c.quad) corners = c.quad.map((corner) => toPage(corner, box));
      else {
        const { left, top } = pageRoom(box.width);
        const x0 = box.left + left + (box.width - left - c.width) / 2, y0 = box.top + top;
        corners = [[x0, y0], [x0 + c.width, y0], [x0 + c.width, y0 + c.height], [x0, y0 + c.height]];
      }
    }
    if (show && corners && corners.every(Boolean)) {
      el.hidden = false;
      el.style.width = c.width + 'px';
      el.style.height = c.height + 'px';
      el.style.fontSize = Math.min(20, Math.max(13.5, c.width / 58)).toFixed(1) + 'px';
      el.style.transform = ontoQuad(c.width, c.height, corners as Point2[]);
      const strength = clamp01((z - 0.45) / 0.45);
      el.style.opacity = strength.toFixed(3);
      el.style.pointerEvents = strength > 0.6 && asked ? 'auto' : 'none';
      if (focusAsked && strength > 0.6 && asked && !still) focusInside(focusOn);
    } else if (!el.hidden) {
      el.hidden = true;
    }
  }

  let focusTries = 0;
  function layoutOverlays() {
    overlayAsked = false;
    let overlayAgain = false;
    focusAgain = false;
    const box = canvas.getBoundingClientRect();
    const stop = stopNow();
    const away = zoom >= 0.12 || opened !== null; // nothing in the room can be chosen now

    const floorY = Math.min(box.bottom, window.innerHeight);
    for (const target of targets) {
      const { el } = target;
      const middle = away ? null : toPage(target.point, box);
      // A button can be used only while its object can be seen: in front of the camera, inside
      // the picture, and not behind furniture or a plant.
      const seen = !!middle && middle[0] > box.left + 2 && middle[0] < box.right - 2 && middle[1] > box.top + 2 && middle[1] < floorY - 2 && !room.hidden(target.centre, camera);
      if (el.dataset.seen !== String(seen)) {
        el.dataset.seen = String(seen);
        // One that has just gone out of sight gives the keyboard up.
        if (!seen && document.activeElement === el) el.blur();
      }
      const on = seen && stop === target.stop;
      if (el.dataset.on !== String(on)) el.dataset.on = String(on);
      if (!seen) continue;
      const points = target.corners.map((corner) => toPage(corner, box)).filter((point): point is Point2 => !!point);
      const xs = points.map((point) => point[0]), ys = points.map((point) => point[1]);
      const x0 = Math.max(box.left + 3, Math.min(...xs)), x1 = Math.min(box.right - 3, Math.max(...xs));
      const y0 = Math.max(box.top + 3, Math.min(...ys)), y1 = Math.min(floorY - 3, Math.max(...ys));
      el.style.transform = 'translate(' + x0.toFixed(1) + 'px,' + y0.toFixed(1) + 'px)';
      el.style.width = Math.max(1, x1 - x0).toFixed(1) + 'px';
      el.style.height = Math.max(1, y1 - y0).toFixed(1) + 'px';
      if (focusTarget === target.id && on && !still) {
        // One that has only just come into sight may not take the keyboard in the same moment,
        // so this is tried again on the next few frames until it has.
        if (byMouse) el.dataset.quiet = 'true';
        el.focus({ preventScroll: true });
        if (document.activeElement === el || ++focusTries > 30) { focusTarget = null; focusTries = 0; }
        else overlayAgain = true;
      }
    }

    syncLock();

    // The notebook's pages are laid over the notebook and fade in as the camera gets close; the
    // computer and the projector's picture take the whole window at the end of the way in.
    layOnto(journal, closes.journal, box, close === closes.journal ? smooth(zoom) : 0, lookOf(stack) === 'journal', elements.journalFocus);
    layOver(desk, 'screen', 0.8, elements.deskFocus);
    layOver(filmsEl, 'projection', 0.7, () => filmsEl.querySelector('button'));
    layShelf(box);
    layFrame(box);
    if (overlayAgain || focusAgain) overlayAsked = true;
    say();
  }

  function choose(id: TargetId, detail?: { book?: string; frame?: string }, withFocus = false) {
    const stop = stopOfTarget(id);
    chosen = id;
    if (stopNow() === stop && legsFrom(pGoal, stop) < 0.1) options.onTarget(id, detail);
    else {
      goToStop(stop);
      if (withFocus && !still) { focusTarget = id; overlayAsked = true; }
    }
  }

  // ---- controls -------------------------------------------------------------------------------

  // The visitor's own choice of light: while the projector runs, it is then not put back afterwards.
  function setLight(mode: Light) {
    lightBefore = null;
    changeLight(mode);
    chooseLight(mode); // for this visit, and the pages that open over the room follow
  }
  function changeLight(mode: Light, instant = false) {
    light = mode;
    room.setLight(mode, { instant });
    wanted = Math.max(wanted, 2);
    overlayAsked = true;
    say();
  }

  const SCROLL_KEYS = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '];
  window.addEventListener('pointerdown', () => { byMouse = true; }, { capture: true, signal });
  window.addEventListener('keydown', (event) => {
    if (boxed) return;
    if (event.key !== 'Escape') { byMouse = false; showOutline(); }
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target && target.closest('input, textarea, select, [contenteditable="true"]')) return;
    const key = event.key.toLowerCase();
    if (inRow()) {
      const way = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : event.key === 'Home' ? -99 : event.key === 'End' ? 99 : 0, books = room.handles.photobooks.books;
      if (way) {
        event.preventDefault();
        if (Math.abs(way) === 1) stepBook(way); else bringBook(books[way < 0 ? 0 : books.length - 1].slug);
        if (document.activeElement instanceof HTMLElement && document.activeElement.dataset.book) shelf.querySelector<HTMLElement>('[data-book="' + room.bookInFront() + '"]')?.focus({ preventScroll: true });
        return;
      }
    }
    // On the gallery wall the arrows walk from frame to frame.
    if (frameOf(opened)) {
      const way = ['ArrowRight', 'ArrowDown', 'PageDown'].includes(event.key) ? 1 : ['ArrowLeft', 'ArrowUp', 'PageUp'].includes(event.key) ? -1 : 0;
      const end = event.key === 'Home' ? frameIds[0] : event.key === 'End' ? frameIds[frameIds.length - 1] : null;
      if (way || end) {
        event.preventDefault();
        if (end) open('photos/' + end); else if (!event.repeat || !walk) stepFrame(way);
        return;
      }
    }
    // Keys that scroll the page: with a window open they close it first, and scroll nothing.
    if (SCROLL_KEYS.includes(event.key)) {
      if (event.key === ' ' && target && target.closest('button, a')) return;
      // Inside a long page the keys scroll that page itself.
      if (opened && target && scrollsItself(pageOf(event))) return;
      event.preventDefault();
      if (opened) {
        // The list and the shelf close, as for the wheel. Anywhere else the page in front scrolls.
        if (pushCloses()) { closeLevels(); return; }
        const page = pageInFront(), by = event.key.startsWith('Arrow') ? 60 : event.key === 'Home' || event.key === 'End' ? 1e6 : (page?.clientHeight ?? 0) * 0.85;
        page?.scrollBy({ top: ['ArrowUp', 'PageUp', 'Home'].includes(event.key) || event.shiftKey ? -by : by });
        return;
      }
      if (locked()) return;
      if (event.key === 'Home') goToStop(0);
      else if (event.key === 'End') goToStop(STOPS);
      // Every other one is a step to the next stop or the last one. (A key held down takes the
      // next step when the last has arrived.)
      else if (!event.repeat || (!tween && !calm() && pShown === pGoal)) step(event.key === 'ArrowUp' || event.key === 'PageUp' || (event.key === ' ' && event.shiftKey) ? -1 : 1);
      return;
    }
    if (event.repeat) return;
    if (key === 'escape') { if (opened) closeLevels(); else goToStop(0); }
    else if (key === 'enter') {
      // On a link or a button, Enter is the browser's own click.
      if (target && target.closest('a, button')) return;
      const stop = stopNow();
      if (!opened && stop >= 1) { chosen = null; options.onEnter(stop); }
    }
    else if (key === 'd') setLight('day');
    else if (key === 'e') setLight('evening');
    else if (key === '0') goToStop(0);
    // The number keys are the sections in dock order; React knows which is which (see RoomShell).
  }, { signal });

  // The wheel. Its events are taken over, or a trackpad's glide could not be stopped at a stop:
  // they move a place on the route (see SCROLL in lib/roomRoute.ts) and the page's scroll
  // position is written to match. Left alone: ctrl or command with the wheel (zooming), a wheel
  // that only goes sideways, and a wheel over a long page inside something open.
  // The finger scrolls the page itself, as on any page.
  const pageOf = (event: Event): HTMLElement | null => (opened && event.target instanceof Element ? event.target.closest<HTMLElement>('[data-scrolls]') : null);
  // The page that scrolls in what is open now.
  const pageInFront = () => (opened === 'desk' ? desk.querySelector<HTMLElement>('[data-front="true"] :is(article, div)[data-scrolls] :is(article, div)[data-scrolls]') ?? desk.querySelector<HTMLElement>('[data-front="true"] [data-scrolls]')
    : (opened === 'films' ? filmsEl : openInfo(opened ?? '')?.kind === 'panel' ? panel : journal).querySelector<HTMLElement>('[data-scrolls]'));
  // The notebook's list and the shelf also close by one clear push of the wheel or a finger's
  // drag. Everything that fills the window closes only by its button, Esc or Back.
  const pushCloses = () => opened === 'journal' || opened === 'shelf' || frameOf(opened) !== null;
  const scrollsItself = (page: HTMLElement | null) => !!page && page.scrollHeight > page.clientHeight + 1; // a long page scrolls itself
  let touchY: number | null = null, touchX = 0;
  let side = 0, sideAt = -1e9, sideHeld = false; // a trackpad's swipe sideways: one frame for each
  function syncLock() {
    const on = locked() && !disposed;
    if (root.dataset.locked !== String(on)) root.dataset.locked = String(on);
  }
  let closePush = 0; // with something open: how far the wheel has been pushed to close it
  window.addEventListener('wheel', (event) => {
    if (event.ctrlKey || event.metaKey || still) return;
    if ((frameOf(opened) || inRow()) && Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
      event.preventDefault();
      const now = performance.now();
      if (now - sideAt > 140) { side = 0; sideHeld = false; }
      sideAt = now;
      side += event.deltaX;
      if (!sideHeld && Math.abs(side) > 40) { sideHeld = true; if (inRow()) stepBook(Math.sign(side)); else stepFrame(Math.sign(side)); }
      return;
    }
    if (!event.deltaY) return;
    // Also while a long page scrolls itself, the time is noted: if that page closes under the glide of
    // a push, what is left of the push is known for what it is.
    const now = performance.now(), before = lastWheel, delta = wheelPixels(event, window.innerHeight);
    lastWheel = now;
    if (opened && scrollsItself(pageOf(event))) return;
    event.preventDefault();
    if (opened) {
      if (!pushCloses()) return;
      closePush = now - before > SCROLL.forgetMs || Math.sign(delta) !== Math.sign(closePush) ? delta : closePush * Math.exp((before - now) / SCROLL.fadeMs) + delta;
      if (Math.abs(closePush) >= SCROLL.leavePx && zoom === 1) { closePush = 0; closeLevels(); }
      return;
    }
    if (tween) {
      // A glide the page is doing itself. What is left of an older push cannot stop it; a clear
      // new one the other way does, and goes on from there.
      tweenPush = wheelPush(tweenPush ?? wheelAt(tween.to, before), delta, now);
      if (tweenPush.held === Math.round(tween.to * LEGS)) return;
      if (Math.sign(delta) === Math.sign(tween.to - tween.from)) { tweenPush = null; return; } // it is already going that way
      tween = null; tweenPush = null;
      wheel = wheelAt(pGoal, now, Math.sign(delta));
      return;
    }
    const arrived = zoom === 0 && !locked() && (wheel.held === null || Math.abs(pShown * LEGS - wheel.held) < 0.05);
    const next = wheelPush(wheel, delta, now, SCROLL, arrived);
    if (next.held === null && wheel.held !== null && calm()) {
      // Less motion: letting go is a cut straight to the next stop.
      goToPlace((wheel.held + Math.sign(delta)) / LEGS);
      return;
    }
    const moved = next.p !== wheel.p;
    wheel = next;
    if (moved) { setGoal(next.p); leaveTarget(); }
  }, { passive: false, signal });
  window.addEventListener('touchstart', (event) => {
    if (boxed) return;
    fingers = event.touches.length;
    pinUntil = 0;
    touchY = event.touches.length === 1 ? event.touches[0].clientY : null;
    touchX = event.touches[0]?.clientX ?? 0;
    if (!opened && tween) { wheel = wheelAt(pGoal, performance.now(), Math.sign(tween.to - tween.from)); tween = null; tweenPush = null; }
  }, { passive: true, signal });
  window.addEventListener('touchmove', (event) => {
    if (!pushCloses() || event.touches.length !== 1 || touchY === null || scrollsItself(pageOf(event))) return;
    const down = Math.abs(event.touches[0].clientY - touchY), across = event.touches[0].clientX - touchX;
    // On the gallery wall a swipe sideways goes to the next frame, and only a clear drag up or down closes.
    if (frameOf(opened) || inRow()) {
      if (Math.abs(across) > 36 && Math.abs(across) > down * 1.3) { touchY = null; if (inRow()) stepBook(across < 0 ? 1 : -1); else stepFrame(across < 0 ? 1 : -1); }
      else if (down > 70 && down > Math.abs(across) * 2) { touchY = null; closeLevels(); }
      return;
    }
    if (down > 10) closeLevels();
  }, { passive: true, signal });
  for (const type of ['touchend', 'touchcancel'] as const) window.addEventListener(type, (event) => { const down = fingers; fingers = event.touches.length; if (down > 0 && fingers === 0 && !boxed) letGo(performance.now()); }, { passive: true, signal });

  // Less motion: the picture only ever shows a stop (see stepScroll), and changes with a cut.
  const syncCalm = () => { root.dataset.calm = String(calm()); };
  syncCalm();

  if (!lightFromAddress) darkQuery.addEventListener('change', (e) => {
    // While the projector runs the room stays dark, and comes back to the new light afterwards.
    if (projecting) { if (light !== 'evening') changeLight('evening'); lightBefore = e.matches ? null : 'day'; }
    else changeLight(e.matches ? 'evening' : 'day');
  }, { signal });
  calmQuery.addEventListener('change', () => { syncCalm(); syncGlow(); cameraMoved = true; }, { signal });

  // ---- the mouse and the finger on the picture --------------------------------------------------

  const ndc = { x: 0, y: 0 };
  function toNdc(event: MouseEvent) {
    const box = canvas.getBoundingClientRect();
    ndc.x = ((event.clientX - box.left) / box.width) * 2 - 1;
    ndc.y = 1 - ((event.clientY - box.top) / box.height) * 2;
    return ndc;
  }

  // A click or a tap on something that can be chosen: at its own stop it is chosen, from anywhere
  // else the camera goes to its stop. On About, Projects or Music on the monitor it opens the
  // computer with that window, from anywhere. Not on a phone: there the icons are too small to be
  // meant by a thumb, so a tap on the monitor opens the desktop with nothing open.
  canvas.addEventListener('click', (event) => {
    if (still) return;
    if (opened === 'shelf' && zoom === 1) {
      // Close to the shelf: a click on a book opens it.
      const hit = room.pick(toNdc(event), camera);
      if (hit?.target !== 'photobooks' || !hit.book) return;
      // In a row, a click brings a book to the front, and the one in front opens.
      if (inRow() && hit.book !== room.bookInFront()) bringBook(hit.book); else options.onTarget('photobooks', { book: hit.book });
      return;
    }
    if (frameOf(opened) && zoom === 1 && !walk) {
      // Close to one frame: a click on another goes there.
      const hit = room.pick(toNdc(event), camera);
      if (hit?.frame && hit.frame !== frameOf(opened)) open('photos/' + hit.frame);
      return;
    }
    if (opened || zoom > 0) return;
    const hit = room.pick(toNdc(event), camera);
    if (!hit) return;
    if (hit.target === 'screen') {
      const spot = room.screenAt(ndc, camera);
      const icon = tall ? null : spot?.icon ?? null;
      if (icon === 'about' || icon === 'projects') { chosen = 'screen'; open('desk', icon); return; }
      if (icon === 'music') { chosen = 'screen'; options.onWindow(icon); open('desk'); return; }
    }
    choose(hit.target, hit.book || hit.frame ? { book: hit.book, frame: hit.frame } : undefined);
  }, { signal });

  // The room's own reactions to the mouse: the thing under it glows a little more, and plants,
  // curtains and the lantern swing (not for people who asked for less motion). What is under the
  // mouse is looked up once a frame at most, and not while the camera moves.
  let wasOver = false, pickAsked = false, hoverBook: string | null = null;
  // On the monitor's glass, at the computer, the room draws the pointer itself.
  function styleCursor() { canvas.style.cursor = onScreen ? 'none' : hover ? 'pointer' : ''; }
  function lookUnderMouse() {
    pickAsked = false;
    const atShelf = opened === 'shelf' && zoom === 1, atFrame = frameOf(opened) !== null && zoom === 1 && !walk;
    const may = mouse.over && (atShelf || atFrame || (!opened && zoom === 0)) && !tween && pShown === pGoal;
    let hit = may ? room.pick(mouse, camera) : null;
    if (atShelf && !hit?.book) hit = null; // there, only the books can be chosen
    if (atFrame && (!hit?.frame || hit.frame === frameOf(opened))) hit = null; // and here, only another frame
    const next = hit?.target ?? null, book = hit?.book ?? null;
    if (next === hover && book === hoverBook) return;
    hover = next; hoverBook = book;
    room.setHover(hover, hoverBook, { instant: calm() });
    styleCursor();
    wanted = Math.max(wanted, 1);
    say();
  }
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || frozen) return;
    const point = toNdc(event);
    mouse.x = point.x; mouse.y = point.y; mouse.over = true;
    pickAsked = true;
    const over = room.pointerMove(point, camera, { nudge: !calm() });
    if (over || wasOver) wanted = Math.max(wanted, 1);
    wasOver = !!over;
  }, { signal });
  canvas.addEventListener('pointerleave', () => { room.pointerLeave(); wasOver = false; mouse.over = false; pickAsked = true; wanted = Math.max(wanted, 1); }, { signal });
  canvas.addEventListener('pointerdown', (event) => { if (event.pointerType === 'mouse' && onScreen) room.pressPointer(true); }, { signal });
  window.addEventListener('pointerup', () => room.pressPointer(false), { signal });

  // ---- rest -----------------------------------------------------------------------------------

  // The small movements (the record, dust, steam, plants) are drawn at half rate and stop
  // after a while without anyone touching the page. Scrolling, glides and changes of light
  // always run at the full rate. When nothing changes, nothing is drawn. A phone is touched all
  // the time, so there the room rests much sooner: drawing without a pause is what warms it.
  const REST_AFTER = quality === 'low' ? 4000 : 20000;
  let lastTouch = performance.now();
  function woke() { lastTouch = performance.now(); }
  for (const type of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart']) window.addEventListener(type, woke, { passive: true, signal });
  document.addEventListener('visibilitychange', woke, { signal });
  const lively = (now: number) => !frozen && !calm() && !document.hidden && now - lastTouch < REST_AFTER;

  // ---- size -----------------------------------------------------------------------------------

  let sizeAsked = true, started = false;
  const drawn = { w: 0, h: 0, ratio: 0 };
  const askSize = () => { sizeAsked = true; };
  window.addEventListener('resize', askSize, { signal });
  const watcher = typeof ResizeObserver === 'function' ? new ResizeObserver(askSize) : null;
  made.watcher = watcher;
  if (watcher) watcher.observe(canvas);
  (function watchSharpness() {
    const query = window.matchMedia('(resolution: ' + (window.devicePixelRatio || 1) + 'dppx)');
    query.addEventListener('change', () => { askSize(); watchSharpness(); }, { once: true, signal });
  })();

  function resize() {
    sizeAsked = false;
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight, ratio = sharpness();
    if (w === drawn.w && h === drawn.h && ratio === drawn.ratio) return;
    const sameShape = w === drawn.w && h === drawn.h;
    drawn.w = w; drawn.h = h; drawn.ratio = ratio;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    finish.setSize();
    if (sameShape) { wanted = Math.max(wanted, 2); return; } // only the sharpness: the camera and the page stay as they are
    camera.aspect = w / Math.max(1, h);
    if (boxed && camera.aspect < cropRatio) {
      camera.aspect = cropRatio;
      const full = h * cropRatio;
      camera.setViewOffset(full, h, (full - w) * cropKeep, 0, w, h);
    } else if (boxed) camera.clearViewOffset();
    // Upright views are for windows clearly taller than wide; a nearly square one keeps the wide ones.
    const nowTall = camera.aspect < 0.8;
    if (nowTall !== tall || !curves.length) { tall = nowTall; buildCurves(); }
    buildClose();
    // The page's height in pixels follows the picture's, so the scroll position that meant this
    // place no longer does. Stay at the same place on the route: put the page's scroll there.
    const keepP = tween ? tween.to : pGoal;
    layTrack();
    if (started && !still) {
      tween = null;
      setGoal(keepP);
      pShown = calm() ? calmStop(keepP) / LEGS : keepP;
      vShown = 0;
    }
    cameraMoved = true;
  }

  // If the graphics card takes the picture away, or frames stay slow after the drops in
  // sharpness it is allowed (see watchSpeed), the room gives up and the still picture comes back.
  // It does not try again.
  let failed = false;
  function fail(reason: 'context' | 'slow' | 'error', error?: unknown) {
    if (failed || disposed) return;
    failed = true;
    wanted = 0;
    tellReading(reason);
    // The picture that comes back is in the visitor's own light, not the projector's evening.
    if (projecting && lightBefore) { light = lightBefore; lightBefore = null; say(); }
    onFail(reason, error);
  }
  canvas.addEventListener('webglcontextlost', (event) => { event.preventDefault(); if (!disposed) fail('context'); }, { signal });

  // ---- speed check ----------------------------------------------------------------------------

  // "Slow" is judged against what this display allows, not against a fixed number: a browser
  // that hands out 30 frames a second (a power-saving mode, a 30 Hz screen) is not a slow
  // machine. The display's own pace is read here before the first picture is drawn, as the
  // shortest time between two frames while nothing is being drawn. 0 means it is not known.
  let displayMs = 0;
  function readDisplay() {
    let before = 0, count = 0, shortest = Infinity;
    const next = (now: number) => {
      if (disposed) return;
      if (before) { const gap = now - before; if (gap > 3) { shortest = Math.min(shortest, gap); count++; } }
      before = now;
      if (pictures > 0 || count >= 12) { if (count >= 5) displayMs = shortest; return; }
      requestAnimationFrame(next);
    };
    requestAnimationFrame(next);
  }

  // (A phone is watched for the whole visit, a computer only as it starts: see afterSlowReading.)
  const governor = { frames: 0, time: 0, steps: [1.5, 1.25, 1], strikes: 0, patient: quality === 'low', on: !frozen && !testing && !checking };
  function watchSpeed(dt: number, drewLastFrame: boolean) {
    if (!governor.on || !drewLastFrame || document.hidden) return;
    governor.frames++;
    governor.time += dt;
    if (governor.frames < 90) return;
    const average = governor.time / governor.frames * 1000;
    governor.frames = 0; governor.time = 0;
    reading.frameMs = average;
    if (!framesTooSlow(average, displayMs)) {
      if (governor.patient) governor.strikes = 0; else governor.on = false;
      return;
    }
    const verdict = afterSlowReading(sharpness(), governor.steps, governor.strikes, governor.patient);
    governor.strikes = verdict.strikes;
    if (verdict.giveUp) {
      governor.on = false;
      console.warn('frames are still slow (' + average.toFixed(1) + ' ms)' + (keep ? '; keep=1, so the 3D room stays' : ': going back to the picture'));
      if (!keep) fail('slow');
      return;
    }
    if (verdict.cap === null) return; // already at the lowest: one more reading decides
    sharpnessCap = verdict.cap;
    reading.lowered++;
    console.log('slow frames (' + average.toFixed(1) + ' ms): sharpness down to ' + verdict.cap + 'x');
    askSize();
  }

  // ---- the opening picture ----------------------------------------------------------------------

  // The still picture covers the canvas until the first 3D frame is drawn, then fades away. The
  // swap waits a moment while a link has the keyboard, so nothing changes under a visitor
  // mid-step; but never once the camera has been asked to leave the wide view, and never for long.
  let posterGone = !poster, firstPictureAt = 0;
  const posterAtStop = poster?.dataset.stop !== undefined; // the home page put the asked stop's close-up there
  function hidePoster(atOnce: boolean) {
    if (!poster || posterGone) return;
    posterGone = true;
    if (atOnce) poster.style.transition = 'none';
    poster.style.opacity = '0';
    poster.style.visibility = 'hidden';
  }

  // ---- saving the wide view (development) -------------------------------------------------------

  // Draws the wide view in both lights, twice: through the opening picture's lens, and upright
  // for phones. It downloads four JPEGs, named as they are kept in public/images/room/
  // (room-day.jpg, room-evening.jpg, room-tall-day.jpg, room-tall-evening.jpg), one after
  // another, because a browser may stop several downloads that start in the same moment.
  // (The committed pictures were taken with still=1, which also stops the clock at ten past
  // ten and leaves the dust out: see the note beside STILL in RoomShell.tsx.)
  function saveWideView() {
    const shots: { name: string; url: string }[] = [];
    const kinds = [
      { name: 'room', view: options.wideView as RoomView, fov: MASTER_FOV, size: MASTER_SIZE },
      { name: 'room-tall', view: options.wideView.portrait, fov: options.wideView.portrait.fov, size: TALL_SIZE },
    ];
    renderer.setPixelRatio(1);
    room.setGlow({});
    for (let i = 0; i < 7; i++) room.update(performance.now() / 1000 + i * 0.1, { ambient: false }); // the glows fade out
    for (const kind of kinds) {
      const cam = new THREE.PerspectiveCamera(kind.fov, kind.size[0] / kind.size[1], 0.1, 400);
      cam.position.set(...kind.view.position);
      cam.lookAt(new THREE.Vector3(...kind.view.target));
      cam.updateProjectionMatrix();
      shiftLens(cam, kind.view.shift ?? 0);
      cam.updateMatrixWorld();
      renderer.setSize(kind.size[0], kind.size[1], false);
      finish.setSize();
      for (const mode of ['day', 'evening'] as Light[]) {
        room.setLight(mode, { instant: true });
        room.invalidateShadows();
        finish.render(room.scene, cam, room.look, 0);
        finish.render(room.scene, cam, room.look, 0);
        // Read in the same breath as the drawing, while the canvas still holds it.
        shots.push({ name: kind.name + '-' + mode + '.jpg', url: canvas.toDataURL('image/jpeg', 0.8) });
      }
    }
    room.setLight(light, { instant: true });
    room.invalidateShadows();
    glowKey = '';
    syncGlow();
    drawn.w = 0;
    sizeAsked = true;
    wanted = 3;
    shots.forEach((shot, i) => window.setTimeout(() => {
      const link = document.createElement('a');
      link.href = shot.url;
      link.download = shot.name;
      link.click();
    }, i * 400));
  }

  // ---- frame loop -----------------------------------------------------------------------------

  let last = performance.now(), tick = 0, logged = false, drewLast = false, drewBefore = false;
  let frames = 0, busy = 0, since = last, lastFps = 0;
  let timer = 0, raf = 0;

  // A headless browser (the one that runs the self-test) does not hand out frames at a steady
  // rate, so there the same frame function is driven by a timer instead.
  const nextFrame = (f: (now: number) => void) => {
    if (disposed) return;
    if (testing) timer = window.setTimeout(() => f(performance.now()), 16);
    else raf = requestAnimationFrame(f);
  };

  function frame(now: number) {
    if (disposed) return;
    nextFrame(frame);
    // Nothing is worked out and nothing is drawn while the tab is hidden.
    if (document.hidden || failed) { last = now; return; }
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    watchSpeed(dt, drewLast && drewBefore);
    if (sizeAsked) resize();
    tick++;

    let changing = false, ambient = false;
    if (!frozen) {
      if (!boxed) {
        followScroll(now);
        settle(now);
        recentre(Math.abs(pGoal) > Math.floor(ROUTE.laps / 2) - 2);
        changing = stepTween(now) || changing;
        changing = stepScroll(dt, now) || changing;
      }
      changing = stepZoom(dt) || changing;
      changing = stepWalk(dt) || changing;
      if (zoom === 0 && !frameOf(opened)) room.showPhoto(null); // the big photos are let go of once the camera is out
      watchGlass();
      changing = stepLean(dt) || changing;
      if (pickAsked || (hover && (changing || opened))) lookUnderMouse();
      const awake = lively(now) && !covered() && openInfo(opened ?? '')?.kind !== 'panel'; // (nor behind a page: blurring it anew each time is slow)
      // (The small movements hold still while the room rests and for people who asked for less motion.)
      changing = room.update(now / 1000, { ambient: awake }) || changing; // true while the light changes or a nudged thing swings
      ambient = awake && tick % 2 === 0;
      syncLock(); // the short lock after a window closes runs out by itself
    }
    if (cameraMoved) placeCamera();
    if (changing || ambient) wanted = Math.max(wanted, 1);
    if (covered()) wanted = 0; // nothing of it would be seen

    drewBefore = drewLast;
    drewLast = wanted > 0;
    if (wanted > 0) {
      wanted--;
      if ((changing || ambient) && !frozen) grainSeed = Math.floor(now / 1000 * 24) % 97;
      if (spy && spy.length === 7) { camera.position.set(spy[0], spy[1], spy[2]); camera.fov = spy[6]; camera.updateProjectionMatrix(); camera.lookAt(spy[3], spy[4], spy[5]); }
      finish.render(room.scene, camera, room.look, grainSeed);
      pictures++;
      frames++;
      if (changing) busy++;
      if (pictures === 1) {
        if (dev) console.log('first picture after ' + Math.round(performance.now() - built) + ' ms');
        reading.firstPictureMs = performance.now() - built;
        const minute = window.setTimeout(() => tellReading(null), 60000);
        signal.addEventListener('abort', () => window.clearTimeout(minute));
        window.addEventListener('pagehide', () => tellReading(null), { signal });
        overlayAsked = true;
      }
      if (dev && !logged && pictures >= 3) {
        logged = true;
        const info = renderer.info.render;
        console.log('readout: p ' + pShown.toFixed(3) + ', ' + info.calls + ' draw calls, ' + info.triangles + ' triangles');
      }
    }
    if (pictures > 0 && !posterGone) {
      if (!firstPictureAt) firstPictureAt = now;
      const active = document.activeElement;
      const busyWithLink = active instanceof HTMLElement && root.contains(active) && active.matches('a:focus-visible');
      const left = pShown !== 0 || pGoal !== 0 || opened !== null || tween !== null;
      if (posterAtStop) hidePoster(calm());
      else if (left) hidePoster(true);
      else if (!busyWithLink || now - firstPictureAt > 1500) hidePoster(calm());
    }
    if (fadeIn > 0 && --fadeIn === 0) { fader.style.transition = 'opacity 0.35s ease'; fader.style.opacity = '0'; }
    if (overlayAsked) layoutOverlays();

    if (readout && now - since >= 500) {
      const info = renderer.info.render;
      if (frames >= 10) lastFps = Math.round(frames * 1000 / (now - since));
      // Only the small movements, drawn at half rate on purpose, are "idling", not a slow page.
      readout.textContent = (frames ? (frames >= 10 && busy * 2 >= frames ? lastFps + ' fps' : 'idling') : 'at rest') + ' \u00b7 ' + info.calls + ' draws';
      frames = 0; busy = 0; since = now;
    }
  }

  // For the browser's console, and for the two development tools. (The whole three.js library
  // is not handed over here: that would keep every part of it in the published page.)
  const api: DevApi = {
    room, camera, canvas, renderer, ROUTE, routeAt, closes, poseCamera, calm, elements,
    state: () => ({ p: +pShown.toFixed(4), goal: +pGoal.toFixed(4), stop: stopNow(), lap: lapOf(pShown + 0.5 / LEGS) + lapsMoved, held: wheel.held, open: opened, stack: [...stack], window: opened === 'desk' ? deskWindow : null, near: lookNow(), onScreen, hover, zoom: +zoom.toFixed(3), covered: covered(), walking: !!walk, light, tall, pictures, wanted, tweening: !!tween, locked: locked(), lean: { ...lean } }),
    goToStop, open, close: () => closeLevels(), recentre, yOf, readScroll,
    sleepNow: () => { lastTouch = -1e9; },
    views,
  };
  export_api(api);

  async function start() {
    // The camera's place is the page's scroll position, and this page sets it itself (from the
    // address, and when the window changes size). The browser must not also put back an old
    // scroll position when Back closes a window or the journal.
    history.scrollRestoration = 'manual';
    keepRouterState();
    readDisplay();
    resize();
    started = true;
    if (still) pGoal = hasP ? askedP : 0;
    else { setGoal(hasP ? askedP : 0); wheel = wheelAt(pGoal, -1e9); }
    // Reduced motion shows stops only, from the first picture on.
    pShown = !still && calm() ? calmStop(pGoal) / LEGS : pGoal;
    // An address that opens something: the entry below it is the stop itself, so Back closes it.
    // (After a reload the history already holds the entries.)
    const kept: unknown = history.state?.roomOpen;
    if (askedOpen && Array.isArray(kept) && kept[kept.length - 1] === askedOpen) entries = kept as OpenId[];
    else if (askedOpen && hashAsks.open && !still) { try { history.replaceState(history.state, '', address(hashOf(openInfo(askedOpen)!.stop, null))); } catch { /* the address is a nicety */ } }
    if (askedOpen) {
      if (entries.length) show(entries); else open(askedOpen, askedWindow);
      if (askedWindow) options.onWindow(askedWindow);
      // It is open from the first moment, as it was left: coming back from a full page is not a walk
      // back in. (The projector plays its start-up first.)
      if (lookOf(stack) && lookOf(stack) !== 'projection') zoom = 1;
    }
    placeCamera();
    layoutOverlays();
    // The opening picture is the wide view. Anywhere else, and in the tools, it is in the way.
    if (still || testing || checking || (pShown !== 0 && !posterAtStop) || camera.aspect < 0.8 || camera.aspect > 2.4) hidePoster(true);
    if (!frozen && !testing && !checking) {
      try {
        await finish.compile(room.scene, camera);
        if (disposed) return;
        room.warm(renderer);
      } catch (error) { console.warn('getting ready ahead of time failed', error); }
    }
    if (disposed) return;
    wanted = 3;
    nextFrame(frame);
    // The two development tools. (React mounts twice in development: a room that was let go of
    // in the meantime must not run them.)
    if (testing || checking) await new Promise((resolve) => setTimeout(resolve, 60));
    if (disposed) return;
    if (process.env.NODE_ENV !== 'production' && checking) (await import('./dev/check.ts')).run({ room, poseCamera: (cam, p, z, look = 'screen') => poseCamera(cam, p, z, closes[look as CloseLook]), camera, tall });
    if (process.env.NODE_ENV !== 'production' && testing) await (await import('./dev/selftest.ts')).run(api);
  }

  function export_api(value: unknown) {
    if (dev) (window as unknown as { __room?: unknown }).__room = value;
  }

  start().catch((error) => fail('error', error));

  return {
    goToStop: (index, withFocus = false) => {
      woke();
      goToStop(index);
      // A number key: the object's button gets the keyboard on arriving, so Enter chooses it.
      if (withFocus && index >= 1 && index <= STOPS && !still) { focusTarget = firstTarget(index); overlayAsked = true; }
    },
    choose: (id) => { woke(); choose(id, undefined, true); },
    open: (id, window) => { woke(); open(id, window ?? null); },
    close: (levels) => closeLevels(levels),
    stepFrame: (way) => { woke(); stepFrame(way); },
    stepBook: (way) => { woke(); stepBook(way); },
    noteWindow: (window) => { if (deskWindow !== window) { deskWindow = window; say(); } },
    hoverBook: (slug) => { if (inRow()) { if (slug && !byMouse) { woke(); bringBook(slug); } } else if (opened === 'shelf' && !mouse.over) { room.setHover(slug ? 'photobooks' : null, slug, { instant: calm() }); woke(); } },
    setLight,
    setRecord: (art) => { room.setRecord(art); wanted = Math.max(wanted, 2); },
    setPlaying: (on) => { room.setPlaying(on); woke(); },
    saveWideView,
    stopNow,
    dispose() {
      if (disposed) return;
      tellReading(null);
      disposed = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      off.abort();
      syncLock();
      syncCalm();
      if (watcher) watcher.disconnect();
      try { room.dispose(); } catch (error) { console.warn(error); }
      try { finish.dispose(); } catch (error) { console.warn(error); }
      try { release(renderer); } catch (error) { console.warn(error); }
      canvas.remove();
      track.style.height = '';
      fader.style.opacity = '0';
      for (const el of [desk, journal, shelf, frameEl, filmsEl]) el.hidden = true;
      for (const { el } of targets) { el.dataset.seen = 'false'; el.dataset.on = 'false'; }
      if (poster) { poster.style.transition = ''; poster.style.opacity = ''; poster.style.visibility = ''; }
      for (const key of ['still', 'ui', 'calm', 'locked', 'debug']) delete root.dataset[key];
      // No other page of the site looks after its own scroll position, so the browser gets the
      // job back. (Putting back a remembered value would hand 'manual' on from visit to visit.)
      try { history.scrollRestoration = 'auto'; } catch { /* not ours to insist on */ }
      export_api(undefined);
    },
  };
}
