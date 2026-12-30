// Two colours from a cover, for the room around it: its overall colour, and its strongest hue.
// Read in the Designer, where the cover comes through this Mac (the browser may not read the pixels
// of a picture from another site).
const hex = (r: number, g: number, b: number) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

export function colorsOfPixels(data: Uint8ClampedArray): [string, string] {
  const all = [0, 0, 0, 0], hues = Array.from({ length: 12 }, () => [0, 0, 0, 0]);
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2], max = Math.max(r, g, b), min = Math.min(r, g, b);
    all[0] += r; all[1] += g; all[2] += b; all[3]++;
    if (max - min < 48 || max < 60) continue; // grey or nearly black: no hue to speak of
    const d = max - min, h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    const bucket = hues[Math.floor(h * 2) % 12], weight = d / 255;
    bucket[0] += r * weight; bucket[1] += g * weight; bucket[2] += b * weight; bucket[3] += weight;
  }
  const n = all[3] || 1, main: [number, number, number] = [all[0] / n, all[1] / n, all[2] / n];
  const strong = hues.reduce((a, b) => (b[3] > a[3] ? b : a));
  // A cover with no colour in it gets a lighter shade of itself.
  const accent = strong[3] > 4 ? [strong[0] / strong[3], strong[1] / strong[3], strong[2] / strong[3]] : main.map((v) => v + (255 - v) * 0.35);
  return [hex(main[0], main[1], main[2]), hex(accent[0], accent[1], accent[2])];
}

export async function colorsOfCover(url: string): Promise<[string, string] | undefined> {
  try {
    const picture = new Image();
    picture.src = `/api/listening-log?cover=${encodeURIComponent(url)}`;
    await picture.decode();
    const canvas = document.createElement('canvas'), ink = canvas.getContext('2d', { willReadFrequently: true });
    canvas.width = canvas.height = 40;
    if (!ink) return undefined;
    ink.drawImage(picture, 0, 0, 40, 40);
    return colorsOfPixels(ink.getImageData(0, 0, 40, 40).data);
  } catch { return undefined; }
}
