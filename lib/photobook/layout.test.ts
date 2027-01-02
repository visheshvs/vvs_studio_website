import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bookProblems } from './check.ts';
import { align, autoLayout, editElements, isBlank, keepRatio, pasted, PACES, photoUses, rehome } from './layout.ts';
import { changeShape, duplicatePage, fitToPhoto, newBook, newPage, newPhoto, newText, photoRatio, type Photobook } from './model.ts';
import { bandcampId, canPlay, readLink, smallPlayer } from './track.ts';

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
function withPhotos(sizes: [number, number][], shape = { w: 12, h: 9 }): Photobook {
  const book = newBook('A', shape);
  book.photos = sizes.map(([width, height], i) => ({ id: `p${i}`, name: `${i}.jpg`, original: `p${i}.jpg`, width, height }));
  return book;
}

test('a locked resize keeps the proportions and the corner or side across from the handle', () => {
  const start = { x: 0.2, y: 0.2, w: 0.4, h: 0.2 };
  assert.deepEqual(keepRatio(start, { x: 0.2, y: 0.2, w: 0.6, h: 0.9 }, 'se', 0.5), { x: 0.2, y: 0.2, w: 0.6, h: 0.3 });
  const nw = keepRatio(start, { x: 0.4, y: 0.1, w: 0.2, h: 0.3 }, 'nw', 0.5);
  near(nw.x + nw.w, 0.6);
  near(nw.y + nw.h, 0.4);
  const s = keepRatio(start, { ...start, h: 0.4 }, 's', 0.5);
  near(s.w, 0.8);
  near(s.x + s.w / 2, 0.4);
  near(s.y, 0.2);
});

test('a locked frame takes its photo’s shape, also after the page shape changes', () => {
  const book = withPhotos([[3000, 2000]]);
  const frame = newPhoto({ photoId: 'p0', locked: true, x: 0, y: 0, w: 1, h: 1 });
  const inside = fitToPhoto(book, frame, true);
  near((inside.w * 12) / (inside.h * 9), 1.5);
  assert.ok(inside.w <= 1 && inside.h <= 1);
  book.pages[0].elements.push(inside);
  const square = changeShape(book, { w: 8, h: 8 });
  const e = square.pages[0].elements[0];
  near(e.w / e.h, 1.5);
  assert.equal(fitToPhoto(book, { ...frame, locked: false }).w, 1);
});

test('lining up and spacing', () => {
  const boxes = [{ x: 0.1, y: 0, w: 0.2, h: 0.1 }, { x: 0.35, y: 0.5, w: 0.1, h: 0.1 }, { x: 0.7, y: 0.2, w: 0.3, h: 0.3 }];
  assert.deepEqual(align(boxes, 'left').map((b) => b.x), [0.1, 0.1, 0.1]);
  align(boxes, 'right').forEach((b) => near(b.x + b.w, 1));
  const across = align(boxes, 'across');
  near(across[1].x - across[0].x - across[0].w, across[2].x - across[1].x - across[1].w);
  near(align([boxes[0]], 'centre')[0].x, 0.4);
  near(align([boxes[0]], 'centre', { x: 1, y: 0, w: 1, h: 1 })[0].x, 1.4);
});

test('an element belongs to the page that holds its middle', () => {
  const book = newBook('A', { w: 8, h: 8 });
  const e = newPhoto({ x: 0.9, w: 0.5 });
  const across = newPhoto({ x: 0, w: 2 });
  book.pages[1].elements.push(e, across);
  const slots = [{ pageId: book.pages[1].id, offset: 0 }, { pageId: book.pages[2].id, offset: 1 }];
  const next = rehome(book, slots, [e.id, across.id]);
  assert.deepEqual(next.pages[1].elements.map((x) => x.id), [across.id]);
  near(next.pages[2].elements[0].x, -0.1);
  assert.equal(editElements(book, [e.id], (x) => ({ ...x, y: 0.3 })).pages[1].elements[0].y, 0.3);
});

test('pasting: beside the original, in place on another page, and still across when it lay across', () => {
  const page = newPage();
  const e = newPhoto({ x: 0.1, y: 0.1 });
  page.elements.push(e);
  const [beside] = pasted([{ element: e, right: true }], page, true);
  near(beside.x, 0.13);
  assert.notEqual(beside.id, e.id);
  near(pasted([{ element: e, right: true }], newPage(), false)[0].x, 0.1);
  near(pasted([{ element: newPhoto({ x: -1, w: 2 }), right: true }], newPage(), false)[0].x, 0);
  near(pasted([{ element: newPhoto({ x: 0, w: 2 }), right: false }], newPage(), true)[0].x, -1);
});

test('a page’s copy comes after it, and a pair sharing a photo is copied whole', () => {
  const book = withPhotos([[3, 2]]);
  book.pages[0].elements.push(newText());
  const one = duplicatePage(book, 0)!;
  assert.equal(one.book.pages.length, 5);
  assert.equal(one.book.pages[1].id, one.id);
  assert.notEqual(one.book.pages[1].elements[0].id, book.pages[0].elements[0].id);
  book.pages[1].elements.push(newPhoto({ x: 0, w: 2, photoId: 'p0' }));
  const pair = duplicatePage(book, 2)!;
  assert.equal(pair.book.pages.length, 6);
  const wide = pair.book.pages.flatMap((p, i) => (p.elements.some((e) => e.w === 2) ? [i % 2] : []));
  assert.deepEqual(wide, [1, 1]);
  const shifted = duplicatePage(book, 0)!.book.pages.findIndex((p) => p.elements.some((e) => e.w === 2));
  assert.equal(shifted % 2, 1);
  assert.equal(photoUses(pair.book).get('p0'), 2);
});

test('auto-layout places every photo once, in order, uncropped and on the page, and leaves full pages alone', () => {
  const sizes: [number, number][] = [[3000, 2000], [2000, 3000], [4000, 3000], [1000, 1000], [6000, 2000], [2000, 3000], [2000, 3000], [3000, 2000], [4000, 3000], [3000, 2000], [3000, 2000]];
  for (const shape of [{ w: 12, h: 9 }, { w: 8, h: 8 }, { w: 6, h: 9 }]) {
    for (const { id: pace } of PACES) {
      const book = withPhotos(sizes, shape);
      book.pages[1].elements.push(newText({ text: 'Kept' }));
      const { book: out, firstId } = autoLayout(book, book.photos.map((p) => p.id), pace)!;
      assert.equal(out.pages[1], book.pages[1]);
      assert.equal(out.pages[0].id, firstId);
      const placed = out.pages.flatMap((p) => p.elements.flatMap((e) => (e.type === 'photo' ? [e] : [])));
      assert.deepEqual(placed.map((e) => e.photoId), book.photos.map((p) => p.id));
      for (const e of placed) {
        assert.ok(e.x >= -1e-9 && e.y >= -1e-9 && e.x + e.w <= 1 + 1e-9 && e.y + e.h <= 1 + 1e-9);
        if (e.w < 1) near(e.h / e.w, photoRatio(out, e.photoId)!);
      }
      assert.ok(out.pages.every((_, i) => !isBlank(out.pages, i)) || pace !== 'calm');
    }
  }
  assert.equal(autoLayout(withPhotos([]), ['gone'], 'calm'), null);
});

test('the check before publishing', () => {
  const book = withPhotos([[6000, 4000], [500, 400]]);
  book.pages = [newPage(), newPage(), newPage(), newPage()];
  book.pages[0].elements.push(newPhoto({ photoId: 'p0', x: 0, y: 0, w: 1, h: 1 }), newPhoto());
  book.pages[1].elements.push(newPhoto({ photoId: 'p1', x: 0, y: 0, w: 1, h: 1 }), newText({ text: 'Too far to the right', align: 'right', x: 0.5, w: 0.5 }));
  book.pages[2].elements.push(newText({ text: 'Fine', x: 0, w: 1 }), newText({ x: 0.2, w: 0.6 }));
  const found = bookProblems(book).map((p) => `${p.where}: ${p.text}`);
  assert.deepEqual(found, [
    '0: An empty photo frame. Readers will not see it.',
    '1: 1.jpg may look blurry at this size.',
    '1: “Too far to the right” runs into the fold.',
    '2: A text box still says “Your words here”.',
    '3: A blank page.',
  ]);
  const zoomed = withPhotos([[6000, 4000]]);
  zoomed.pages = [{ ...newPage(), elements: [newPhoto({ photoId: 'p0', x: 0, y: 0, w: 1, h: 1, zoom: 3 })] }];
  assert.equal(bookProblems(zoomed).length, 1);
});

test('links to tracks', () => {
  assert.equal(readLink('https://tycho.bandcamp.com/track/awake?from=x')?.page, 'https://tycho.bandcamp.com/track/awake');
  assert.equal(readLink('soundcloud.com/forss/flickermood')?.service, 'soundcloud');
  assert.equal(readLink('https://open.spotify.com/intl-de/track/4uLU6hMCjMI75M1A2tKUQC?si=1')?.player, 'https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC');
  const code = '<iframe src="https://bandcamp.com/EmbeddedPlayer/album=12/size=large/track=34/transparent=true/" seamless><a href="https://a.bandcamp.com/album/b">B by A</a></iframe>';
  assert.match(readLink(code)?.player ?? '', /EmbeddedPlayer\/track=34\//);
  assert.equal(readLink(code)?.title, 'B by A');
  assert.equal(smallPlayer({ service: 'bandcamp', title: '', link: '', player: 'https://bandcamp.com/EmbeddedPlayer/track=34/size=large/tracklist=false/artwork=small/transparent=true/' }), 'https://bandcamp.com/EmbeddedPlayer/track=34/size=small/tracklist=false/transparent=true/');
  for (const bad of ['', 'hello', 'https://bandcamp.com.evil.com/track/a', 'https://evil.com/?x=soundcloud.com/a', 'javascript:alert(1)', 'https://tycho.bandcamp.com/', 'http://localhost/track/a']) assert.equal(readLink(bad), null, bad);
  const page = '<meta property="og:title" content="Awake &amp; Up, by Tycho"> <meta name="bc-page-properties" content="{&quot;item_type&quot;:&quot;t&quot;,&quot;item_id&quot;:148177487}">';
  assert.deepEqual(bandcampId(page), { kind: 'track', id: '148177487', title: 'Awake & Up by Tycho' });
  const track = { service: 'spotify' as const, title: 'A', link: 'https://open.spotify.com/track/a', player: 'https://open.spotify.com/embed/track/a' };
  assert.ok(canPlay(track));
  assert.ok(!canPlay({ ...track, player: 'https://evil.com/' }) && !canPlay(undefined));
});
