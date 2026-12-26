// Who gets the 3D room. Decided before any 3D code is requested. No three.js here.

export type RoomFacts = {
  finePointer: boolean;        // the main pointer is a mouse or a trackpad
  width: number;               // the window's width in pixels
  webgl2: boolean;             // WebGL2 started with failIfMajorPerformanceCaveat
  softwareRenderer: boolean;   // the graphics driver draws on the processor, not a graphics card
  forced?: boolean;            // no longer changes the answer; kept for the test page's address
};


// Graphics drivers that draw without a graphics card. They run the room at a few frames a second.
export function isSoftwareRenderer(renderer: string | null | undefined): boolean {
  if (!renderer) return false;
  return /swiftshader|llvmpipe|softpipe|software|microsoft basic render/i.test(renderer);
}

// Are frames slow? `averageMs` is the measured time from one drawn frame to the next, and
// `displayMs` the shortest time the display itself allows between two frames (0 when that is
// not known). A display that only hands out 30 frames a second is not a slow machine, so
// frames count as slow only when they are clearly slower than the display allows.
export const SMOOTH_MS = 22;         // about 45 frames a second
export const UNKNOWN_DISPLAY_MS = 40;
export function framesTooSlow(averageMs: number, displayMs: number): boolean {
  const limit = displayMs > 0 ? Math.max(SMOOTH_MS, displayMs * 1.35) : UNKNOWN_DISPLAY_MS;
  return averageMs > limit;
}

// What a slow reading leads to. `sharpness` is what the room is drawn at now, `steps` the lower
// ones it may go down to (highest first), `strikes` the slow readings already counted against it.
// A computer is judged once, as it starts: one step down, and if that reading is slow too, the
// room gives up. A phone (`patient`) is watched for the whole visit, because it slows down as it
// warms: every slow reading takes it one step down, and only two slow readings in a row at the
// lowest step end the 3D room. `cap` is the new sharpness, or null when it stays.
export function afterSlowReading(sharpness: number, steps: readonly number[], strikes: number, patient: boolean): { cap: number | null; strikes: number; giveUp: boolean } {
  const lower = steps.find((step) => step < sharpness) ?? null;
  if (patient && lower !== null) return { cap: lower, strikes: 0, giveUp: false };
  if (strikes >= 1) return { cap: null, strikes, giveUp: true };
  return { cap: patient ? null : lower, strikes: 1, giveUp: false };
}

// All must hold. Phones and tablets get the 3D room too (Vishesh, 25 Dec 2026): what decides is
// the graphics card, not the pointer or the window's width. A device that then draws slowly
// falls back to the Pages view by itself (framesTooSlow).
export function canRun3D(facts: RoomFacts): boolean {
  return facts.webgl2 && !facts.softwareRenderer;
}

// The facts themselves, asked in the browser. The graphics card is asked with a throwaway canvas,
// which is let go of at once so it does not count toward the browser's limit.
export function deviceFacts(forced = false): RoomFacts {
  let webgl2 = false, renderer = '';
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    if (gl) {
      webgl2 = true;
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch { /* no WebGL2 */ }
  return {
    finePointer: window.matchMedia('(pointer: fine)').matches,
    width: window.innerWidth,
    webgl2,
    softwareRenderer: isSoftwareRenderer(renderer),
    forced,
  };
}

// The answer for this device, asked once.
let known: boolean | undefined;
export const runsRoom = () => (known ??= canRun3D(deviceFacts()));
