// The wallpaper of the studio computer, drawn in code: broad overlapping folds, dark blue on the
// left where the icons sit, turning through dusty rose to amber on the right. The 3D room paints
// it into the monitor's picture (scene/room.js) and the page paints the same one behind its full
// window desktop, so moving from one to the other does not change the picture.
// Plain canvas calls only. It draws for any width and height, from (0, 0).

// One fold: its upper edge as a curve (the height at the left, two pulls, the height at the
// right, as shares of the picture's height), and its colours from left to right.
type Fold = { edge: [number, number, number, number]; colours: [string, string, string]; light: string };

const FOLDS: Fold[] = [
  { edge: [0.52, 0.02, 0.50, -0.10], colours: ['#1f3563', '#3f64a3', '#7f97c4'], light: '#b9c9ea' },
  { edge: [0.70, 0.30, 0.62, 0.06], colours: ['#1b2e58', '#4a69a6', '#b98fa3'], light: '#e6c2c8' },
  { edge: [0.80, 0.62, 0.62, 0.24], colours: ['#182850', '#54639a', '#cf8f86'], light: '#f6cdb6' },
  { edge: [0.92, 0.66, 0.86, 0.42], colours: ['#152346', '#5d5a8c', '#dd9a66'], light: '#ffdba4' },
  { edge: [0.98, 0.98, 0.84, 0.64], colours: ['#111c3a', '#4b4676', '#c9744f'], light: '#ffc58a' },
  { edge: [1.12, 0.98, 1.04, 0.80], colours: ['#0e1730', '#332f57', '#8c4a48'], light: '#f0a77c' },
];

function folds(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.save();
  const sky = ctx.createLinearGradient(0, 0, w, h * 0.6);
  sky.addColorStop(0, '#22396b');
  sky.addColorStop(0.55, '#4b71b0');
  sky.addColorStop(1, '#8ea6d0');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  ctx.lineCap = 'round';
  for (const { edge, colours, light } of FOLDS) {
    const curve = () => {
      ctx.moveTo(-0.05 * w, edge[0] * h);
      ctx.bezierCurveTo(0.35 * w, edge[1] * h, 0.6 * w, edge[2] * h, 1.05 * w, edge[3] * h);
    };
    const across = ctx.createLinearGradient(0, h, w, h * 0.35);
    across.addColorStop(0, colours[0]);
    across.addColorStop(0.5, colours[1]);
    across.addColorStop(1, colours[2]);
    ctx.save();
    // The shade it throws on the fold behind it.
    ctx.shadowColor = 'rgba(8, 12, 34, 0.55)';
    ctx.shadowBlur = w * 0.035;
    ctx.shadowOffsetY = -w * 0.006;
    ctx.fillStyle = across;
    ctx.beginPath();
    curve();
    ctx.lineTo(1.05 * w, 1.3 * h);
    ctx.lineTo(-0.05 * w, 1.3 * h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Soft light along its edge, inside the fold only: many strokes, each narrower,
    // and brighter towards the right, where the light comes from.
    ctx.save();
    ctx.clip();
    const along = ctx.createLinearGradient(0, 0, w, 0);
    along.addColorStop(0, 'rgba(255, 255, 255, 0)');
    along.addColorStop(0.35, light);
    along.addColorStop(1, light);
    ctx.strokeStyle = along;
    const STEPS = 26;                                     // enough strokes that no one of them shows
    for (let i = 0; i <= STEPS; i++) {
      const k = i / STEPS;                                // 0 the widest, 1 the hairline on the edge
      ctx.lineWidth = w * (0.17 * Math.pow(1 - k, 1.6) + 0.0022);
      ctx.globalAlpha = i === STEPS ? 0.45 : 0.012 + 0.022 * k;
      ctx.beginPath();
      curve();
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

// ---- other drawings to choose from: flat shapes, dark at the left where the icons sit ----
type Paint = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
const ground = (ctx: CanvasRenderingContext2D, w: number, h: number, stops: [number, string][], x1 = 0, y1 = 1) => {
  const fill = ctx.createLinearGradient(0, 0, w * x1, h * y1);
  for (const [at, colour] of stops) fill.addColorStop(at, colour);
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, w, h);
};

// Dusk: a low sun behind four plain ridges.
const dusk: Paint = (ctx, w, h) => {
  ctx.save();
  ground(ctx, w, h, [[0, '#1d2f5e'], [0.55, '#6d6a9c'], [0.8, '#e39a7c'], [1, '#f6c98f']]);
  ctx.fillStyle = '#fbe3b0';
  ctx.beginPath(); ctx.arc(w * 0.7, h * 0.56, h * 0.15, 0, Math.PI * 2); ctx.fill();
  const ridges: [string, number, number, number, number][] = [['#5a5a92', 0.62, 0.50, 0.66, 0.58], ['#3d477f', 0.70, 0.74, 0.56, 0.70], ['#27356a', 0.80, 0.66, 0.84, 0.74], ['#172450', 0.88, 0.92, 0.78, 0.90]];
  for (const [colour, a, b, c, d] of ridges) {
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.moveTo(0, a * h); ctx.bezierCurveTo(0.3 * w, b * h, 0.65 * w, c * h, w, d * h); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
};

// Record: the grooves of a very large record, its label off the right edge.
const record: Paint = (ctx, w, h) => {
  ctx.save();
  ground(ctx, w, h, [[0, '#14213f'], [1, '#24376f']], 1, 0.4);
  const cx = w * 0.96, cy = h * 0.62;
  ctx.lineWidth = Math.max(1, w * 0.0012);
  for (let i = 0; i < 26; i++) {
    ctx.strokeStyle = `rgba(244, 244, 241, ${i % 6 === 5 ? 0.3 : 0.11})`;
    ctx.beginPath(); ctx.arc(cx, cy, h * (0.3 + i * 0.062), 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = '#d95b3d';
  ctx.beginPath(); ctx.arc(cx, cy, h * 0.24, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f4f4f1';
  ctx.beginPath(); ctx.arc(cx, cy, h * 0.025, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
};

// Rug: the room's own rug, as blocks of its colours with a quiet blue field at the left.
const rug: Paint = (ctx, w, h) => {
  ctx.save();
  ctx.fillStyle = '#1c2a5c'; ctx.fillRect(0, 0, w, h);
  const blocks: [string, number, number, number, number][] = [['#24376f', 0.34, 0, 0.3, 0.6], ['#e3b23a', 0.64, 0, 0.36, 0.34], ['#c9472f', 0.64, 0.34, 0.2, 0.66], ['#15171c', 0.84, 0.34, 0.16, 0.36], ['#e3b23a', 0.34, 0.6, 0.3, 0.4], ['#f1e9d6', 0.84, 0.7, 0.16, 0.3]];
  for (const [colour, x, y, bw, bh] of blocks) { ctx.fillStyle = colour; ctx.fillRect(x * w, y * h, bw * w + 1, bh * h + 1); }
  ctx.restore();
};

// Paper: warm paper, one blue circle and one line. The site's own colours.
const paper: Paint = (ctx, w, h) => {
  ctx.save();
  ctx.fillStyle = '#24376f'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#f4f4f1'; ctx.fillRect(w * 0.3, 0, w * 0.7 + 1, h);
  ctx.fillStyle = '#24376f';
  ctx.beginPath(); ctx.arc(w * 0.66, h * 0.46, h * 0.27, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d95b3d';
  ctx.beginPath(); ctx.arc(w * 0.66, h * 0.46, h * 0.27, 0, Math.PI); ctx.fill();
  ctx.fillStyle = '#15171c'; ctx.fillRect(w * 0.3, h * 0.46 - 1, w * 0.7, Math.max(2, h * 0.004));
  ctx.restore();
};

// Window: the evening sky in six plain bands, as through the room's window.
const bands: Paint = (ctx, w, h) => {
  ctx.save();
  const colours = ['#18264f', '#263a73', '#4a5a96', '#8e7fa8', '#d98f7e', '#f3be86'];
  colours.forEach((colour, i) => { ctx.fillStyle = colour; ctx.fillRect(0, (i / colours.length) * h, w, h / colours.length + 1); });
  ground(ctx, w, h, [[0, 'rgba(16, 24, 52, 0.75)'], [0.4, 'rgba(16, 24, 52, 0)']], 1, 0);
  ctx.fillStyle = '#fbe9c4';
  ctx.beginPath(); ctx.arc(w * 0.74, h * (4 / 6), h * 0.11, Math.PI, 0); ctx.fill();
  ctx.restore();
};

export const WALLPAPERS: Record<string, Paint> = { folds, dusk, record, rug, paper, bands };
// To try one: ?paper=dusk at the end of the address.
const asked = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('paper');
const chosen = asked && Object.hasOwn(WALLPAPERS, asked) ? asked : 'folds';

export function paintWallpaper(ctx: CanvasRenderingContext2D, w: number, h: number, name: string = chosen): void {
  WALLPAPERS[name](ctx, w, h);
}
