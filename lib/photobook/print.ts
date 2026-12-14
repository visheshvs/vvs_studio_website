// Print export: sizes, warnings and a minimal PDF writer.
import { SHAPE_GROUPS, visibleElements, type Element, type Photobook } from './model.ts';

// Common print-shop values, NOT confirmed with Printivity. Check them before ordering.
export const PRINTER = {
  dpi: 300,
  bleed: 0.125, // inches, on every outer edge
  safeEdge: 0.25,
  safeSpine: 0.5,
  pageThickness: 0.0025, // inches of spine per page
  lowDpi: 200,
  minPages: 24,
  spineTextPages: 48,
};

// An element touching a page edge is carried on into the bleed, so no white sliver shows after trimming.
export function extendIntoBleed<T extends Element>(e: T, bleedX: number, bleedY: number): T {
  if (e.type !== 'photo') return e;
  const touches = 0.004;
  const left = Math.abs(e.x) < touches ? -bleedX : e.x;
  const top = Math.abs(e.y) < touches ? -bleedY : e.y;
  const right = Math.abs(e.x + e.w - 1) < touches ? 1 + bleedX : e.x + e.w;
  const bottom = Math.abs(e.y + e.h - 1) < touches ? 1 + bleedY : e.y + e.h;
  return { ...e, x: left, y: top, w: right - left, h: bottom - top };
}

export function printWarnings(book: Photobook, spine: number): string[] {
  const out: string[] = [];
  const { w, h } = book.shape;
  const count = book.pages.length;
  if (count % 2) out.push(`${count} pages is an odd number. Printed books need an even number.`);
  if (count < PRINTER.minPages) out.push(`${count} pages may be too few for a glued (perfect bound) spine.`);
  if (book.spine.text && count < PRINTER.spineTextPages) out.push(`The spine is only ${spine.toFixed(2)} in wide. Printers often refuse spine text on books this thin.`);
  if (!SHAPE_GROUPS.some((g) => g.shapes.some((s) => s.w === w && s.h === h))) out.push('This is a custom page shape. Check that the printer offers it.');

  const sides = [
    { name: 'Front cover', elements: book.front.elements, spineAt: 'left' },
    { name: 'Back cover', elements: book.back.elements, spineAt: 'right' },
    ...book.pages.map((_, i) => ({ name: `Page ${i + 1}`, elements: visibleElements(book.pages, i), spineAt: i % 2 === 0 ? 'left' : 'right' })),
  ];
  for (const side of sides) {
    for (const e of side.elements) {
      if (e.type === 'photo') {
        const photo = book.photos.find((p) => p.id === e.photoId);
        if (!photo) {
          out.push(`${side.name}: an empty photo frame will print blank.`);
          continue;
        }
        const dpi = Math.round(Math.min(photo.width / (e.w * w), photo.height / (e.h * h)));
        if (dpi < PRINTER.lowDpi) out.push(`${side.name}: ${photo.name || 'a photo'} would print at ${dpi} dpi and may look soft.`);
      } else {
        const spineGap = side.spineAt === 'left' ? e.x * w : (1 - e.x - e.w) * w;
        const edgeGap = side.spineAt === 'left' ? (1 - e.x - e.w) * w : e.x * w;
        if (edgeGap < PRINTER.safeEdge || e.y * h < PRINTER.safeEdge || (1 - e.y - e.h) * h < PRINTER.safeEdge) out.push(`${side.name}: a text box is close to the trimmed edge.`);
        if (spineGap < PRINTER.safeSpine) out.push(`${side.name}: a text box is close to the binding.`);
      }
    }
  }
  return [...new Set(out)];
}

export type PdfPage = { jpeg: Uint8Array; pixelWidth: number; pixelHeight: number; widthIn: number; heightIn: number };

// One full-page picture per page. TrimBox marks where the printer cuts.
export function buildPdf(pages: PdfPage[], bleed: number): Uint8Array {
  const encoder = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (data: string | Uint8Array) => {
    const bytes = typeof data === 'string' ? encoder.encode(data) : data;
    parts.push(bytes);
    length += bytes.length;
  };
  const object = (id: number, dictionary: string, stream?: Uint8Array) => {
    offsets[id] = length;
    push(`${id} 0 obj\n${dictionary}\n`);
    if (stream) {
      push('stream\n');
      push(stream);
      push('\nendstream\n');
    }
    push('endobj\n');
  };
  const pt = (inches: number) => +(inches * 72).toFixed(3);

  push('%PDF-1.4\n');
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`);
  pages.forEach((page, i) => {
    const id = 3 + i * 3;
    const w = pt(page.widthIn);
    const h = pt(page.heightIn);
    const b = pt(bleed);
    const draw = encoder.encode(`q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q`);
    object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /BleedBox [0 0 ${w} ${h}] /TrimBox [${b} ${b} ${+(w - b).toFixed(3)} ${+(h - b).toFixed(3)}] /Resources << /XObject << /Im0 ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`);
    object(id + 1, `<< /Length ${draw.length} >>`, draw);
    object(id + 2, `<< /Type /XObject /Subtype /Image /Width ${page.pixelWidth} /Height ${page.pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpeg.length} >>`, page.jpeg);
  });
  const xref = length;
  const total = 3 + pages.length * 3;
  push(`xref\n0 ${total}\n0000000000 65535 f \n`);
  for (let id = 1; id < total; id++) push(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  push(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  const out = new Uint8Array(length);
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}
