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

export function paintWallpaper(ctx: CanvasRenderingContext2D, w: number, h: number): void {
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
