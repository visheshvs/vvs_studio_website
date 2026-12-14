import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newBook, newPhoto } from './model.ts';
import { buildPdf, exportWarnings } from './export.ts';

test('warns about soft photos and empty frames', () => {
  const book = newBook('A', { w: 12, h: 9 });
  book.photos = [{ id: 'p', name: 'small.jpg', original: 'p.jpg', width: 600, height: 400 }];
  book.pages[0].elements.push(newPhoto({ photoId: 'p' }), newPhoto());
  const warnings = exportWarnings(book).join('\n');
  assert.match(warnings, /small\.jpg is only \d+ dpi/);
  assert.match(warnings, /empty photo frame/);
});

test('the PDF table of contents points at each object', () => {
  const pdf = Buffer.from(buildPdf([{ jpeg: new Uint8Array([1, 2, 3]), pixelWidth: 1, pixelHeight: 1, widthIn: 2, heightIn: 2 }])).toString('latin1');
  const start = Number(pdf.match(/startxref\n(\d+)/)![1]);
  assert.ok(pdf.slice(start).startsWith('xref'));
  [...pdf.slice(start).matchAll(/(\d{10}) 00000 n/g)].forEach((m, i) => assert.ok(pdf.slice(Number(m[1])).startsWith(`${i + 1} 0 obj`)));
  assert.match(pdf, /\/MediaBox \[0 0 144 144\]/);
});
