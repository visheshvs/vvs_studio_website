// The sounds of paper: a page turning over, and a cover meeting the book or the table. Worked out here
// as plain numbers (there are no recordings), so `npm test` can check them; lib/playPage.ts plays them.
// Both are plain and quiet on purpose. `random` gives numbers from 0 to 1: no two pages sound the same.

export type PageSound = 'page' | 'thud';
export const SECONDS: Record<PageSound, number> = { page: 0.5, thud: 0.22 };
export const PEAK = 0.8; // the loudest any of them gets

// Lets through what is below a pitch, falling off gently, as air and paper do.
const below = (rate: number) => { let y = 0; return (x: number, hz: number) => (y += (1 - Math.exp((-2 * Math.PI * hz) / rate)) * (x - y)); };
const bump = (t: number, at: number, before: number, after: number) => Math.exp(-(((t - at) / (t < at ? before : after)) ** 2));

export function pageSound(kind: PageSound, random: () => number, rate = 44100): Float32Array<ArrayBuffer> {
  const n = Math.ceil(SECONDS[kind] * rate), out = new Float32Array(n);
  const noise = () => random() * 2 - 1, vary = (by: number) => 1 + noise() * by;
  const a = below(rate), b = below(rate), c = below(rate), d = below(rate);

  if (kind === 'page') {
    // One soft brush of paper: it swells as the sheet lifts and dies away as it lies down. Its
    // loudness wavers a little all the way, which is what makes it paper and not wind.
    const top = 3400 * vary(0.12), rise = 0.15 * vary(0.15), long = 0.13 * vary(0.12);
    for (let i = 0; i < n; i++) {
      const t = i / rate, x = noise(), swell = bump(t, rise, 0.07, long);
      const hiss = b(a(x, top * (0.55 + 0.45 * swell)), top), rough = c(noise(), 45) * 9;
      out[i] = (hiss - d(hiss, 420)) * swell * Math.max(0.35, 1 + rough);
    }
  } else {
    // A board coming to rest on paper: short, low and dull.
    let turn = 0;
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      turn += (2 * Math.PI * (78 + 30 * Math.exp(-t * 50))) / rate;
      out[i] = Math.min(1, t * 250) * (0.5 * Math.sin(turn) * Math.exp(-t * 32) + 3 * b(a(noise(), 320), 320) * Math.exp(-t * 38));
    }
  }
  // No click at either end, and the same loudness for all of a kind.
  const fade = Math.round(0.006 * rate);
  let peak = 1e-6;
  for (let i = 0; i < n; i++) { out[i] *= Math.min(1, i / fade, (n - 1 - i) / (4 * fade)); peak = Math.max(peak, Math.abs(out[i])); }
  for (let i = 0; i < n; i++) out[i] *= PEAK / peak;
  return out;
}

// What is heard as a sheet turns: which sound and how loud (0 to 1). One at a time: a page as it starts,
// a cover only as it comes to rest.
export type Turning = { phase: 'start' | 'end'; board: boolean; closing: boolean; seconds: number };
export function turnSounds({ phase, board, closing }: Turning): { kind: PageSound; level: number }[] {
  if (board) return phase === 'end' ? [{ kind: 'thud', level: closing ? 0.5 : 0.28 }] : [];
  return phase === 'start' ? [{ kind: 'page', level: 0.34 }] : [];
}
