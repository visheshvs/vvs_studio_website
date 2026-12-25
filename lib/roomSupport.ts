// Who gets the 3D room. Decided before any 3D code is requested. No three.js here.

export type RoomFacts = {
  finePointer: boolean;        // the main pointer is a mouse or a trackpad
  width: number;               // the window's width in pixels
  webgl2: boolean;             // WebGL2 started with failIfMajorPerformanceCaveat
  softwareRenderer: boolean;   // the graphics driver draws on the processor, not a graphics card
  switchedOff: boolean;        // the visitor has switched 3D off
  forced?: boolean;            // test page only: skip the pointer and width rules
};

export const MIN_WIDTH = 768;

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

// All must hold. `forced` skips only the two rules that mean "a computer".
export function canRun3D(facts: RoomFacts): boolean {
  if (facts.switchedOff) return false;
  if (!facts.webgl2 || facts.softwareRenderer) return false;
  if (facts.forced) return true;
  return facts.finePointer && facts.width >= MIN_WIDTH;
}

// The facts themselves, asked in the browser. The graphics card is asked with a throwaway canvas,
// which is let go of at once so it does not count toward the browser's limit.
export function deviceFacts(forced = false, switchedOff = false): RoomFacts {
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
    switchedOff,
    forced,
  };
}
