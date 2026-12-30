import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toRoomBook, shelfSlots, bookWidth, BOOK_HEIGHT, MOST, STEP_BACK, ROW, rowPlaces, rowSize } from './roomBooks.ts';
import { newBook, newPhoto } from './photobook/model.ts';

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
  assert.deepEqual(room.spine, { text: 'Proof of Concept', color: '#1c1917', background: '#f4f1ea' });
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

test('a book is drawn 25.5 cm tall and as wide as its shape, within limits', () => {
  assert.equal(BOOK_HEIGHT, 0.255);
  assert.ok(Math.abs(bookWidth({ width: 12, height: 9 }) - 0.34) < 1e-12);
  assert.ok(Math.abs(bookWidth({ width: 8, height: 8 }) - 0.255) < 1e-12);
  assert.ok(Math.abs(bookWidth({ width: 9, height: 12 }) - 0.19125) < 1e-12);
  assert.equal(bookWidth({ width: 30, height: 5 }), 0.38);
  assert.equal(bookWidth({ width: 2, height: 12 }), 0.16);
});

test('no books, no places', () => {
  assert.deepEqual(shelfSlots([], SHELF), []);
});

test('up to three books stand side by side, centred, without touching', () => {
  for (const n of [1, 2, 3]) {
    const slots = shelfSlots(made(n), SHELF);
    assert.equal(slots.length, n);
    for (const slot of slots) {
      assert.equal(slot.back, 0);
      assert.equal(slot.h, BOOK_HEIGHT);
      assert.ok(slot.x - slot.w / 2 >= -1e-9 && slot.x + slot.w / 2 <= SHELF + 1e-9);
    }
    for (let i = 1; i < n; i++) assert.ok(slots[i].x - slots[i].w / 2 > slots[i - 1].x + slots[i - 1].w / 2);
    const left = slots[0].x - slots[0].w / 2, right = SHELF - (slots[n - 1].x + slots[n - 1].w / 2);
    assert.ok(Math.abs(left - right) < 1e-9, 'centred');
  }
});

test('four to seven overlap: the first in front, each next one along and back', () => {
  for (const n of [4, 5, 6, 7]) {
    const slots = shelfSlots(made(n), SHELF);
    assert.equal(slots.length, n);
    for (let i = 1; i < n; i++) {
      const strip = slots[i].x + slots[i].w / 2 - (slots[i - 1].x + slots[i - 1].w / 2);
      assert.ok(strip > 0.08, 'each shows a strip of itself');
      assert.ok(slots[i].seen > slots[i - 1].x + slots[i - 1].w / 2 && slots[i].seen < slots[i].x + slots[i].w / 2, 'its middle is in that strip');
      assert.ok(Math.abs(slots[i].back - slots[i - 1].back - STEP_BACK) < 1e-12);
    }
    assert.equal(slots[0].back, 0);
    assert.ok(slots[0].x - slots[0].w / 2 >= -1e-9 && slots[n - 1].x + slots[n - 1].w / 2 <= SHELF + 1e-9, 'the row fits the shelf');
  }
});

test('past seven, only the first seven are shown', () => {
  const slots = shelfSlots(made(12), SHELF);
  assert.equal(slots.length, MOST);
  assert.deepEqual(slots.map((slot) => slot.slug), made(7).map((book) => book.slug));
});

test('books of different shapes still fit', () => {
  const mixed = [{ slug: 'a', width: 12, height: 9 }, { slug: 'b', width: 9, height: 12 }, { slug: 'c', width: 14, height: 11 }, { slug: 'd', width: 8, height: 8 }, { slug: 'e', width: 11.69, height: 8.27 }];
  const slots = shelfSlots(mixed, SHELF);
  assert.ok(slots[0].x - slots[0].w / 2 >= -1e-9 && slots[4].x + slots[4].w / 2 <= SHELF + 1e-9);
});

test('spines out: the row fits the shelf, whichever book is in front, and no two overlap', () => {
  const widths = made(ROW.most).map((book) => rowSize(book).w);
  for (const at of [0, 9, ROW.most - 1]) {
    const x = rowPlaces(widths, at, SHELF), half = (i: number) => (i === at ? widths[i] : ROW.thick) / 2;
    assert.ok(x[0] - half(0) >= 0 && x[x.length - 1] + half(x.length - 1) <= SHELF);
    for (let i = 1; i < x.length; i++) assert.ok(x[i] - half(i) >= x[i - 1] + half(i - 1));
  }
});

test('spines out: every shape stays inside the shelf and keeps its shape', () => {
  for (const [width, height] of [[14, 11], [8, 10], [6, 9], [20, 8]]) {
    const { w, h } = rowSize({ width, height });
    assert.ok(w <= ROW.wide + 1e-9 && h <= 0.255 + 1e-9 && Math.abs(w / h - width / height) < 1e-9);
  }
});
