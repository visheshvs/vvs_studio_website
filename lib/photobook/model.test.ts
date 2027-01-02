import { test } from 'node:test';
import assert from 'node:assert/strict';
import { publishedDesign, applyPreset, changeShape, freeSlug, newBook, newPage, newPhoto, newText, movePage, nudgePage, PRESETS, removePages, RESERVED, sameDesign, slugify, snap, spreads, visibleElements } from './model.ts';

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

// A book whose pages are named a, b, c…; `shared` names left pages with a photo across the fold.
function lettered(count: number, shared = '') {
  const book = newBook('A', { w: 8, h: 8 });
  book.pages = Array.from({ length: count }, (_, i) => ({ ...newPage(), id: 'abcdefghij'[i] }));
  for (const id of shared) book.pages.find((p) => p.id === id)!.elements.push(newPhoto({ x: 0, w: 2 }));
  return book;
}
const order = (book: ReturnType<typeof newBook>) => book.pages.map((p) => p.id).join('');

test('a page moves to the gap it is dropped in, and the covers stay', () => {
  const book = lettered(5);
  assert.equal(order(movePage(book, 0, 3)), 'bcade');
  assert.equal(order(movePage(book, 4, 0)), 'eabcd');
  assert.equal(order(movePage(book, 1, 5)), 'acdeb');
  assert.equal(movePage(book, 2, 3), book);
  const moved = movePage(book, 0, 3);
  assert.equal(moved.front, book.front);
  assert.equal(moved.back, book.back);
});

test('the first and last pages have nowhere further to go', () => {
  const book = lettered(4);
  assert.equal(nudgePage(book, 0, -1), book);
  assert.equal(nudgePage(book, 3, 1), book);
  assert.equal(order(nudgePage(book, 1, 1)), 'acbd');
});

test('pages sharing a photo move together', () => {
  const book = lettered(6, 'b');
  assert.equal(order(nudgePage(book, 1, 1)), 'adebcf');
  assert.equal(order(nudgePage(book, 2, 1)), 'adebcf');
});

test('pages sharing a photo face each other after any move, and no page is lost', () => {
  for (const shared of ['b', 'd', 'bd', 'bf', 'bdf', 'bdfh']) {
    for (const count of [7, 8, 9, 10]) {
      const book = lettered(count, [...shared].filter((id) => 'abcdefghij'.indexOf(id) + 1 < count).join(''));
      const moves = book.pages.flatMap((_, i) => [nudgePage(book, i, 1), nudgePage(book, i, -1), ...Array.from({ length: count + 1 }, (_, gap) => movePage(book, i, gap))]);
      for (const moved of moves) {
        assert.equal([...order(moved)].sort().join(''), order(book));
        moved.pages.forEach((p, i) => {
          if (!p.elements.length) return;
          assert.equal(i % 2, 1, `${order(moved)}: ${p.id} is not a left page`);
          assert.equal(moved.pages[i + 1].id, order(book)[order(book).indexOf(p.id) + 1]);
        });
      }
    }
  }
});

test('a photo off the outer edge is marked when it would run onto the next page', () => {
  const book = lettered(4);
  book.pages[2].elements.push(newPhoto({ x: 0.5, w: 0.6 }));
  assert.deepEqual(nudgePage(book, 2, -1).checkPages, ['c']);
  assert.deepEqual(nudgePage(book, 0, 1).checkPages, []);
});

test('two versions are the same when only the saving time differs', () => {
  const book = lettered(4);
  assert.ok(sameDesign(book, { ...book, updatedAt: 'later' }));
  assert.ok(!sameDesign(book, nudgePage(book, 0, 1)));
});

test('removing pages: one, several, a pair sharing a photo, and never the last one', () => {
  assert.equal(order(removePages(lettered(5), ['b'])), 'acde');
  assert.equal(order(removePages(lettered(5), ['a', 'd'])), 'bce');
  assert.equal(order(removePages(lettered(6, 'b'), ['c'])), 'adef');
  const all = lettered(2);
  assert.equal(removePages(all, ['a', 'b']), all);
  const marked = { ...lettered(4), checkPages: ['b', 'c'] };
  assert.deepEqual(removePages(marked, ['b']).checkPages, ['c']);
});

test('pages sharing a photo still face each other after any one page is removed', () => {
  for (const shared of ['b', 'd', 'bd', 'bf', 'bdf']) {
    for (const count of [7, 8]) {
      const book = lettered(count, shared);
      for (const page of book.pages) {
        const out = removePages(book, [page.id]);
        out.pages.forEach((p, i) => {
          if (!p.elements.length) return;
          assert.equal(i % 2, 1, `${order(out)}: ${p.id} is not a left page`);
          assert.equal(out.pages[i + 1].id, order(book)[order(book).indexOf(p.id) + 1]);
        });
      }
    }
  }
});

test('a book never takes one of the Designer\'s own addresses', () => {
  assert.equal(freeSlug('Music'), 'music-book');
  assert.equal(freeSlug('  WALL! '), 'wall-book');
  for (const name of RESERVED) assert.ok(!RESERVED.includes(freeSlug(name)));
  for (const title of ['Music', 'Wall', 'Log', 'Pictures', 'Photos', 'Waiting']) assert.equal(newBook(title, { w: 8, h: 8 }).slug, `${title.toLowerCase()}-book`);
  // Nor the safe name another book already has.
  assert.equal(freeSlug('Music', ['music-book']), 'music-book-2');
  assert.equal(newBook('Music', { w: 8, h: 8 }, ['music-book', 'music-book-2']).slug, 'music-book-3');
  // Other titles, and the books that exist, keep the slug they always had.
  assert.equal(freeSlug('Music for Airports', ['music-for-airports']), 'music-for-airports');
  assert.equal(freeSlug('Buckskin Gulch'), 'buckskin-gulch');
  assert.equal(newBook('Logbook', { w: 8, h: 8 }).slug, 'logbook');
  assert.equal(newBook('Music', { w: 8, h: 8 }).title, 'Music');
});
