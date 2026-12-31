// The sounds of paper: a page turning, a cover's spine creaking open, a cover falling shut. Worked out
// here as plain numbers (there are no recordings), so `npm test` can check them; lib/playPage.ts
// plays them. `random` gives numbers from 0 to 1, and makes no two pages sound the same.

export type PageSound = 'page' | 'creak' | 'thud';
export const SECONDS: Record<PageSound, number> = { page: 0.78, creak: 0.85, thud: 0.4 };
export const PEAK = 0.8; // the loudest any of them gets

// A filter that lets one band of pitches through, whose pitch may move as it goes.
function band(rate: number) {
  let low = 0, mid = 0;
  return (x: number, hz: number, damp: number) => {
    const f = 2 * Math.sin((Math.PI * Math.min(hz, rate / 7)) / rate);
    low += f * mid;
    mid += f * (x - low - damp * mid);
    return { low, mid };
  };
}

const bump = (t: number, at: number, before: number, after: number) => Math.exp(-(((t - at) / (t < at ? before : after)) ** 2));

export function pageSound(kind: PageSound, random: () => number, rate = 44100): Float32Array<ArrayBuffer> {
  const n = Math.ceil(SECONDS[kind] * rate), out = new Float32Array(n);
  const noise = () => random() * 2 - 1, vary = (by: number) => 1 + noise() * by;
  const a = band(rate), b = band(rate);

  if (kind === 'page') {
    // The rush of the sheet through the air, brighter as it bends and duller as it lies down,
    // torn up by small crackles of the paper, and a soft pat where it lands.
    const pitch = vary(0.18), rise = 0.2 * vary(0.25), land = 0.56 * vary(0.08), flutter = 11 * vary(0.4), phase = random() * 6;
    let crackle = 0;
    for (let i = 0; i < n; i++) {
      const t = i / rate, x = noise();
      const rush = bump(t, rise, 0.09, 0.2), lift = 0.5 * bump(t, 0.035, 0.02, 0.035);
      if (random() < ((rush + lift) * 170) / rate) crackle = (0.25 + random() ** 3) * (random() < 0.5 ? -1 : 1);
      crackle *= 1 - 420 / rate;
      const wave = 0.72 + 0.28 * Math.sin(phase + t * flutter * 6.28);
      const air = a(x * 0.6 + crackle * noise() * 2.2, pitch * (1100 + 2600 * bump(t, rise + 0.05, 0.12, 0.2)), 0.9).mid;
      const pat = b(x, 380 * pitch, 0.8).low * bump(t, land, 0.012, 0.05);
      out[i] = air * (rush * wave + lift) + pat * 0.9;
    }
  } else if (kind === 'creak') {
    // Cloth and glue giving way along the spine: small ticks, close together and then further apart.
    let next = 0.03, ring = 0, level = 0, hz = 500;
    for (let i = 0; i < n; i++) {
      const t = i / rate, x = noise();
      if (t >= next) { level = (0.35 + 0.65 * random()) * bump(t, 0.22, 0.2, 0.32); ring = 1; hz = 380 + 520 * random(); next = t + 0.012 + 0.05 * random() + 0.05 * t; }
      ring *= 1 - 190 / rate;
      const tick = a(x * ring * level, hz, 0.25).mid;
      const cloth = b(x, 900, 1).mid * 0.12 * bump(t, 0.3, 0.2, 0.25);
      out[i] = tick + cloth;
    }
  } else {
    // A board on a stack of pages: a low knock, the air pressed out from under it, and nothing after.
    let turn = 0;
    for (let i = 0; i < n; i++) {
      const t = i / rate, x = noise();
      turn += (2 * Math.PI * (62 + 46 * Math.exp(-t * 40))) / rate;
      const knock = Math.sin(turn) * Math.exp(-t * 24) * Math.min(1, t * 700);
      const body = a(x, 260, 0.7).low * Math.exp(-t * 34) * 1.6;
      const puff = b(x, 1300, 1).mid * 0.22 * bump(t, 0.03, 0.02, 0.07);
      out[i] = knock * 0.7 + body + puff;
    }
  }
  // No click at either end, and the same loudness for all of a kind.
  const fade = Math.round(0.006 * rate);
  let peak = 1e-6;
  for (let i = 0; i < n; i++) { out[i] *= Math.min(1, i / fade, (n - 1 - i) / (4 * fade)); peak = Math.max(peak, Math.abs(out[i])); }
  for (let i = 0; i < n; i++) out[i] *= PEAK / peak;
  return out;
}

// What is heard as a sheet turns: which sounds, how loud (0 to 1) and how many seconds later.
export type Turning = { phase: 'start' | 'end'; board: boolean; closing: boolean; seconds: number };
export function turnSounds({ phase, board, closing, seconds }: Turning): { kind: PageSound; level: number; after: number }[] {
  if (phase === 'end') return board ? [{ kind: 'thud', level: closing ? 0.9 : 0.3, after: 0 }] : [];
  if (!board) return [{ kind: 'page', level: 0.55, after: 0 }];
  return closing ? [{ kind: 'page', level: 0.22, after: 0.1 }] : [{ kind: 'creak', level: 0.5, after: 0.12 }, { kind: 'page', level: 0.28, after: seconds * 0.55 }];
}
