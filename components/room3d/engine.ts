// The 3D room's page code as one function: startRoom(options) returns a handle, and
// handle.dispose() undoes everything. No React here. The room itself (what is in it and how it
// is drawn) is scene/room.js; this file walks the camera along the route as the page scrolls,
// and holds the notes, the links and the two step-in views on their objects.
//
// Who owns what: React (RoomShell) makes the elements and keeps the few things that change a
// few times a minute. This file owns every frame. It writes transforms and opacity straight
// onto the elements it was handed, and tells React only when one of the values in RoomState
// changes.
//
// Address options (all for testing; the page works without any):
//   light=day|evening   without it, follows the system's light or dark setting
//   p=0..1              where along the route to start (0 the room, 0.2 computer, 0.4 notebook,
//                       0.6 shelf, 0.8 turntable, 1 projector). A #section in the address does the same.
//   open=about|projects starts at the computer with that window open
//   step=journal        starts at the notebook, stepped in
//   still=1             draws exactly that moment, moves nothing and hides the controls (the notes too;
//                       the sandbox prototype kept the note, ui=1 brings it back here)
//   ui=1                with still=1, shows the dock, the notes and the buttons anyway
//   calm=1              behaves as for people who asked for less motion (cuts between stops)
//   quality=high|low    without it, touch devices get low and everything else gets high
//   bare=1              with open= or step=, leaves the page's own window out, to see the view behind it
//   keep=1              never falls back to the picture for slow frames (for measuring a slow machine)
//   master=1            with still=1, the wide view through the lens the opening picture is taken with
//   debug=1             shows the frame-rate readout
//   check=1, test=1     development only: see dev/check.ts and dev/selftest.ts
import * as THREE from 'three';
import { buildRoom, setupRenderer, type Light, type RoomWords, type Triple, type View } from './scene/room.js';
import { createFinish } from './scene/finish.js';
import {
  LEGS, clamp01, smooth, through1, ontoQuad, widenFov, layoutTrack, yOfProgress, progressOfY, springStep, stopNear,
  leanOffset, type Point2, type Route, type Track,
} from '../../lib/roomRoute.ts';
import { framesTooSlow } from '../../lib/roomSupport.ts';
import type { RoomStop, RoomView } from '../../lib/studioHotspots.ts';

export type WindowName = 'about' | 'projects';
type Opened = WindowName | 'journal' | null;

export type RoomState = {
  stop: number;               // 0 the wide view, 1 to 5 a stop, -1 on the way between two
  opened: WindowName | null;  // the window open on the computer
  steppedIn: boolean;         // the journal is open on the notebook
  light: Light;
  away: boolean;              // the camera has left the wide view
  top: boolean;               // the camera rests at the very top of the route
  ready: boolean;             // the first 3D picture has been drawn
};

export type RoomElements = {
  root: HTMLElement;
  mount: HTMLElement;                 // the canvas is put in here
  track: HTMLElement;                 // the tall element that gives the page its scroll length
  fader: HTMLCanvasElement;
  poster: HTMLElement | null;
  win: HTMLElement;                   // the window laid over the monitor
  minimize: HTMLElement;
  winFocus: () => HTMLElement | null; // what takes the keyboard when the window opens: its link to the full page
  journal: HTMLElement;               // the entry laid over the notebook
  journalFocus: HTMLElement;
  spots: (HTMLElement | null)[];      // one per stop, in route order: a link and its note
  dock: HTMLElement;
  readout: HTMLElement | null;
};

export type RoomOptions = {
  elements: RoomElements;
  params: URLSearchParams;
  hash: string;
  words: RoomWords;
  films: { title: string; line: string }[];
  wideView: RoomView & { portrait: RoomView };
  stops: RoomStop[];
  route: Route;
  stopOfHash: (hash: string) => number;
  hashOfStop: (stop: number, opened: WindowName | null) => string;
  onState: (state: RoomState) => void;
  onFail: (reason: 'context' | 'slow' | 'error', error?: unknown) => void;
  onEnter: (stop: number) => void;    // Enter was pressed at a stop with nothing focused
  dev: boolean;
};

export type RoomHandle = {
  goToStop: (index: number, focusLink?: boolean) => void;
  openWindow: (name: WindowName) => void;
  closeWindow: () => void;
  stepIn: () => void;                 // the journal
  stepOut: () => void;
  setLight: (mode: Light) => void;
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
type Leg = { position: THREE.CatmullRomCurve3; along: number[]; turn: number[]; tilt: number[]; reach: number[]; fov: number[] };

// What the two development tools (and the browser's console, as window.__room) are handed.
export type DevApi = {
  room: ReturnType<typeof buildRoom>;
  camera: THREE.PerspectiveCamera;
  canvas: HTMLCanvasElement;
  renderer: THREE.WebGLRenderer;
  ROUTE: Route;
  routeAt: (p: number, out: { position: THREE.Vector3; target: THREE.Vector3; fov: number }) => unknown;
  closes: Record<'screen' | 'journal', Close>;
  poseCamera: (cam: THREE.PerspectiveCamera, p: number, z: number) => void;
  calm: () => boolean;
  elements: RoomElements;
  state: () => { p: number; goal: number; stop: number; opened: string | null; zoom: number; light: Light; tall: boolean; pictures: number; wanted: number; tweening: boolean; locked: boolean; lean: { turn: number; tilt: number } };
  goToStop: (index: number) => void;
  openWindow: (name: WindowName) => void;
  stepIn: () => void;
  closeWindow: () => void;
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
  const { elements, params, words, films, route: ROUTE, onState, onFail, dev } = options;
  const { root, mount, track, fader, poster, win, journal, readout } = elements;
  const off = new AbortController();
  made.off = off;
  const signal = off.signal;
  let disposed = false;

  // ---- the address ----------------------------------------------------------------------------

  const still = params.get('still') === '1';
  const testing = dev && params.get('test') === '1';
  const checking = dev && params.get('check') === '1';
  const master = still && params.get('master') === '1';
  const keep = params.get('keep') === '1';
  const bare = params.get('bare') === '1';
  const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
  const calmQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const calmAsked = params.get('calm') === '1';
  const calm = () => calmAsked || calmQuery.matches;
  const askedLight = params.get('light');
  const lightFromAddress = askedLight === 'day' || askedLight === 'evening';
  let light: Light = lightFromAddress ? (askedLight as Light) : (darkQuery.matches ? 'evening' : 'day');
  const openParam = params.get('open');
  const askedOpen: Opened = openParam === 'about' || openParam === 'projects' ? openParam : params.get('step') === 'journal' ? 'journal' : null;
  const hashStop = options.stopOfHash(options.hash);
  const askedP = askedOpen ? (askedOpen === 'journal' ? 0.4 : 0.2) : params.has('p') ? parseFloat(params.get('p') || '') : hashStop > 0 ? hashStop / LEGS : NaN;
  const hasP = Number.isFinite(askedP);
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
  let sharpnessCap = 2;
  const sharpness = () => Math.min(window.devicePixelRatio || 1, sharpnessCap);
  renderer.setPixelRatio(sharpness());
  renderer.info.autoReset = false;
  setupRenderer(renderer);
  if (dev) console.log('three revision ' + THREE.REVISION + ', quality ' + quality);
  const built = performance.now();
  let wanted = 3; // frames still to draw; the page only draws when something changed
  const views: View[] = [options.wideView, ...options.stops];
  const room = buildRoom({
    light, still, quality, content: words, views,
    onChange: () => { wanted = Math.max(wanted, 3); },
    onPictureError: (name, src) => console.warn('picture "' + name + '" could not be loaded from ' + src + '; its drawing is shown instead'),
  });
  made.room = room;
  if (dev) console.log('room built in ' + Math.round(performance.now() - built) + ' ms');
  const finish = createFinish(renderer, quality === 'low' ? { samples: 2, glowLevels: 3 } : { samples: 4, glowLevels: 5 });
  made.finish = finish;
  const camera = new THREE.PerspectiveCamera(30, 1.6, 0.1, 400);

  // The notes hang on the points in lib/studioHotspots.ts. The room works out its own; if the
  // furniture is ever moved, this says so, so a note cannot be left hanging in the air.
  if (dev) {
    for (const stop of options.stops) {
      const own = room.handles.anchors[stop.id];
      if (Math.hypot(own[0] - stop.anchor[0], own[1] - stop.anchor[1], own[2] - stop.anchor[2]) > 0.005) {
        console.warn('the ' + stop.id + ' note hangs on ' + JSON.stringify(stop.anchor) + ' in lib/studioHotspots.ts, but the room has that object at ' + JSON.stringify(own.map((n) => +n.toFixed(4))));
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
      const points: RoomView[] = [stopView(leg), ...vias[leg], stopView(leg + 1)];
      const position = new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(...q.position)), false, 'centripetal');
      const PER = 120;
      position.arcLengthDivisions = PER * (points.length - 1);
      const lengths = position.getLengths();
      const total = lengths[lengths.length - 1] || 1;
      const along = points.map((q, k) => lengths[k * PER] / total);
      const turn: number[] = [], tilt: number[] = [], reach: number[] = [], fov: number[] = [];
      points.forEach((q, k) => {
        offset.set(q.target[0] - q.position[0], q.target[1] - q.position[1], q.target[2] - q.position[2]);
        const d = offset.length();
        let a = Math.atan2(offset.x, offset.z);
        // Always the short way round from the point before.
        if (k > 0) while (a - turn[k - 1] > Math.PI) a -= 2 * Math.PI;
        if (k > 0) while (a - turn[k - 1] < -Math.PI) a += 2 * Math.PI;
        turn.push(a); tilt.push(Math.asin(offset.y / d)); reach.push(d); fov.push(q.fov);
      });
      curves.push({ position, along, turn, tilt, reach, fov });
    }
  }

  type Pose = { position: THREE.Vector3; target: THREE.Vector3; fov: number };
  // Where the camera is for a scroll position p (0 to 1). Each fifth of p is one leg; inside a
  // leg the camera rests, eases away, passes the via points and eases into the next stop.
  function routeAt(p: number, out: Pose): Pose {
    const x = clamp01(p) * LEGS;
    const leg = Math.min(LEGS - 1, Math.floor(x)), local = x - leg;
    const from = leg === 0 ? ROUTE.restTop : ROUTE.rest, to = 1 - ROUTE.rest;
    const e = smooth(clamp01((local - from) / (to - from)));
    const c = curves[leg];
    c.position.getPointAt(e, out.position);
    const turn = through1(c.along, c.turn, e), tilt = through1(c.along, c.tilt, e), reach = through1(c.along, c.reach, e);
    out.target.set(Math.sin(turn) * Math.cos(tilt), Math.sin(tilt), Math.cos(turn) * Math.cos(tilt)).multiplyScalar(reach).add(out.position);
    out.fov = through1(c.along, c.fov, e);
    return out;
  }

  // The two close looks: at the monitor when About or Projects is open, and straight down at
  // the notebook when the Journal is stepped into. Each has the four corners (in the room) of
  // the part the page's own element covers, and the size that element is laid out at.
  const UP = new THREE.Vector3(0, 1, 0);
  const newClose = (): Close => ({ position: new THREE.Vector3(), target: new THREE.Vector3(), up: UP.clone(), fov: 40, quad: [], width: 800, height: 450 });
  const closes = { screen: newClose(), journal: newClose() };
  let close = closes.screen; // the one in use (it stays while the camera pulls back)

  function buildClose() {
    const height = canvas.clientHeight || window.innerHeight;
    {
      const set = tall ? ROUTE.close.tall : ROUTE.close.wide;
      const screen = room.handles.screen;
      const [u0, u1, v0, v1] = set.frame;
      const w = (u1 - u0) * screen.width, h = (v1 - v0) * screen.height;
      // Far enough for the frame to fit both ways.
      const tallness = Math.max(h / set.fill[1], w / (set.fill[0] * camera.aspect));
      const distance = tallness / 2 / Math.tan(THREE.MathUtils.degToRad(set.fov) / 2);
      const c = closes.screen;
      c.target.fromArray(screen.point((u0 + u1) / 2, (v0 + v1) / 2));
      c.position.copy(c.target).addScaledVector(scratch.fromArray(screen.normal), distance);
      c.fov = set.fov;
      const [a0, a1, b0, b1] = set.window;
      c.quad = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]].map(([u, v]) => new THREE.Vector3(...screen.point(u, v)));
      // The window is laid out at the size it has in the close view, so its text is sharp there.
      const pixels = height / tallness;
      c.width = Math.round((a1 - a0) * screen.width * pixels);
      c.height = Math.round((b1 - b0) * screen.height * pixels);
    }
    {
      const set = tall ? ROUTE.journal.tall : ROUTE.journal.wide;
      const [tl, tr, br, bl] = room.handles.notebook.corners.map((corner) => new THREE.Vector3(...corner));
      const across = tr.clone().sub(tl), down = bl.clone().sub(tl);
      const w = across.length(), h = down.length();
      const tallness = Math.max(h / set.fill[1], w / (set.fill[0] * camera.aspect));
      const distance = tallness / 2 / Math.tan(THREE.MathUtils.degToRad(set.fov) / 2);
      const c = closes.journal;
      c.target.copy(tl).add(tr).add(br).add(bl).multiplyScalar(0.25);
      const normal = across.clone().cross(down).normalize();
      if (normal.y < 0) normal.negate();
      c.position.copy(c.target).addScaledVector(normal, distance);
      c.up.copy(down).negate().normalize(); // the top of the page is "up" in the picture
      c.fov = set.fov;
      const pixels = height / tallness;
      if (tall) {
        // An upright phone: the pages are too small to read on, so the entry takes most of the window.
        c.quad = null;
        c.width = Math.round((canvas.clientWidth || window.innerWidth) * 0.92);
        c.height = Math.round(height * 0.74);
      } else {
        c.quad = [tl, tr, br, bl];
        c.width = Math.round(w * pixels);
        c.height = Math.round(h * pixels);
      }
    }
  }

  // ---- state ----------------------------------------------------------------------------------

  let pGoal = 0;       // where the scroll position says the camera should be
  let pShown = 0;      // where it is: follows pGoal with a little smoothing
  let opened: Opened = null;
  let vShown = 0;      // how fast pShown is moving, in p a second
  let zoom = 0;        // 0 at the stop's distance, 1 close to the screen or the notebook
  let lockUntil = 0;   // a moment after a window closes, scrolling is still swallowed
  let cameraMoved = true, overlayAsked = true, focusAsked = false;
  let focusSpot = 0;   // the stop whose link gets the keyboard once it shows
  let pictures = 0;
  const at: Pose = { position: new THREE.Vector3(), target: new THREE.Vector3(), fov: 30 };
  const lean = { turn: 0, tilt: 0 };
  const mouse = { x: 0, y: 0, over: false };

  const closeStop = (name: Opened) => (name === 'journal' ? 2 : 1);
  // Is the camera standing at a stop (anywhere in that stop's rest)?
  const atStop = (index: number) => Math.abs(pShown * LEGS - index) < ROUTE.rest - 0.02;
  const goalAtStop = (index: number) => Math.abs(pGoal * LEGS - index) < ROUTE.rest - 0.02;
  // A scroll key first closes the window, and for a moment after it the keys still scroll
  // nothing. (The wheel and the finger are never held back: see "the wheel and the finger".)
  const locked = () => opened !== null || performance.now() < lockUntil;
  // Which stop the camera is at (or near enough to call it), or -1 on the way between two.
  const stopNow = () => stopNear(pShown, ROUTE.rest);

  const said: Partial<RoomState> = {};
  function say() {
    const next: RoomState = {
      stop: stopNow(), opened: opened === 'journal' ? null : opened, steppedIn: opened === 'journal', light,
      away: pShown > 0.03, top: pShown < 0.012 && pGoal < 0.012 && !opened, ready: pictures > 0,
    };
    let changed = false;
    for (const key of Object.keys(next) as (keyof RoomState)[]) if (said[key] !== next[key]) changed = true;
    if (!changed) return;
    const stopChanged = said.stop !== next.stop || said.opened !== next.opened;
    Object.assign(said, next);
    onState(next);
    if (stopChanged) noteAddress(next);
  }

  // Passing a stop puts its section in the address, without adding an entry to the history.
  let lastHash: string | null = null;
  function noteAddress(state: RoomState) {
    if (still || checking || state.stop < 0) return;
    const hash = options.hashOfStop(state.stop, state.opened);
    if (hash === lastHash) return;
    lastHash = hash;
    if ((location.hash.replace(/^#/, '') || '') === hash) return;
    try { history.replaceState(history.state, '', location.pathname + location.search + (hash ? '#' + hash : '')); } catch { /* the address is a nicety */ }
  }

  // Puts a camera where the route has it for scroll position p, moved `z` of the way (0 to 1)
  // towards a close look, and leaned a little toward the mouse.
  function poseCamera(cam: THREE.PerspectiveCamera, p: number, z: number, to: Close = close, leanBy: { turn: number; tilt: number } | null = null) {
    routeAt(p, at);
    let fov = at.fov;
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
      at.target.lerp(to.target, e);
      fov += (to.fov - fov) * e;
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
    track.style.height = (height + scrollMap.total) + 'px';
  }
  const yOf = (p: number) => yOfProgress(scrollMap, p);
  const readScroll = () => progressOfY(scrollMap, window.scrollY);

  type Tween = { from: number; to: number; toP: number; start: number; duration: number };
  let tween: Tween | null = null; // a scroll the page is doing itself, for a key or a dock link
  // The scroll position is read once a frame (see frame), not in the scroll event: the two can
  // fall in either order, and reading it there keeps the camera exactly one frame behind at most.
  function followScroll() {
    const p = readScroll();
    if (p === pGoal) return;
    pGoal = p;
    woke();
  }

  // Goes to a stop. One leg away or less, the page's own scroll position glides there, so the
  // camera takes the same path it would under a finger. Further than that, the picture
  // cross-fades to the stop: racing through two or more legs would whip the room past.
  function goToStop(index: number, { keepWindow = false } = {}) {
    if (!keepWindow && opened) closeWindow(false);
    const p = index / LEGS;
    if (still) { pGoal = pShown = p; cameraMoved = true; return; }
    const y = yOf(p);
    if (calm()) { tween = null; window.scrollTo(0, y); pGoal = p; return; }
    const legs = Math.abs(p - readScroll()) * LEGS;
    if (legs < 0.004 && Math.abs(p - pShown) * LEGS < 0.004) { tween = null; return; }
    if (Math.max(legs, Math.abs(p - pShown) * LEGS) > ROUTE.jumpLegs) {
      tween = null;
      window.scrollTo(0, y);
      pGoal = p;
      cut(() => { pShown = p; vShown = 0; if (!opened) zoom = 0; });
      return;
    }
    tween = { from: window.scrollY, to: y, toP: p, start: performance.now(), duration: 900 + 1600 * legs };
  }

  function stepTween(now: number) {
    if (!tween) return false;
    const t = clamp01((now - tween.start) / tween.duration);
    const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    window.scrollTo(0, tween.from + (tween.to - tween.from) * e);
    pGoal = readScroll();
    if (t >= 1) tween = null;
    return true;
  }

  let lastCut = -1e9;
  function stepScroll(dt: number, now: number) {
    if (calm()) {
      // No gliding: the picture is always one of the stops, the nearest to the scroll position.
      const stop = Math.round(pGoal * LEGS) / LEGS;
      if (stop !== pShown) cut(() => { pShown = stop; vShown = 0; });
      return false;
    }
    if (pGoal === pShown && vShown === 0) return false;
    // The scroll position has run far ahead (End, Home, a hard flick): cross-fade, do not race.
    if (Math.abs(pGoal - pShown) * LEGS > ROUTE.jumpLegs && !tween && now - lastCut > 700) {
      cut(() => { pShown = pGoal; vShown = 0; });
      return true;
    }
    const next = springStep({ p: pShown, v: vShown }, pGoal, dt, ROUTE);
    pShown = next.p; vShown = next.v;
    cameraMoved = true;
    return true;
  }

  function stepZoom(dt: number) {
    // A window can only be open at its own stop. If the camera has been taken somewhere else
    // with one open (whatever the cause), close it, so the page is never left locked on nothing.
    if (opened && !tween && !atStop(closeStop(opened)) && !goalAtStop(closeStop(opened))) closeWindow(false);
    const goal = opened && atStop(closeStop(opened)) ? 1 : 0;
    if (zoom === goal) return false;
    if (calm()) { cut(() => { zoom = goal; }); return false; }
    const step = dt / ROUTE.close.seconds;
    zoom = goal > zoom ? Math.min(goal, zoom + step) : Math.max(goal, zoom - step);
    cameraMoved = true;
    return true;
  }

  // At a stop, with nothing open, the view leans a few degrees toward the mouse and settles
  // back. Never at the wide view, which does not move.
  function stepLean(dt: number) {
    const x = pShown * LEGS, index = Math.round(x);
    const may = mouse.over && !calm() && !opened && zoom === 0 && !tween && index >= 1 && Math.abs(x - index) < 0.01 && pGoal === pShown;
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

  // ---- stepping in: the windows on the computer, the journal on the notebook --------------------

  // Stepping in to something shown inside the room adds one entry to the browser's history, so
  // Back closes it. Closing it any other way takes that entry away again.
  let pushed = false, ignorePop = 0;
  function pushIn() {
    if (still || pushed) return;
    try { history.pushState({ ...(history.state || {}), roomIn: true }, ''); pushed = true; } catch { /* no history, no harm */ }
  }
  function popIn() {
    if (!pushed) return;
    pushed = false;
    ignorePop++;
    history.back();
  }
  window.addEventListener('popstate', () => {
    if (ignorePop > 0) ignorePop--;
    else if (pushed) { pushed = false; closeWindow(true, false); }
    else return;
    // The step back has put the address back to what it was before the window opened, which
    // can be another stop's. Write where the camera really is.
    lastHash = null;
    if (said.stop !== undefined) noteAddress(said as RoomState);
  }, { signal });

  // Opens About or Projects, or the journal: goes to the stop if the camera is elsewhere, then
  // moves close. Switching between About and Projects while close only swaps the page.
  function open(name: Exclude<Opened, null>) {
    if (opened && closeStop(opened) !== closeStop(name)) closeWindow(false);
    const first = opened === null;
    opened = name;
    close = name === 'journal' ? closes.journal : closes.screen;
    syncLock();
    focusAsked = first; // once it can be used, the keyboard is put inside it
    focusSpot = 0;
    const index = closeStop(name);
    if (still) { pGoal = pShown = index / LEGS; zoom = 1; cameraMoved = true; say(); return; }
    if (first) pushIn();
    if (!atStop(index) || !goalAtStop(index)) goToStop(index, { keepWindow: true });
    if (first) woke();
    overlayAsked = true;
    wanted = Math.max(wanted, 1);
    say();
  }

  // Minimize, Esc, Back or a scroll: it closes and the camera pulls back to the stop's distance.
  function closeWindow(giveFocusBack = true, fixHistory = true) {
    if (!opened) return;
    const index = closeStop(opened);
    const inside = win.contains(document.activeElement) || journal.contains(document.activeElement);
    opened = null;
    focusAsked = false;
    lockUntil = performance.now() + 450;
    if (still) zoom = 0;
    if (fixHistory) popIn();
    if (giveFocusBack && inside) {
      // The keyboard goes back to the object's link, as soon as that link shows again.
      (document.activeElement as HTMLElement | null)?.blur();
      focusSpot = index;
    }
    cameraMoved = true;
    overlayAsked = true;
    say();
  }

  // ---- what lies over the picture: links, notes, the window, the journal ------------------------

  const spots = elements.spots.map((el, i) => el && {
    el,
    link: el.querySelector<HTMLElement>('[data-dot]'),
    note: el.querySelector<HTMLElement>('[data-note]'),
    point: new THREE.Vector3(...options.stops[i].anchor),
    anchor: options.stops[i].anchor as Triple,
    size: null as null | [number, number],
  });
  const projected = new THREE.Vector3();

  // A point of the room in page pixels, or null when it is behind the camera.
  function toPage(point: THREE.Vector3, box: DOMRect): Point2 | null {
    projected.copy(point).project(camera);
    if (projected.z > 1 || projected.z < -1) return null;
    return [(projected.x + 1) / 2 * box.width + box.left, (1 - projected.y) / 2 * box.height + box.top];
  }

  function layOnto(el: HTMLElement, c: Close, box: DOMRect, z: number, asked: boolean, focusOn: () => HTMLElement | null) {
    // While it is not the opened thing (fading in or out, or closed), it takes no click and no Tab.
    if (el.inert !== !asked) el.inert = !asked;
    const show = !bare && z > 0.35;
    let corners: (Point2 | null)[] | null = null;
    if (show) {
      if (c.quad) corners = c.quad.map((corner) => toPage(corner, box));
      else {
        const x0 = box.left + (box.width - c.width) / 2, y0 = box.top + Math.max(56, (box.height - c.height) / 2 - 10);
        corners = [[x0, y0], [x0 + c.width, y0], [x0 + c.width, y0 + c.height], [x0, y0 + c.height]];
      }
    }
    if (show && corners && corners.every(Boolean)) {
      el.hidden = false;
      el.style.width = c.width + 'px';
      el.style.height = c.height + 'px';
      el.style.fontSize = Math.min(20, Math.max(13.5, c.width / (c === closes.journal ? 58 : 44))).toFixed(1) + 'px';
      el.style.transform = ontoQuad(c.width, c.height, corners as Point2[]);
      const strength = clamp01((z - 0.45) / 0.45);
      el.style.opacity = strength.toFixed(3);
      el.style.pointerEvents = strength > 0.6 && asked ? 'auto' : 'none';
      if (focusAsked && strength > 0.6 && asked && !still) { focusAsked = false; focusOn()?.focus({ preventScroll: true }); }
    } else if (!el.hidden) {
      el.hidden = true;
    }
  }

  let focusTries = 0;
  function layoutOverlays() {
    overlayAsked = false;
    let overlayAgain = false;
    const box = canvas.getBoundingClientRect();
    const stop = stopNow();
    // Notes stay above the dock (or the bottom of the window when the dock is hidden).
    const dockTop = elements.dock.getBoundingClientRect().top;
    const floorY = dockTop > 0 ? dockTop : Math.min(box.bottom, window.innerHeight);
    const covered = zoom >= 0.12 || opened !== null;

    spots.forEach((spot, i) => {
      if (!spot) return;
      const index = i + 1;
      const at2 = covered ? null : toPage(spot.point, box);
      // A link shows only while its object can be seen: in front of the camera, inside the
      // picture, and not behind furniture or a plant.
      const seen = !!at2 && at2[0] > box.left + 6 && at2[0] < box.right - 6 && at2[1] > box.top + 6 && at2[1] < floorY - 4 && !room.hidden(spot.anchor, camera);
      const on = seen && stop === index;
      if (spot.el.dataset.seen !== String(seen)) spot.el.dataset.seen = String(seen);
      if (spot.el.dataset.on !== String(on)) spot.el.dataset.on = String(on);
      // One that is fading out stays where it was; only one that shows follows its object.
      if (!seen || !at2) return;
      spot.el.style.transform = 'translate(' + at2[0].toFixed(1) + 'px,' + at2[1].toFixed(1) + 'px)';
      if (on && spot.note) {
        // The note opens above its object and is kept whole inside the window and above the dock.
        const size = spot.size || (spot.size = [spot.note.offsetWidth, spot.note.offsetHeight]);
        const [w, h] = size;
        const above = at2[1] - h - 20 >= box.top + 50;
        let x = Math.min(box.right - w - 10, Math.max(box.left + 10, at2[0] - w / 2));
        let y = at2[1] - h - 20;
        if (!above) {
          // No room above (the object is high in the picture): beside it, where there is room.
          x = at2[0] - w - 26 >= box.left + 10 ? at2[0] - w - 26 : Math.min(box.right - w - 10, at2[0] + 26);
          y = Math.min(floorY - h - 10, Math.max(box.top + 50, at2[1] - 24));
        }
        spot.note.style.transform = 'translate(' + (x - at2[0]).toFixed(1) + 'px,' + (y - at2[1]).toFixed(1) + 'px)';
      }
      if (focusSpot === index && on && spot.link && !still) {
        // A link that has only just come into sight may not take the keyboard in the same
        // moment, so this is tried again on the next few frames until it has.
        spot.link.focus({ preventScroll: true });
        if (document.activeElement === spot.link || ++focusTries > 30) { focusSpot = 0; focusTries = 0; }
        else overlayAgain = true;
      }
    });

    syncLock();

    // The window and the journal: laid over the monitor and the notebook, fading in as the
    // camera gets close.
    const z = smooth(zoom);
    layOnto(win, closes.screen, box, close === closes.screen ? z : 0, opened === 'about' || opened === 'projects', elements.winFocus);
    layOnto(journal, closes.journal, box, close === closes.journal ? z : 0, opened === 'journal', () => elements.journalFocus);
    if (overlayAgain) overlayAsked = true;
    say();
  }

  // ---- controls -------------------------------------------------------------------------------

  function setLight(mode: Light) {
    light = mode;
    room.setLight(mode);
    wanted = Math.max(wanted, 2);
    overlayAsked = true;
    say();
  }

  const SCROLL_KEYS = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '];
  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target instanceof Element ? event.target : null;
    if (target && target.closest('input, textarea, select, [contenteditable="true"]')) return;
    const key = event.key.toLowerCase();
    // Keys that scroll the page: with a window open they close it first, and scroll nothing.
    if (SCROLL_KEYS.includes(event.key)) {
      if (event.key === ' ' && target && target.closest('button, a')) return;
      // Inside the journal or a long window, the keys scroll the text itself.
      if (target && (journal.contains(target) || win.contains(target)) && scrollsItself(pageOf(event))) return;
      if (locked()) { event.preventDefault(); closeWindow(); }
      // Home and End are a jump to the first and the last stop: the page does it itself (a
      // cross-fade), or the browser's own scroll would race the camera through the whole room.
      else if (event.key === 'Home' || event.key === 'End') { event.preventDefault(); goToStop(event.key === 'Home' ? 0 : LEGS); }
      else if (calm()) {
        // Less motion: a scroll key is one step to the next or the last stop.
        event.preventDefault();
        calmStep(event.key === 'ArrowUp' || event.key === 'PageUp' || (event.key === ' ' && event.shiftKey) ? -1 : 1);
      }
      else tween = null;
      return;
    }
    if (event.repeat) return;
    if (key === 'escape') { if (opened) closeWindow(); else goToStop(0); }
    else if (key === 'enter') {
      // On a link or a button, Enter is the browser's own click.
      if (target && target.closest('a, button')) return;
      const stop = stopNow();
      if (opened || stop >= 1) options.onEnter(stop);
    }
    else if (key === 'd') setLight('day');
    else if (key === 'e') setLight('evening');
    else if (key === '0') goToStop(0);
    // The number keys are the sections in dock order; React knows which is which (see RoomShell).
  }, { signal });

  // The wheel and the finger. They always scroll the page: nothing here ever stops a scroll
  // (every listener is passive), and pinching or ctrl+wheel to zoom is left alone. With a
  // window open the first movement also closes it, unless it is over a long page inside the
  // window, which then scrolls itself.
  const pageOf = (event: Event): HTMLElement | null => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return null;
    const holder = win.contains(target) ? win : journal.contains(target) ? journal : null;
    return holder ? holder.querySelector<HTMLElement>('[data-scrolls]') : null;
  };
  const scrollsItself = (page: HTMLElement | null) => !!page && page.scrollHeight > page.clientHeight + 1; // a long page scrolls itself
  let touchY: number | null = null;
  function syncLock() {
    const on = locked() && !disposed;
    if (root.dataset.locked !== String(on)) root.dataset.locked = String(on);
  }
  window.addEventListener('wheel', (event) => {
    if (event.ctrlKey || event.metaKey) return; // zooming, not scrolling
    if (opened) { if (!scrollsItself(pageOf(event))) closeWindow(); return; }
    // The visitor takes over from a scroll the page was doing for a key or a dock link. (Not in
    // its first moments: the tail of an earlier flick must not cancel a key that was just pressed.)
    if (tween && performance.now() - tween.start > 180) tween = null;
  }, { passive: true, signal });
  window.addEventListener('touchstart', (event) => {
    touchY = event.touches.length === 1 ? event.touches[0].clientY : null;
    if (!opened) tween = null;
  }, { passive: true, signal });
  window.addEventListener('touchmove', (event) => {
    if (!opened || event.touches.length !== 1 || touchY === null || scrollsItself(pageOf(event))) return;
    if (Math.abs(event.touches[0].clientY - touchY) > 10) closeWindow();
  }, { passive: true, signal });

  // Less motion: the picture only ever shows a stop, the one nearest to the scroll position
  // (see stepScroll). The wheel and the finger scroll as usual; a scroll key is one step to
  // the next stop.
  function calmStep(direction: number) {
    const here = Math.round(pGoal * LEGS);
    const next = Math.min(LEGS, Math.max(0, here + direction));
    if (next !== here) goToStop(next);
  }
  const syncCalm = () => { root.dataset.calm = String(calm()); };
  syncCalm();

  if (!lightFromAddress) darkQuery.addEventListener('change', (e) => setLight(e.matches ? 'evening' : 'day'), { signal });
  calmQuery.addEventListener('change', () => { syncCalm(); cameraMoved = true; }, { signal });

  // ---- the mouse and the finger on the picture --------------------------------------------------

  const ndc = { x: 0, y: 0 };
  function toNdc(event: MouseEvent) {
    const box = canvas.getBoundingClientRect();
    ndc.x = ((event.clientX - box.left) / box.width) * 2 - 1;
    ndc.y = 1 - ((event.clientY - box.top) / box.height) * 2;
    return ndc;
  }

  // A click or a tap on the monitor: on an icon it opens that window, anywhere else on the
  // screen it walks to the computer.
  canvas.addEventListener('click', (event) => {
    if (still) return;
    const hit = room.screenAt(toNdc(event), camera);
    if (!hit) return;
    const name = hit.icon ? hit.icon.toLowerCase() : null;
    if (name === 'about' || name === 'projects') open(name);
    else if (stopNow() !== 1 && !opened) goToStop(1);
    // On a phone the monitor is small at the stop and its icons are too small for a thumb, so
    // there a tap anywhere on the screen opens the icon it is nearest to.
    else if (tall && !opened) {
      const icons = room.handles.screen.icons;
      const nearest = icons.reduce((best, icon) => Math.abs((icon.u0 + icon.u1) / 2 - hit.u) < Math.abs((best.u0 + best.u1) / 2 - hit.u) ? icon : best, icons[0]);
      const near = nearest ? nearest.name.toLowerCase() : null;
      if (near === 'about' || near === 'projects') open(near);
    }
  }, { signal });

  // The room's own reactions to the mouse (plants, curtains, the lantern, the arrow on the
  // monitor): mouse only, and not for people who asked for less motion.
  let wasOver = false;
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || still) return;
    const point = toNdc(event);
    mouse.x = point.x; mouse.y = point.y; mouse.over = true;
    const hit = room.screenAt(point, camera);
    canvas.style.cursor = hit && (hit.icon || stopNow() !== 1) ? 'pointer' : '';
    if (calm()) return;
    const over = room.pointerMove(point, camera);
    if (over || wasOver) wanted = Math.max(wanted, 1);
    wasOver = !!over;
  }, { signal });
  canvas.addEventListener('pointerleave', () => { room.pointerLeave(); wasOver = false; mouse.over = false; canvas.style.cursor = ''; wanted = Math.max(wanted, 1); }, { signal });

  // ---- rest -----------------------------------------------------------------------------------

  // The small movements (the record, dust, steam, plants) are drawn at half rate and stop
  // after a while without anyone touching the page. Scrolling, glides and changes of light
  // always run at the full rate. When nothing changes, nothing is drawn.
  const REST_AFTER = 20000;
  let lastTouch = performance.now();
  function woke() { lastTouch = performance.now(); }
  for (const type of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart']) window.addEventListener(type, woke, { passive: true, signal });
  document.addEventListener('visibilitychange', woke, { signal });
  const lively = (now: number) => !still && !calm() && !document.hidden && now - lastTouch < REST_AFTER;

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
    drawn.w = w; drawn.h = h; drawn.ratio = ratio;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    finish.setSize();
    camera.aspect = w / Math.max(1, h);
    // Upright views are for windows clearly taller than wide; a nearly square one keeps the wide ones.
    const nowTall = camera.aspect < 0.8;
    if (nowTall !== tall || !curves.length) { tall = nowTall; buildCurves(); }
    buildClose();
    for (const spot of spots) if (spot) spot.size = null;
    // The page's height in pixels follows the picture's, so the scroll position that meant this
    // place no longer does. Stay at the same place on the route: put the page's scroll there.
    const keepP = tween ? tween.toP : pGoal;
    layTrack();
    if (started && !still) {
      tween = null;
      window.scrollTo(0, yOf(keepP));
      pGoal = keepP;
      pShown = calm() ? Math.round(keepP * LEGS) / LEGS : keepP;
      vShown = 0;
    }
    cameraMoved = true;
  }

  // If the graphics card takes the picture away, or frames stay slow after one drop in
  // sharpness, the room gives up and the still picture comes back. It does not try again.
  let failed = false;
  function fail(reason: 'context' | 'slow' | 'error', error?: unknown) {
    if (failed || disposed) return;
    failed = true;
    wanted = 0;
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

  const governor = { frames: 0, time: 0, steps: [1.5, 1.25, 1], dropped: false, on: !still && !testing && !checking };
  function watchSpeed(dt: number, drewLastFrame: boolean) {
    if (!governor.on || !drewLastFrame || document.hidden) return;
    governor.frames++;
    governor.time += dt;
    if (governor.frames < 90) return;
    const average = governor.time / governor.frames * 1000;
    governor.frames = 0; governor.time = 0;
    if (!framesTooSlow(average, displayMs)) { governor.on = false; return; }
    if (governor.dropped) {
      governor.on = false;
      console.warn('frames are still slow (' + average.toFixed(1) + ' ms)' + (keep ? '; keep=1, so the 3D room stays' : ': going back to the picture'));
      if (!keep) fail('slow');
      return;
    }
    governor.dropped = true;
    const next = governor.steps.find((step) => step < sharpness());
    if (next === undefined) return; // already at the lowest: one more reading decides
    sharpnessCap = next;
    console.log('slow frames (' + average.toFixed(1) + ' ms): sharpness down to ' + next + 'x');
    askSize();
  }

  // ---- the projector's film cards ---------------------------------------------------------------

  // While the camera is at the projector, the wall shows one film's title card after another.
  // For people who asked for less motion, and while the room rests, the card stays as it is:
  // one card per arrival.
  let filmAt = -1, filmIndex = -1, atFilms = false;
  function stepFilms(now: number) {
    const here = films.length > 0 && stopNow() === 5;
    const arrived = here && !atFilms;
    atFilms = here;
    if (!here) return;
    if (!arrived && (!lively(now) || now - filmAt < ROUTE.filmSeconds * 1000)) return;
    filmAt = now;
    filmIndex = (filmIndex + 1) % films.length;
    room.showCard(films[filmIndex]);
  }

  // ---- the opening picture ----------------------------------------------------------------------

  // The still picture covers the canvas until the first 3D frame is drawn, then fades away. The
  // swap waits a moment while a link has the keyboard, so nothing changes under a visitor
  // mid-step; but never once the camera has been asked to leave the wide view, and never for long.
  let posterGone = !poster, firstPictureAt = 0;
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
    for (const kind of kinds) {
      const cam = new THREE.PerspectiveCamera(kind.fov, kind.size[0] / kind.size[1], 0.1, 400);
      cam.position.set(...kind.view.position);
      cam.lookAt(new THREE.Vector3(...kind.view.target));
      cam.updateProjectionMatrix();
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
    if (!still) {
      followScroll();
      changing = stepTween(now) || changing;
      changing = stepScroll(dt, now) || changing;
      changing = stepZoom(dt) || changing;
      changing = stepLean(dt) || changing;
      stepFilms(now);
      const awake = lively(now);
      // (The small movements hold still while the room rests and for people who asked for less motion.)
      changing = room.update(now / 1000, { ambient: awake }) || changing; // true while the light changes or a nudged thing swings
      ambient = awake && tick % 2 === 0;
      syncLock(); // the short lock after a window closes runs out by itself
    }
    if (cameraMoved) placeCamera();
    if (changing || ambient) wanted = Math.max(wanted, 1);

    drewBefore = drewLast;
    drewLast = wanted > 0;
    if (wanted > 0) {
      wanted--;
      if ((changing || ambient) && !still) grainSeed = Math.floor(now / 1000 * 24) % 97;
      finish.render(room.scene, camera, room.look, grainSeed);
      pictures++;
      frames++;
      if (changing) busy++;
      if (pictures === 1) {
        if (dev) console.log('first picture after ' + Math.round(performance.now() - built) + ' ms');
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
      if (left) hidePoster(true);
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
    state: () => ({ p: +pShown.toFixed(4), goal: +pGoal.toFixed(4), stop: stopNow(), opened, zoom: +zoom.toFixed(3), light, tall, pictures, wanted, tweening: !!tween, locked: locked(), lean: { ...lean } }),
    goToStop, openWindow: (name: WindowName) => open(name), stepIn: () => open('journal'), closeWindow, yOf, readScroll,
    sleepNow: () => { lastTouch = -1e9; },
    views,
  };
  export_api(api);

  async function start() {
    // The camera's place is the page's scroll position, and this page sets it itself (from the
    // address, and when the window changes size). The browser must not also put back an old
    // scroll position when Back closes a window or the journal.
    history.scrollRestoration = 'manual';
    readDisplay();
    resize();
    started = true;
    if (still) pGoal = hasP ? clamp01(askedP) : 0;
    else if (hasP) { window.scrollTo(0, yOf(askedP)); pGoal = readScroll(); }
    else pGoal = readScroll();
    // Reduced motion shows stops only, from the first picture on.
    pShown = !still && calm() ? Math.round(pGoal * LEGS) / LEGS : pGoal;
    if (askedOpen) { open(askedOpen); if (calm()) zoom = 1; }
    placeCamera();
    layoutOverlays();
    // The opening picture is the wide view. Anywhere else, and in the tools, it is in the way.
    if (still || testing || checking || pShown !== 0 || camera.aspect < 0.8 || camera.aspect > 2.4) hidePoster(true);
    if (!still && !testing && !checking) {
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
    if (process.env.NODE_ENV !== 'production' && checking) (await import('./dev/check.ts')).run({ room, poseCamera: (cam, p, z) => poseCamera(cam, p, z, closes.screen), camera, tall });
    if (process.env.NODE_ENV !== 'production' && testing) await (await import('./dev/selftest.ts')).run(api);
  }

  function export_api(value: unknown) {
    if (dev) (window as unknown as { __room?: unknown }).__room = value;
  }

  start().catch((error) => fail('error', error));

  return {
    goToStop: (index, focusLink = false) => {
      woke();
      goToStop(index);
      // A number key: the object's link gets the keyboard on arriving, so Enter steps in.
      if (focusLink && index >= 1 && index <= LEGS && !still) { focusSpot = index; overlayAsked = true; }
    },
    openWindow: (name) => { woke(); open(name); },
    closeWindow: () => closeWindow(),
    stepIn: () => { woke(); open('journal'); },
    stepOut: () => closeWindow(),
    setLight,
    saveWideView,
    stopNow,
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      off.abort();
      syncLock();
      syncCalm();
      if (watcher) watcher.disconnect();
      if (pushed) { pushed = false; }
      try { room.dispose(); } catch (error) { console.warn(error); }
      try { finish.dispose(); } catch (error) { console.warn(error); }
      try { release(renderer); } catch (error) { console.warn(error); }
      canvas.remove();
      track.style.height = '';
      fader.style.opacity = '0';
      win.hidden = true;
      journal.hidden = true;
      for (const spot of spots) if (spot) { spot.el.dataset.seen = 'false'; spot.el.dataset.on = 'false'; }
      if (poster) { poster.style.transition = ''; poster.style.opacity = ''; poster.style.visibility = ''; }
      for (const key of ['still', 'ui', 'calm', 'locked', 'debug']) delete root.dataset[key];
      // No other page of the site looks after its own scroll position, so the browser gets the
      // job back. (Putting back a remembered value would hand 'manual' on from visit to visit.)
      try { history.scrollRestoration = 'auto'; } catch { /* not ours to insist on */ }
      export_api(undefined);
    },
  };
}
