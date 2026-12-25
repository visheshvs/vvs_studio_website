// Types for what the page code uses of room.js. room.js itself stays plain JavaScript (it is
// the drawing code approved in the sandbox), so TypeScript reads this file in its place.
import type { Camera, Object3D, Scene, WebGLRenderer } from 'three';

export type Triple = [number, number, number];
export type Light = 'day' | 'evening';
export type Quality = 'high' | 'low';

export type View = { position: Triple; target: Triple; fov: number; portrait?: View };

export type JournalBlock = { p: string } | { h: string } | { list: string[] };
export type PictureChoice = { draw: string } | { src: string };

// The words and pictures shown in the room. Every part is optional.
export type RoomWords = {
  journal?: { date: string; title: string; blocks: JournalBlock[] };
  newer?: { heading: string; note: string; entries: { date: string; title: string; href: string }[] };
  screen?: { menu: string; clock: string; icons: string[] };
  projector?: { title: string; line: string };
  pictures?: Record<string, PictureChoice>;
};

export type Look = { glow: number; vignette: number; saturation: number; contrast: number };
export type Box = { min: Triple; max: Triple };
export type Ndc = { x: number; y: number };
export type IconBox = { name: string; u0: number; u1: number; v0: number; v1: number };

export type Handles = {
  screen: {
    object: Object3D; box: Box; corners: Triple[]; normal: Triple; width: number; height: number;
    icons: IconBox[]; point: (u: number, v: number) => Triple;
  };
  notebook: { object: Object3D; box: Box; corners: Triple[]; links: { title: string; href: string; corners: Triple[] }[] };
  shelf: { object: null; box: Box };
  camera: { object: Object3D; box: Box };
  turntable: { object: Object3D; box: Box; record: Object3D };
  projector: { object: Object3D; box: Box; corners: Triple[] };
  lamp: { object: Object3D; box: Box };
  anchors: Record<'computer' | 'notebook' | 'shelf' | 'turntable' | 'projector', Triple>;
  hover: Record<string, { centre: Triple; deflection: () => number; twist?: () => number }>;
};

export type Room = {
  scene: Scene;
  views: View[];
  look: Look;
  handles: Handles;
  pointerMove: (ndc: Ndc, camera: Camera) => { target: string; u?: number; v?: number } | null;
  pointerLeave: () => void;
  screenAt: (ndc: Ndc, camera: Camera) => { u: number; v: number; icon: string | null } | null;
  invalidateShadows: () => void;
  setLight: (mode: Light, options?: { instant?: boolean }) => void;
  showCard: (card: { title: string; line: string }) => void;
  hidden: (point: Triple, camera: Camera) => boolean;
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
};

export function setupRenderer(renderer: WebGLRenderer): void;
export function buildRoom(options: RoomOptions): Room;
export function buildCorner(options: RoomOptions): Room;
export const PALETTE: Record<string, string>;
export const QUALITY: Record<Quality, Record<string, number | boolean>>;
