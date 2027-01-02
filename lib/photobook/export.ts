// PDF export: warnings and a minimal PDF writer.
import { visibleElements, type Photobook } from './model.ts';

export const DPI = 300;
const SOFT_DPI = 200;

export function exportWarnings(book: Photobook): string[] {
  const { w, h } = book.shape;
  const sides = [
    { name: 'Front cover', elements: book.front.elements },
    ...book.pages.map((_, i) => ({ name: `Page ${i + 1}`, elements: visibleElements(book.pages, i) })),
    { name: 'Back cover', elements: book.back.elements },
  ];
  const out: string[] = [];
  for (const side of sides) {
    for (const e of side.elements) {
      if (e.type !== 'photo') continue;
      const photo = book.photos.find((p) => p.id === e.photoId);
      if (!photo) {
        out.push(`${side.name}: an empty photo frame will be blank.`);
        continue;
      }
      const dpi = Math.round(Math.min(photo.width / (e.w * w), photo.height / (e.h * h)) / (e.zoom ?? 1));
      if (dpi < SOFT_DPI) out.push(`${side.name}: ${photo.name || 'a photo'} is only ${dpi} dpi at this size and may look soft.`);
    }
  }
  return [...new Set(out)];
}

export type PdfPage = { jpeg: Uint8Array; pixelWidth: number; pixelHeight: number; widthIn: number; heightIn: number };

// One full-page picture per page.
export function buildPdf(pages: PdfPage[]): Uint8Array {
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
    const draw = encoder.encode(`q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q`);
    object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`);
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
