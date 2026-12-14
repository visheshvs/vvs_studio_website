// Draws pages at print resolution from the full-resolution originals.
import { visibleElements, type Element, type Photobook, type TextElement } from '@/lib/photobook/model';
import { buildPdf, extendIntoBleed, PRINTER, type PdfPage } from '@/lib/photobook/print';
import { fontCss } from './PageView';

type Rect = { x: number; y: number; w: number; h: number }; // pixels

const px = (inches: number) => Math.round(inches * PRINTER.dpi);

// Canvas cannot read CSS variables, so ask the page what each font resolves to.
function fontFamily(id: string, host: HTMLElement) {
  const probe = document.createElement('span');
  probe.style.fontFamily = fontCss(id);
  host.appendChild(probe);
  const family = getComputedStyle(probe).fontFamily;
  probe.remove();
  return family;
}

async function drawPhoto(context: CanvasRenderingContext2D, url: string, box: Rect, focusX: number, focusY: number) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('An original photo is missing');
  const image = await createImageBitmap(await res.blob(), { imageOrientation: 'from-image' });
  const scale = Math.max(box.w / image.width, box.h / image.height);
  const sw = box.w / scale;
  const sh = box.h / scale;
  context.drawImage(image, (image.width - sw) * focusX, (image.height - sh) * focusY, sw, sh, box.x, box.y, box.w, box.h);
  image.close();
}

async function drawText(context: CanvasRenderingContext2D, e: TextElement, box: Rect, pageHeight: number, family: string) {
  const size = e.size * pageHeight;
  const font = `${size}px ${family}`;
  await document.fonts.load(font, e.text);
  context.save();
  context.beginPath();
  context.rect(box.x, box.y, box.w, box.h);
  context.clip();
  context.font = font;
  context.letterSpacing = `${e.letterSpacing * size}px`;
  context.fillStyle = e.color;
  context.textBaseline = 'alphabetic';

  const width = (s: string) => context.measureText(s).width;
  const lines: string[] = [];
  for (const paragraph of e.text.split('\n')) {
    let line = '';
    for (const word of paragraph.match(/\S+\s*|\s+/g) ?? []) {
      if (line && width(line + word.trimEnd()) > box.w) {
        lines.push(line.trimEnd());
        line = '';
      }
      line += word;
      while (width(line.trimEnd()) > box.w && line.length > 1) {
        let cut = line.length - 1;
        while (cut > 1 && width(line.slice(0, cut)) > box.w) cut--;
        lines.push(line.slice(0, cut));
        line = line.slice(cut);
      }
    }
    lines.push(line.trimEnd());
  }

  const metrics = context.measureText('Hg');
  const lineHeight = size * e.lineHeight;
  const baseline = (lineHeight - metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2 + metrics.fontBoundingBoxAscent;
  lines.forEach((line, i) => {
    const free = box.w - width(line);
    const x = box.x + (e.align === 'left' ? 0 : e.align === 'center' ? free / 2 : free);
    context.fillText(line, x, box.y + i * lineHeight + baseline);
  });
  context.restore();
}

type Job = { book: Photobook; originals: string; host: HTMLElement };

// `trim` is where the finished page sits on the canvas.
async function drawElements(context: CanvasRenderingContext2D, job: Job, elements: Element[], trim: Rect, bleedEdges: { x: number; y: number }) {
  for (const raw of elements) {
    const e = extendIntoBleed(raw, bleedEdges.x / trim.w, bleedEdges.y / trim.h);
    const box = { x: trim.x + e.x * trim.w, y: trim.y + e.y * trim.h, w: e.w * trim.w, h: e.h * trim.h };
    if (e.type === 'text') await drawText(context, e, box, trim.h, fontFamily(e.font, job.host));
    else {
      const photo = job.book.photos.find((p) => p.id === e.photoId);
      if (photo) await drawPhoto(context, `${job.originals}/${photo.original}`, box, e.focusX, e.focusY);
    }
  }
}

function blank(widthIn: number, heightIn: number) {
  const canvas = document.createElement('canvas');
  canvas.width = px(widthIn);
  canvas.height = px(heightIn);
  const context = canvas.getContext('2d')!;
  context.imageSmoothingQuality = 'high';
  return { canvas, context };
}

async function toPage(canvas: HTMLCanvasElement, widthIn: number, heightIn: number): Promise<PdfPage> {
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('The page is too large to draw'))), 'image/jpeg', 0.95));
  return { jpeg: new Uint8Array(await blob.arrayBuffer()), pixelWidth: canvas.width, pixelHeight: canvas.height, widthIn, heightIn };
}

export async function insidePdf(job: Job, progress: (note: string) => void) {
  const { w, h } = job.book.shape;
  const bleed = PRINTER.bleed;
  const pages: PdfPage[] = [];
  for (const [i, page] of job.book.pages.entries()) {
    progress(`Drawing page ${i + 1} of ${job.book.pages.length}…`);
    const { canvas, context } = blank(w + 2 * bleed, h + 2 * bleed);
    context.fillStyle = page.background;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const trim = { x: px(bleed), y: px(bleed), w: px(w), h: px(h) };
    await drawElements(context, job, visibleElements(job.book.pages, i), trim, { x: px(bleed), y: px(bleed) });
    pages.push(await toPage(canvas, w + 2 * bleed, h + 2 * bleed));
  }
  return buildPdf(pages, bleed);
}

// One sheet: back cover, spine, front cover.
export async function coverPdf(job: Job, spine: number, progress: (note: string) => void) {
  progress('Drawing the cover…');
  const { book } = job;
  const { w, h } = book.shape;
  const bleed = PRINTER.bleed;
  const width = 2 * w + spine + 2 * bleed;
  const height = h + 2 * bleed;
  const { canvas, context } = blank(width, height);
  const b = px(bleed);
  const frontX = px(bleed + w + spine);
  const panels = [
    { page: book.back, from: 0, to: px(bleed + w), x: b },
    { page: book.front, from: frontX, to: canvas.width, x: frontX },
  ];
  for (const panel of panels) {
    context.save();
    context.beginPath();
    context.rect(panel.from, 0, panel.to - panel.from, canvas.height);
    context.clip();
    context.fillStyle = panel.page.background;
    context.fillRect(panel.from, 0, panel.to - panel.from, canvas.height);
    // Photos on the spine side stop at the fold; the clip trims any excess.
    await drawElements(context, job, panel.page.elements, { x: panel.x, y: b, w: px(w), h: px(h) }, { x: b, y: b });
    context.restore();
  }

  const spineFrom = px(bleed + w);
  const spineWide = frontX - spineFrom;
  context.fillStyle = book.spine.background;
  context.fillRect(spineFrom, 0, spineWide, canvas.height);
  if (book.spine.text) {
    const family = fontFamily(book.spine.font, job.host);
    const size = spineWide * 0.7;
    await document.fonts.load(`${size}px ${family}`, book.spine.text);
    context.save();
    context.translate(spineFrom + spineWide / 2, canvas.height / 2);
    context.rotate(Math.PI / 2);
    context.font = `${size}px ${family}`;
    context.fillStyle = book.spine.color;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(book.spine.text, 0, 0);
    context.restore();
  }
  return buildPdf([await toPage(canvas, width, height)], bleed);
}
