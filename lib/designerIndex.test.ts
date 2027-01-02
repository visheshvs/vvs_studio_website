import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildIndex, fold, PAGES, prepare, search, type Entry } from './designerIndex.ts';
import type { Frame } from './galleryWall.ts';

const e = (title: string, more: Partial<Entry> = {}): Entry => ({ kind: 'Heard', title, href: `/x/${title}`, ...more });
const titles = (list: Entry[]) => list.map((x) => x.title);

test('capitals and accents do not matter', () => {
  assert.equal(fold('Björk SÓLEY'), 'bjork soley');
  const list = prepare([e('Vespertine', { sub: 'Björk · Album · 2001' }), e('Homogenic', { sub: 'Björk' }), e('Blue', { sub: 'Joni Mitchell' })]);
  assert.deepEqual(titles(search(list, 'BJORK')), ['Vespertine', 'Homogenic']);
  assert.deepEqual(titles(search(list, 'björk 2001')), ['Vespertine']);
});

test('every typed word must be found, in any order, in any part of the line', () => {
  const list = prepare([e('Kind of Blue', { sub: 'Miles Davis' }), e('Blue Train', { sub: 'John Coltrane' }), e('Hidden', { words: 'blue davis' })]);
  assert.deepEqual(titles(search(list, 'davis blue')), ['Kind of Blue', 'Hidden']);
  assert.deepEqual(search(list, 'blue zebra'), []);
});

test('a title that starts with what was typed comes first, then titles that hold it', () => {
  const list = prepare([e('A', { sub: 'wall' }), e('The Wall'), e('Wall frame 3')]);
  assert.deepEqual(titles(search(list, 'wall')), ['Wall frame 3', 'A', 'The Wall']);
});

test('the empty box shows the start of the list, and never more than asked for', () => {
  const list = prepare(Array.from({ length: 500 }, (_, n) => e(`Release ${n}`)));
  assert.equal(search(list, '  ').length, 50);
  assert.equal(search(list, 'release').length, 50);
  assert.equal(search(list, 'release', 7).length, 7);
  assert.deepEqual(titles(search(list, 'release 499')), ['Release 499']);
});

const frame = (id: string, x: number, more: Partial<Frame> = {}): Frame => ({ id, shape: '1:1', x, y: 0, width: 20, mat: null, color: 'black', ...more });

test('the list holds the pages first, then everything by its own address', () => {
  const list = buildIndex({
    books: [{ slug: 'buckskin', title: 'Buckskin Gulch', hasDraft: true, live: true }, { slug: 'old', title: 'Old', hasDraft: false, live: true }],
    wall: { frames: [frame('b', 50, { place: 'Utah', year: 2024 }), frame('a', 10, { title: 'Dunes' })] },
    slots: [{ id: 'wallpaper', name: 'Desktop background', where: 'The computer' }],
    tracks: [{ file: 'a-set.mp3', title: 'Sunday set', set: true }],
    releases: [{ id: 'bjork-vespertine', artist: 'Björk', title: 'Vespertine', kind: 'album', year: 2001, rating: null }],
  });
  assert.deepEqual(list.slice(0, PAGES.length), PAGES);
  const ready = prepare(list), first = (typed: string) => search(ready, typed)[0];
  assert.equal(first('buckskin').href, '/designer/buckskin');
  assert.equal(first('old').href, '/designer#photobooks');
  assert.equal(first('dunes').href, '/designer/wall?frame=a');
  assert.equal(first('frame 2').href, '/designer/wall?frame=b'); // frames are numbered left to right
  assert.equal(first('utah').title, 'Photo from Utah');
  assert.equal(first('desktop').href, '/designer/pictures#wallpaper');
  assert.equal(first('sunday').href, '/designer/music#a-set.mp3');
  assert.equal(first('bjork').href, '/designer/log?change=bjork-vespertine');
  assert.equal(first('rate the').href, '/designer/log/rate');
  assert.equal(first('photo library').href, '/designer/photos');
});

test('it stays fast with a few thousand lines', () => {
  const ready = prepare(Array.from({ length: 5000 }, (_, n) => e(`Release number ${n}`, { sub: `Artist ${n % 300}` })));
  const start = performance.now();
  for (const typed of ['r', 're', 'rel', 'artist 12', 'number 4999']) search(ready, typed);
  assert.ok(performance.now() - start < 200);
});

test('a frame is found by its number before a year that happens to hold it', () => {
  const list = prepare([
    { kind: 'Wall frame', title: 'Photo from Oakland', sub: 'Frame 1 · Oakland, 2026', href: '/a' },
    { kind: 'Wall frame', title: 'Photo from Chicago', sub: 'Frame 2 · Chicago', href: '/b' },
  ]);
  assert.deepEqual(search(list, 'frame 2').map((e) => e.href), ['/b', '/a']);
});
