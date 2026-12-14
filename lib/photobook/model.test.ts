import { test } from 'node:test';
import assert from 'node:assert/strict';
import { publishedDesign, applyPreset, changeShape, newBook, newPage, newPhoto, newText, PRESETS, slugify, snap, spreads, visibleElements } from './model.ts';

test('page 1 sits alone on the right', () => {
  assert.deepEqual(spreads(4), [[null, 0], [1, 2], [3, null]]);
});

test('a photo across a spread shows on both pages', () => {
  const pages = [newPage(), newPage(), newPage()];
  pages[1].elements.push(newPhoto({ x: 0, w: 2 }));
  assert.equal(visibleElements(pages, 2)[0].x, -1);
  assert.equal(visibleElements(pages, 0).length, 0);
});

test('the spread preset on a right page reaches back to the left one', () => {
  const spread = PRESETS.find((p) => p.id === 'spread')!;
  assert.equal(applyPreset(newPage(), spread, 2).elements[0].x, -1);
  assert.equal(applyPreset(newPage(), spread, 1).elements[0].x, 0);
});

test('presets keep photos and text', () => {
  const page = newPage();
  page.elements.push(newPhoto({ photoId: 'a' }), newText());
  const out = applyPreset(page, PRESETS.find((p) => p.id === 'two')!, 0);
  assert.deepEqual(out.elements.map((e) => (e.type === 'photo' ? e.photoId : 'text')), ['a', null, 'text']);
});

test('changing shape flags pages with content', () => {
  const book = newBook('Proof of Concept', { w: 12, h: 9 });
  assert.deepEqual(changeShape(book, { w: 8, h: 8 }).checkPages, [book.front.id]);
});

test('slugs and snapping', () => {
  assert.equal(slugify('  Proof of Concept! '), 'proof-of-concept');
  assert.deepEqual(snap(0.497, [0], [0.5], 0.01), { value: 0.5, guide: 0.5 });
  assert.equal(snap(0.4, [0], [0.5], 0.01).guide, null);
});

test('a published design holds only placed photos, without file names', () => {
  const book = newBook('A', { w: 8, h: 8 });
  book.photos = ['used', 'spare'].map((id) => ({ id, name: 'IMG.jpg', original: `${id}.jpg`, width: 1, height: 1 }));
  book.pages[0].elements.push(newPhoto({ photoId: 'used' }));
  assert.deepEqual(publishedDesign(book).photos, [{ id: 'used', name: '', original: '', width: 1, height: 1 }]);
});
