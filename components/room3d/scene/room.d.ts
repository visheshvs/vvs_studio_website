// Types for what the page code uses of room.js. room.js itself stays plain JavaScript (it is
// the drawing code approved in the sandbox), so TypeScript reads this file in its place.
import type { Camera, Object3D, Scene, WebGLRenderer } from 'three';
import type { AppKind, DesktopApp, DesktopIcon, DesktopLayout, IconBox } from '../../../lib/roomDesktop.ts';
import type { Hung } from '../../../lib/galleryWall.ts';
import type { RoomBook } from '../../../lib/roomBooks.ts';

export type { AppKind, DesktopApp, DesktopIcon, DesktopLayout, IconBox, RoomBook };

export type Triple = [number, number, number];
export type Light = 'day' | 'evening';
export type Quality = 'high' | 'low';

// Where a camera stands, the point it looks at and its lens (degrees tall). `shift` is the
// share of the picture's height by which the horizon is drawn above the middle (a lens shift:
// the camera stays level). The room itself does not use it; the page's camera does.
export type View = { position: Triple; target: Triple; fov: number; shift?: number; portrait?: View };

type Picture = { src: string; at?: [number, number]; zoom?: number; season?: string };
// `more` are the other photos of the same place: the room shows one of them a day (lib/roomPictures.ts).
export type PictureChoice = { draw: string } | (Picture & { more?: Picture[] });

// The things a visitor can choose, and the stop each belongs to.
export type TargetId = 'screen' | 'notebook' | 'photobooks' | 'deck' | 'turntable' | 'records' | 'musicBooks' | 'gallery' | 'projector';
export type StopName = 'computer' | 'notebook' | 'shelf' | 'turntable' | 'gallery' | 'projector';
// `box` is the thing itself (for a button laid over it); `centre` is a point on it that can be seen.
export type Target = { id: TargetId; stop: StopName; box: Box; centre: Triple };

// The words and pictures shown in the room. Every part is optional.
export type RoomWords = {
  // The notebook's list on its right page (up to eight rows are drawn), its heading, and a
  // small boxed line at the foot of the list. The left page is empty.
  entries?: { date: string; title: string; href: string; external: boolean }[];
  listHeading?: string;
  substack?: string;
  // The monitor's desktop: the word in its menu bar, and where its icons are and what its dock holds.
  screen?: { menu: string; layout: DesktopLayout | null };
  // The photobooks on the shelf, newest first (see lib/roomBooks.ts).
  books?: RoomBook[];
  // A book font id (lora, garamond, ...) -> a font family the canvas can use. Without an
  // entry the room draws a near stand-in.
  fonts?: Record<string, string>;
  pictures?: Record<string, PictureChoice>;
  // The gallery wall's frames, in walking order.
  gallery?: Hung[];
};

export type Look = { glow: number; vignette: number; saturation: number; contrast: number };
export type Box = { min: Triple; max: Triple };
export type Ndc = { x: number; y: number };

export type Handles = {
  screen: {
    object: Object3D; box: Box; corners: Triple[]; normal: Triple; width: number; height: number;
    // `name` is the icon's id ('about', 'projects', 'bin').
    icons: IconBox[]; point: (u: number, v: number) => Triple;
  };
  // `links`: each row of the list on the right page. `foot`: the boxed line under the list.
  notebook: { object: Object3D; box: Box; corners: Triple[]; links: { title: string; href: string; external: boolean; corners: Triple[] }[]; foot: Triple[] | null };
  shelf: { object: null; box: Box };
  camera: { object: Object3D; box: Box };
  turntable: { object: Object3D; box: Box; record: Object3D };
  projector: { object: Object3D; box: Box; corners: Triple[] };
  lamp: { object: Object3D; box: Box };
  anchors: Record<StopName, Triple>;
  hover: Record<string, { centre: Triple; deflection: () => number; twist?: () => number }>;
  targets: Record<TargetId, Target>;
  // The gallery wall's frames in walking order, each with its corners (as below).
  gallery: { id: string; corners: Triple[] }[];
  // The photobook shelf, for the close look: the bay's four corners (top left, top right,
  // bottom right, bottom left as seen from the room), the way it faces, and each book.
  photobooks: { corners: Triple[]; normal: Triple; books: { slug: string; title: string; box: Box; centre: Triple }[] };
};

export type Room = {
  scene: Scene;
  views: View[];
  look: Look;
  handles: Handles;
  // `nudge: false` moves the arrow on the monitor but sets nothing swinging (less motion).
  pointerMove: (ndc: Ndc, camera: Camera, options?: { nudge?: boolean }) => { target: string; u?: number; v?: number } | null;
  pointerLeave: () => void;
  // The monitor's arrow dips a little while the mouse button is down.
  pressPointer: (down: boolean) => void;
  screenAt: (ndc: Ndc, camera: Camera) => { u: number; v: number; icon: string | null } | null;

  // What is under a point of the picture: the nearest target the ray really meets (its own
  // boxes, not one loose box), not hidden by furniture or a plant. `book` is set when the
  // target is 'photobooks' and there are books: the one the ray meets; `frame` the same on the gallery wall.
  pick: (ndc: Ndc, camera: Camera) => { target: TargetId; book?: string; frame?: string; distance: number } | null;

  // The glow round each target, 0 (off) to 1. Targets left out go to 0. It fades over 0.4 s.
  // pulse false holds it steady (less motion). In `still` it changes at once.
  setGlow: (levels?: Partial<Record<TargetId, number>>, options?: { pulse?: boolean }) => void;

  // The target (and the photobook) the pointer is over: its glow brightens a little and that
  // book slides forward. null clears it.
  // `instant` puts the book there at once (less motion), here and below.
  setHover: (target: TargetId | null, book?: string | null, options?: { instant?: boolean }) => void;

  // The shelf's step-in: true slides the photobooks forward one after another and stands
  // them up straighter; false puts them back.
  setBooksOut: (out: boolean, options?: { instant?: boolean }) => void;

  // With the books in a row: the one in front, or the one that is to come there. null without a row.
  bookInFront: (slug?: string | null, options?: { instant?: boolean }) => string | null;

  // The gallery frame that is looked at closely gets its big photo; null puts the small one back.
  showPhoto: (id: string | null) => void;

  // The projector's start-up on the wall: lamp warming, a test card, focus, then bare light.
  projector: {
    seconds: number;            // how long it takes, 2.6
    play: () => void;           // from the beginning (in `still`, straight to the end)
    skip: () => void;           // straight to the end (less motion, still)
    rest: () => void;           // back to the light through leaves, at once
    off: () => void;            // the same, by way of the lamp going out (in `still`, at once)
    progress: () => number;     // 0 to 1; 1 once the picture is steady and sharp
  };

  invalidateShadows: () => void;
  setRecord: (art: string | null) => void; // the picture on the record; null is the drawn one
  setPlaying: (on: boolean) => void; // music is playing: the record turns
  setLight: (mode: Light, options?: { instant?: boolean }) => void;
  hidden: (point: Triple, camera: Camera) => boolean;
  // Returns true while something has to be drawn every frame: the light changing, a nudged
  // thing swinging, a glow fading, a photobook sliding, the projector starting up. The glow's
  // slow pulse is one of the small movements: it only moves while `ambient` is true.
  update: (seconds: number, options?: { ambient?: boolean }) => boolean;
  warm: (renderer: WebGLRenderer) => void;
  dispose: () => void;
};

export type RoomOptions = {
  light?: Light;
  still?: boolean;
  quality?: Quality;
  content?: RoomWords;
  views: View[];
  onChange?: (() => void) | null;
  onPictureError?: ((name: string, src: string) => void) | null;
  kitchen?: boolean; // also build the near wall's kitchen, which only the Camera's picture shows
};

export function setupRenderer(renderer: WebGLRenderer): void;
export function buildRoom(options: RoomOptions): Room;
export function buildCorner(options: RoomOptions): Room;
export const PALETTE: Record<string, string>;
export const QUALITY: Record<Quality, Record<string, number | boolean>>;
