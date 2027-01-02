import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { findLibrary } from './designerLibrary.ts';
import { fileNameFor, filterLibrary, mergeSame, roomTaken, sizeWords, titleOf, typeOf, whereOf, type Found } from './designerLibraryView.ts';

const found = (id: string, over: Partial<Found> = {}): Found => ({
  id, source: 'book', from: 'Buckskin Gulch', name: `${id}.jpg`, width: 300, height: 200, thumb: `/t/${id}`, full: `/f/${id}`,
  bytes: 1000, copies: 1, same: '', uses: [{ source: 'book', from: 'Buckskin Gulch', href: '/designer/buckskin', slug: 'buckskin' }], ...over,
});
const onWall = { source: 'wall' as const, from: 'Gallery wall', href: '/designer/wall', detail: 'Oakland, CA, 2026' };

test('the same photo put in twice shows once, with every place it is used', () => {
  const photos = mergeSame([
    found('a', { same: 'x', name: 'DSCF8511.JPG' }),
    found('b'),
    found('c', { same: 'x', source: 'wall', from: 'Gallery wall', name: 'photo-my9yuc5bd0znpk.jpg', uses: [onWall] }),
  ]);
  assert.deepEqual(photos.map((p) => p.id), ['a', 'b']);
  assert.equal(photos[0].copies, 2);
  assert.equal(photos[0].name, 'DSCF8511.JPG');
  assert.deepEqual(photos[0].uses.map((u) => u.from), ['Buckskin Gulch', 'Gallery wall']);
  assert.equal(roomTaken(photos), 3000);
});

test('a copy that is in no frame is not told of beside one that is', () => {
  const idle = { source: 'wall' as const, from: 'Gallery wall', href: '/designer/wall', detail: 'not in a frame now', unused: true as const };
  const [photo] = mergeSame([found('a', { same: 'x', source: 'wall', uses: [idle] }), found('b', { same: 'x', source: 'wall', uses: [onWall] })]);
  assert.deepEqual(photo.uses, [onWall]);
  const [other] = mergeSame([found('a', { same: 'x', source: 'wall', uses: [idle] }), found('b', { same: 'x' })]);
  assert.equal(other.uses.length, 2);
});

test('a copy that still has the photo\'s own name gives it to the first one found', () => {
  const [photo] = mergeSame([found('a', { same: 'x', name: 'photo-my9yuc5bd0znpk.jpg' }), found('b', { same: 'x', name: 'Slot canyon.jpg' })]);
  assert.equal(photo.name, 'Slot canyon.jpg');
});

test('photos without a fingerprint are never taken for each other', () => {
  assert.equal(mergeSame([found('a'), found('b')]).length, 2);
});

test('the filter looks at the name and the place, and at the kinds switched on', () => {
  const photos = mergeSame([found('a', { name: 'DSCF8511.JPG' }), found('b', { source: 'wall', from: 'Gallery wall', uses: [onWall] })]);
  assert.deepEqual(filterLibrary(photos, 'dscf').map((p) => p.id), ['a']);
  assert.deepEqual(filterLibrary(photos, 'oakland 2026').map((p) => p.id), ['b']);
  assert.deepEqual(filterLibrary(photos, 'buckskin').map((p) => p.id), ['a']);
  assert.deepEqual(filterLibrary(photos, '', ['wall']).map((p) => p.id), ['b']);
  assert.deepEqual(filterLibrary(photos, '', ['wall', 'book']).map((p) => p.id), ['a', 'b']);
  assert.deepEqual(filterLibrary(photos, 'oakland', ['book']), []);
  assert.equal(filterLibrary(photos, '  ').length, 2);
});

test('a photo is called by its own name, or by where it hangs when its file only has a made-up one', () => {
  const [book, hung, idle] = mergeSame([
    found('a', { name: 'DSCF8511.JPG' }),
    found('b', { source: 'wall', from: 'Gallery wall', name: 'photo-my9yuc5bd0znpk.jpg', uses: [onWall] }),
    found('c', { source: 'room', from: 'Pictures for the room', name: 'wallpaper-my3oww8h.jpg', uses: [{ source: 'room', from: 'Pictures for the room', href: '/designer/pictures', detail: 'not in a frame now', unused: true }] }),
  ]);
  assert.deepEqual([titleOf(book), titleOf(hung), titleOf(idle)], ['DSCF8511.JPG', 'Oakland, CA, 2026', 'wallpaper-my3oww8h.jpg']);
  assert.equal(whereOf(mergeSame([found('a', { same: 'x' }), found('b', { same: 'x', uses: [onWall] })])[0]), 'Buckskin Gulch, Gallery wall');
});

test('sizes in words, and what kind of file a name is', () => {
  assert.equal(sizeWords(512), '512 bytes');
  assert.equal(sizeWords(73_354), '73 KB');
  assert.equal(sizeWords(4_250_000), '4.3 MB');
  assert.equal(sizeWords(42_000_000), '42 MB');
  assert.equal(sizeWords(1_250_000_000), '1.3 GB');
  assert.equal(typeOf('DSCF8511.JPG'), 'image/jpeg');
  assert.equal(typeOf('a.heic'), 'image/heic');
  assert.equal(typeOf('a.jpg.backed-up'), '');
  assert.equal(typeOf('book.json'), '');
});

test('a file handed on keeps its name, and ends the way its kind of file does', () => {
  assert.equal(fileNameFor('DSCF8511.JPG', 'image/jpeg'), 'DSCF8511.JPG');
  assert.equal(fileNameFor('Canyon.heic', 'image/jpeg'), 'Canyon.jpg');
  assert.equal(fileNameFor('Canyon', 'image/png'), 'Canyon.png');
  assert.equal(fileNameFor('', 'image/jpeg'), 'photo.jpg');
  assert.equal(fileNameFor('Canyon.jpg', 'application/octet-stream'), 'Canyon.jpg');
});

// A project folder of its own, in the system's temporary folder: the real one is never touched.
async function project() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'designer-library-'));
  const put = async (file: string, data: string) => { await fs.mkdir(path.dirname(path.join(root, file)), { recursive: true }); await fs.writeFile(path.join(root, file), data); };
  await put('photobook-drafts/buckskin/book.json', JSON.stringify({
    slug: 'buckskin', title: 'Buckskin Gulch', pages: [], photos: [
      { id: 'aaaa1111', name: 'DSCF8511.JPG', width: 6240, height: 4160, original: 'aaaa1111.jpg' },
      { id: 'bbbb2222', name: '', width: 4160, height: 6240, original: 'bbbb2222.jpg' },
      { id: 'gone3333', name: 'Lost.jpg', width: 10, height: 10, original: 'gone3333.jpg' },
      { id: 'evil4444', name: 'Out.jpg', width: 10, height: 10, original: '../../secret.jpg' },
    ],
  }));
  await put('secret.jpg', 'never');
  await put('photobook-drafts/buckskin/originals/aaaa1111.jpg', 'the canyon');
  await put('photobook-drafts/buckskin/originals/aaaa1111.jpg.backed-up', '');
  await put('photobook-drafts/buckskin/originals/bbbb2222.jpg', 'a second one');
  await put('photobook-drafts/buckskin/web/aaaa1111.jpg', 'small');
  await put('photobook-drafts/Not A Book/book.json', '{}');
  await put('content/gallery-wall.json', JSON.stringify({ frames: [
    { id: 'f1', shape: '3:2', x: 0, y: 0, width: 30, mat: null, color: 'black', place: 'Oakland, CA', year: 2026,
      photo: { file: 'photo-abc.jpg', small: 'photo-abc-s.jpg', original: 'photo-abc.jpg', width: 3631, height: 2433, at: [0.5, 0.5] } },
    { id: 'f2', shape: '1:1', x: 50, y: 0, width: 30, mat: null, color: 'black' },
  ] }));
  await put('room-pictures/gallery/originals/photo-abc.jpg', 'the canyon'); // the same photo as the book's first
  await put('room-pictures/gallery/originals/photo-old.jpg', 'taken down');
  await put('room-pictures/gallery/web/photo-abc-s.jpg', 'small');
  await put('room-pictures/gallery/web/photo-abc.jpg', 'web');
  await put('room-pictures/pictures.json', JSON.stringify({
    wallpaper: { file: 'wallpaper-xyz.jpg', original: 'wallpaper-xyz.jpeg', at: [0.5, 0.5], more: [{ file: 'wallpaper-two.jpg', original: 'wallpaper-two.jpg', at: [0.5, 0.5] }] },
    gallery1: { file: 'gallery1-gone.jpg', original: 'gallery1-gone.jpg', at: [0.5, 0.5] }, // a place the room no longer has
  }));
  await put('room-pictures/originals/wallpaper-two.jpg', 'a second wallpaper');
  await put('room-pictures/originals/gallery1-gone.jpg', 'from an older room');
  await put('room-pictures/originals/wallpaper-xyz.jpeg', 'a wallpaper');
  await put('room-pictures/originals/wallpaper-xyz.jpeg.backed-up', '');
  await put('room-pictures/web/wallpaper-xyz.jpg', 'small');
  return root;
}
const everyFile = async (root: string): Promise<string[]> => (await fs.readdir(root, { recursive: true, withFileTypes: true }))
  .filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name)).sort();

test('the library finds the photos of the books, the wall and the room, and changes nothing', async () => {
  const root = await project();
  try {
    const before = await everyFile(root), list = await fs.readFile(path.join(root, 'room-pictures/pictures.json'), 'utf8');
    const { photos, places } = await findLibrary(root);
    assert.deepEqual(photos.map((p) => p.id), ['book-buckskin-aaaa1111', 'book-buckskin-bbbb2222', 'wall-photo-old.jpg', 'room-gallery1-gone.jpg', 'room-wallpaper-two.jpg', 'room-wallpaper-xyz.jpeg']);

    const [canyon, second, old, older, turn, wallpaper] = photos;
    assert.equal(older.uses[0].detail, 'not in a frame now');
    assert.equal(turn.uses[0].detail, 'Desktop background');
    assert.deepEqual([canyon.name, canyon.width, canyon.height, canyon.bytes, canyon.copies], ['DSCF8511.JPG', 6240, 4160, 10, 2]);
    assert.deepEqual(canyon.uses.map((u) => [u.from, u.detail, u.href]), [['Buckskin Gulch', undefined, '/designer/buckskin'], ['Gallery wall', 'Oakland, CA, 2026', '/designer/wall']]);
    assert.equal(canyon.full, '/api/designer-library/files/book-buckskin-aaaa1111');
    assert.equal(canyon.thumb, '/api/designer-library/files/book-buckskin-aaaa1111?size=small');
    assert.equal(second.name, 'bbbb2222.jpg');
    assert.equal(old.uses[0].detail, 'not in a frame now');
    assert.deepEqual([wallpaper.from, wallpaper.uses[0].detail], ['Pictures for the room', 'Desktop background']);

    // Each id leads to a file inside one of the three folders, and to nothing else.
    assert.equal(places.get('book-buckskin-aaaa1111')!.small, path.join(root, 'photobook-drafts/buckskin/web/aaaa1111.jpg'));
    assert.equal(places.get('book-buckskin-bbbb2222')!.small, path.join(root, 'photobook-drafts/buckskin/originals/bbbb2222.jpg')); // no small copy: the original
    assert.equal(places.get('wall-photo-abc.jpg')!.small, path.join(root, 'room-pictures/gallery/web/photo-abc-s.jpg'));
    for (const place of places.values()) for (const file of [place.small, place.original]) {
      assert.ok(['photobook-drafts', path.join('room-pictures')].some((folder) => file.startsWith(path.join(root, folder) + path.sep)), file);
    }
    assert.equal(places.has('book-buckskin-evil4444'), false);
    assert.equal(places.has('../secret.jpg'), false);

    assert.deepEqual(await everyFile(root), before);
    assert.equal(await fs.readFile(path.join(root, 'room-pictures/pictures.json'), 'utf8'), list);
  } finally { await fs.rm(root, { recursive: true }); }
});

test('a project with no photos at all has an empty library', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'designer-library-'));
  try { assert.deepEqual((await findLibrary(root)).photos, []); } finally { await fs.rm(root, { recursive: true }); }
});
