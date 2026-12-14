import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newBook, newPhoto } from './model.ts';
import { buildPdf, extendIntoBleed, printWarnings } from './print.ts';

test('photos on an edge run into the bleed', () => {
  const out = extendIntoBleed(newPhoto({ x: 0, y: 0.2, w: 1, h: 0.5 }), 0.01, 0.02);
  assert.deepEqual([out.x, out.w, out.y, out.h].map((n) => +n.toFixed(6)), [-0.01, 1.02, 0.2, 0.5]);
});

test('warns about soft photos and odd page counts', () => {
  const book = newBook('A', { w: 12, h: 9 });
  book.pages = book.pages.slice(0, 3);
  book.photos = [{ id: 'p', name: 'small.jpg', original: 'p.jpg', width: 600, height: 400 }];
  book.pages[0].elements.push(newPhoto({ photoId: 'p' }));
  const warnings = printWarnings(book, 0.1).join('\n');
  assert.match(warnings, /odd number/);
  assert.match(warnings, /small\.jpg would print at \d+ dpi/);
});

test('the PDF table of contents points at each object', () => {
  const pdf = Buffer.from(buildPdf([{ jpeg: new Uint8Array([1, 2, 3]), pixelWidth: 1, pixelHeight: 1, widthIn: 2.25, heightIn: 2.25 }], 0.125)).toString('latin1');
  const start = Number(pdf.match(/startxref\n(\d+)/)![1]);
  assert.ok(pdf.slice(start).startsWith('xref'));
  [...pdf.slice(start).matchAll(/(\d{10}) 00000 n/g)].forEach((m, i) => assert.ok(pdf.slice(Number(m[1])).startsWith(`${i + 1} 0 obj`)));
  assert.match(pdf, /\/TrimBox \[9 9 153 153\]/);
});
