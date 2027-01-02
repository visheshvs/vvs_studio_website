// The real font families behind the books' font ids, for a canvas, which cannot read CSS variables.
import type { RoomBook } from '../roomBooks';
import { bookFonts } from './fonts';
import { FONTS } from './model';

export function bookFamilies(books: RoomBook[]): Record<string, string> {
  if (typeof document === 'undefined') return {};
  const used = new Set(books.flatMap((b) => [b.spine.font, ...b.cover.texts.map((t) => t.font), ...b.back.texts.map((t) => t.font)]));
  const probe = document.createElement('span');
  probe.className = bookFonts;
  document.body.append(probe);
  const out: Record<string, string> = {};
  for (const { id, css } of FONTS) {
    if (!used.has(id)) continue;
    probe.style.fontFamily = css;
    out[id] = getComputedStyle(probe).fontFamily;
  }
  probe.remove();
  return out;
}
