// What a photo file says about itself, for a frame's label on the gallery wall: the day it was taken and
// the camera. A small reader of the file's own notes (EXIF), which looks at those two things only. It never
// reads where the photo was taken: Vishesh keeps places private unless he types them himself.
import type { Facts } from './galleryWall.ts';

const MAKE = 0x010f, MODEL = 0x0110, MORE = 0x8769, TAKEN = 0x9003, MADE = 0x9004;
const SCANNER = /noritsu|frontier|sp-?[23]000|perfection|plustek|opticfilm|pakon|coolscan|imacon|flextight|scanner/i;
const START = [0x45, 0x78, 0x69, 0x66, 0, 0]; // "Exif" and two empty bytes, which stand before the notes

// Where the notes begin in a file (JPEG, HEIC and others keep them near the front), or -1.
function notesIn(file: Uint8Array): number {
  const end = Math.min(file.length, 1 << 20) - START.length - 8;
  for (let i = 0; i < end; i++) {
    if (file[i] !== START[0] || START.some((byte, n) => file[i + n] !== byte)) continue;
    const a = file[i + 6], b = file[i + 7];
    if ((a === 0x49 && b === 0x49) || (a === 0x4d && b === 0x4d)) return i + 6;
  }
  return -1;
}

export function factsOf(file: Uint8Array): Facts {
  const from = notesIn(file);
  if (from < 0) return {};
  const view = new DataView(file.buffer, file.byteOffset + from, file.length - from), small = view.getUint8(0) === 0x49;
  const found = new Map<number, string>();
  // One list of notes: only short texts are read, and the one pointer that leads to the list with the date.
  const list = (at: number, depth = 0) => {
    if (at <= 0 || at + 2 > view.byteLength) return;
    const count = view.getUint16(at, small);
    for (let i = 0; i < count; i++) {
      const entry = at + 2 + i * 12;
      if (entry + 12 > view.byteLength) return;
      const tag = view.getUint16(entry, small), kind = view.getUint16(entry + 2, small), long = view.getUint32(entry + 4, small);
      if (tag === MORE && depth === 0) list(view.getUint32(entry + 8, small), 1);
      if (![MAKE, MODEL, TAKEN, MADE].includes(tag) || kind !== 2 || long > 200) continue;
      const start = long <= 4 ? entry + 8 : view.getUint32(entry + 8, small);
      if (start + long > view.byteLength) continue;
      let words = '';
      for (let n = 0; n < long; n++) { const code = view.getUint8(start + n); if (!code) break; words += String.fromCharCode(code); }
      found.set(tag, words.replace(/[^\x20-\x7e]/g, '').trim());
    }
  };
  try { if (view.getUint16(2, small) === 42) list(view.getUint32(4, small)); } catch { return {}; }

  const facts: Facts = {};
  const day = /^(\d{4}):(\d{2}):(\d{2})/.exec(found.get(TAKEN) || found.get(MADE) || ''), year = Number(day?.[1]);
  if (day && year >= 1800 && year <= 2100 && Number(day[2]) >= 1 && Number(day[2]) <= 12 && Number(day[3]) >= 1 && Number(day[3]) <= 31) { facts.taken = `${day[1]}-${day[2]}-${day[3]}`; facts.year = year; }
  // "Canon" and "Canon EOS R5" are said once; "FUJIFILM" and "X-T4" are said together.
  // A scan of a film names the lab's scanner there, which is not what the photo was taken with: left out.
  const make = found.get(MAKE) ?? '', model = found.get(MODEL) ?? '';
  if (SCANNER.test(`${make} ${model}`)) return facts;
  const camera = (model.toLowerCase().startsWith(make.split(' ')[0].toLowerCase()) ? model : `${make} ${model}`).trim().slice(0, 80);
  if (camera) facts.camera = camera;
  return facts;
}
