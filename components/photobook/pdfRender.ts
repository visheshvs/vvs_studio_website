// Draws pages for the PDF from the full-resolution originals.
import { visibleElements, type Element, type Photobook, type TextElement } from '@/lib/photobook/model';
import { buildPdf, DPI, type PdfPage } from '@/lib/photobook/export';
import { fontCss } from './PageView';

type Rect = { x: number; y: number; w: number; h: number }; // pixels

const px = (inches: number) => Math.round(inches * DPI);

// Canvas cannot read CSS variables, so ask the page what each font resolves to.
function fontFamily(id: string, host: HTMLElement) {
  const probe = document.createElement('span');
  probe.style.fontFamily = fontCss(id);
  host.appendChild(probe);
  const family = getComputedStyle(probe).fontFamily;
  probe.remove();
  return family;
}

async function drawPhoto(context: CanvasRenderingContext2D, url: string, box: Rect, focusX: number, focusY: number, zoom = 1) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('An original photo is missing');
  const image = await createImageBitmap(await res.blob(), { imageOrientation: 'from-image' });
  const scale = Math.max(box.w / image.width, box.h / image.height) * zoom;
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

export async function drawElements(context: CanvasRenderingContext2D, job: Job, elements: Element[], page: Rect) {
  for (const e of elements) {
    const box = { x: e.x * page.w, y: e.y * page.h, w: e.w * page.w, h: e.h * page.h };
    if (e.type === 'text') await drawText(context, e, box, page.h, fontFamily(e.font, job.host));
    else {
      const photo = job.book.photos.find((p) => p.id === e.photoId);
      if (photo) await drawPhoto(context, `${job.originals}/${photo.original}`, box, e.focusX, e.focusY, e.zoom);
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

// Front cover, the inside pages, then the back cover, each at the book's page shape.
export async function bookPdf(job: Job, progress: (note: string) => void) {
  const { book } = job;
  const { w, h } = book.shape;
  const sides = [
    { ...book.front, elements: book.front.elements },
    ...book.pages.map((page, i) => ({ ...page, elements: visibleElements(book.pages, i) })),
    { ...book.back, elements: book.back.elements },
  ];
  const pages: PdfPage[] = [];
  for (const [i, side] of sides.entries()) {
    progress(`Drawing page ${i + 1} of ${sides.length}…`);
    const { canvas, context } = blank(w, h);
    context.fillStyle = side.background;
    context.fillRect(0, 0, canvas.width, canvas.height);
    await drawElements(context, job, side.elements, { x: 0, y: 0, w: canvas.width, h: canvas.height });
    pages.push(await toPage(canvas, w, h));
  }
  return buildPdf(pages);
}
