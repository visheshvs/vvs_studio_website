// Types for finish.js (the last pass over the picture: glow, tone curve, grain, vignette).
import type { Camera, Scene, WebGLRenderer } from 'three';
import type { Look } from './room.js';

export type Finish = {
  render: (scene: Scene, camera: Camera, look: Look, seed: number) => void;
  setSize: () => void;
  compile: (scene: Scene, camera: Camera) => Promise<void>;
  dispose: () => void;
};

export function createFinish(renderer: WebGLRenderer, options?: { samples?: number; glowLevels?: number }): Finish;
