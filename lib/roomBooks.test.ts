import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toRoomBook, ROW, rowPlaces, rowSize, rowTakes, rowThick } from './roomBooks.ts';
import { newBook, newPhoto, newText } from './photobook/model.ts';

const SHELF = 1.09; // the white shelf's clear width in scene/room.js
const made = (n: number, width = 12, height = 9) => Array.from({ length: n }, (_, i) => ({ slug: 'book-' + i, width, height }));

test('a photobook becomes its cover words, in the book\'s own places', () => {
  const book = newBook('Proof of Concept', { w: 12, h: 9 });
  const room = toRoomBook(book, 'https://example.test/photobooks/proof-of-concept');
  assert.equal(room.slug, 'proof-of-concept');
  assert.equal(room.title, 'Proof of Concept');
  assert.deepEqual([room.width, room.height], [12, 9]);
  assert.equal(room.cover.background, '#f4f1ea');
  assert.equal(room.cover.texts.length, 1);
  assert.deepEqual(
    { ...room.cover.texts[0] },
    { x: 0.15, y: 0.42, w: 0.7, h: 0.16, text: 'Proof of Concept', font: 'lora', size: 0.08, color: '#1c1917', align: 'center', lineHeight: 1.3 },
  );
  assert.deepEqual(room.spine, { text: 'Proof of Concept', color: '#1c1917', background: '#f4f1ea', font: 'lora' });
  assert.deepEqual(room.cover.photos, []);
});

test('a cover photo gets its web address; an empty frame and empty words are left out', () => {
  const book = newBook('With a photo', { w: 8, h: 10 });
  book.photos.push({ id: 'abc123', name: '', width: 2000, height: 1500, original: '' });
  book.front.elements.push(newPhoto({ photoId: 'abc123', x: 0, y: 0, w: 1, h: 0.6, focusX: 0.3, focusY: 0.7 }));
  book.front.elements.push(newPhoto({ photoId: null }));
  book.front.elements.push(newPhoto({ photoId: 'not-in-the-book' }));
  book.front.elements[0] = { ...book.front.elements[0], text: '   ' } as typeof book.front.elements[0];
  const room = toRoomBook(book, '/base', { lora: 'Lora, serif' });
  assert.deepEqual(room.cover.photos, [{ src: '/base/abc123.jpg', x: 0, y: 0, w: 1, h: 0.6, focusX: 0.3, focusY: 0.7 }]);
  assert.deepEqual(room.cover.texts, []);
});

test('a font family can be named for a book font', () => {
  const room = toRoomBook(newBook('Fonts', { w: 8, h: 8 }), '/base', { lora: 'Lora, serif' });
  assert.equal(room.cover.texts[0].font, 'Lora, serif');
});

test('the row fits the shelf, whichever book is in front, and no two overlap', () => {
  for (const n of [1, 2, 12, ROW.most]) {
    const widths = made(n).map((book) => rowSize(book).w), thick = rowThick(n, SHELF);
    for (const at of new Set([0, Math.floor(n / 2), n - 1])) {
      const x = rowPlaces(widths, at, SHELF), half = (i: number) => (i === at ? widths[i] : thick) / 2;
      assert.equal(x.length, n);
      assert.ok(x[0] - half(0) >= SHELF - rowTakes(widths, SHELF) - 1e-9 && x[0] - half(0) >= 0 && x[n - 1] + half(n - 1) <= SHELF);
      for (let i = 1; i < n; i++) assert.ok(x[i] - half(i) >= x[i - 1] + half(i - 1));
    }
  }
});

test('the row ends at the right end of the shelf, and only a very long one gets thinner spines', () => {
  const widths = made(12).map((book) => rowSize(book).w), x = rowPlaces(widths, 3, SHELF);
  assert.ok(SHELF - (x[11] + ROW.thick / 2) < 0.03);
  assert.equal(rowThick(12, SHELF), ROW.thick);
  assert.ok(rowThick(ROW.most, SHELF) < ROW.thick && rowThick(ROW.most, SHELF) > 0.018);
});

test('every shape stays inside the shelf and keeps its shape', () => {
  for (const [width, height] of [[14, 11], [8, 10], [6, 9], [20, 8]]) {
    const { w, h } = rowSize({ width, height });
    assert.ok(w <= ROW.wide + 1e-9 && h <= 0.255 + 1e-9 && Math.abs(w / h - width / height) < 1e-9);
  }
});

test('the back is the book’s own back cover, not a copy of the front', () => {
  const book = newBook('Two sides', { w: 12, h: 9 });
  book.photos.push({ id: 'abc123', name: '', width: 2000, height: 1500, original: '' });
  book.back = { id: 'b', background: '#8c5c32', elements: [newText({ text: 'Gulch', letterSpacing: 0.28, align: 'left' }), newPhoto({ photoId: 'abc123', zoom: 2 })] };
  const { back, cover } = toRoomBook(book, '/base');
  assert.equal(back.background, '#8c5c32');
  assert.deepEqual([back.texts[0].text, back.texts[0].letterSpacing, back.texts[0].align], ['Gulch', 0.28, 'left']);
  assert.equal(back.photos[0].zoom, 2);
  assert.equal(cover.photos.length, 0);
});
