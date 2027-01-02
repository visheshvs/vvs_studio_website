import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { around, arrange, backTo, cleanArrangements, isOnWall, lineUp, missing, placesOf, READY, shift, swapPhotos, type Ready } from './galleryWall.ts';
import { boxOf, cleanWall, cornersOf, fits, freePlace, hungFrom, inOrder, MOST, nearestShape, nextId, onWall, overlap, ratioOf, SHAPES, sizeOf, snap, WALL, WALL_H, WALL_W, whyNot, widthFor, type Frame, type WallPhoto } from './galleryWall.ts';

const frame = (id: string, x: number, y: number, more: Partial<Frame> = {}): Frame => ({ id, shape: '1:1', x, y, width: 20, mat: null, color: 'black', ...more });
const photo = (name: string, up = false): WallPhoto => ({ file: `${name}.jpg`, small: `${name}-s.jpg`, original: `${name}.heic`, width: 4000, height: 3000, at: [0.5, 0.5], ...(up ? { up } : {}) });

test('a frame keeps its shape at every size, with or without a mat', () => {
  for (const shape of SHAPES) for (const mat of [null, 'offwhite']) for (const width of [20, 35, 80]) {
    const f = { shape, mat, width }, { w, h } = sizeOf(f), round = w - width;
    assert.ok(Math.abs((w - round) / (h - round) - ratioOf(shape)) < 1e-9, shape);
    assert.ok(Math.abs(widthFor(f, w) - width) < 1e-9 && Math.abs(widthFor(f, h, 'h') - width) < 1e-9, shape);
    assert.equal(nearestShape(1000 * ratioOf(shape), 1000), shape);
  }
});

test('frames may touch, but not overlap or leave the wall', () => {
  const { w } = sizeOf(frame('a', 0, 0));
  assert.ok(!overlap(boxOf(frame('a', 0, 0)), boxOf(frame('b', w, 0))));
  assert.ok(overlap(boxOf(frame('a', 0, 0)), boxOf(frame('b', w - 1, 0))));
  assert.ok(!onWall(boxOf(frame('a', -1, 0))) && !onWall(boxOf(frame('a', WALL_W - w + 1, 0))) && onWall(boxOf(frame('a', WALL_W - w, WALL_H - w))));
  assert.equal(whyNot([frame('a', 0, 0), frame('b', 30, 0)]), null);
  assert.match(whyNot([frame('a', 0, 0), frame('b', 10, 0)])!, /overlap/);
  assert.match(whyNot([frame('a', -5, 0)])!, /edge/);
  assert.match(whyNot([frame('a', 0, 0, { width: 4 })])!, /small/);
  assert.match(whyNot([frame('a', 0, 0), frame('a', 50, 0)])!, /same name/);
});

test('the wall takes sixteen frames and no more', () => {
  const many = Array.from({ length: MOST + 1 }, (_, i) => frame('f' + i, (i % 9) * 25, Math.floor(i / 9) * 25));
  assert.equal(whyNot(many.slice(0, MOST)), null);
  assert.match(whyNot(many)!, /16/);
});

test('a new frame finds a free place, until there is none', () => {
  const frames: Frame[] = [];
  for (let i = 0; i < 6; i++) {
    const f = { id: 'f' + i, shape: '4:5' as const, width: 24, mat: 'offwhite', color: 'black' }, place = freePlace(f, frames);
    assert.ok(place, 'frame ' + i);
    frames.push({ ...f, ...place });
    assert.ok(fits(frames[i], frames));
  }
  assert.equal(freePlace({ id: 'big', shape: '16:9', width: 200, mat: null, color: 'black' }, frames), null);
});

test('a dragged frame catches on edges, middles and an even gap, and only when near', () => {
  const other = { x: 40, y: 30, w: 30, h: 30 };
  assert.deepEqual(snap({ x: 40.8, y: 80, w: 20, h: 20 }, [other]).x, 40);
  assert.equal(snap({ x: 74.2, y: 30.6, w: 20, h: 20 }, [other]).x, 75);
  assert.equal(snap({ x: 74.2, y: 30.6, w: 20, h: 20 }, [other]).y, 30);
  assert.equal(snap({ x: 46, y: 80, w: 17, h: 20 }, [other]).x, 46.5);
  const far = snap({ x: 150, y: 90, w: 13, h: 13 }, [other]);
  assert.deepEqual(far, { x: 150, y: 90, guides: [] });
});

test('the walk goes left to right until it is arranged, and round and round', () => {
  const frames = [frame('c', 100, 0), frame('a', 0, 0), frame('b', 50, 60)];
  assert.deepEqual(inOrder({ frames }).map((f) => f.id), ['a', 'b', 'c']);
  assert.deepEqual(inOrder({ frames, order: ['c', 'gone', 'a'] }).map((f) => f.id), ['c', 'a', 'b']);
  assert.equal(nextId(['a', 'b', 'c'], 'c', 1), 'a');
  assert.equal(nextId(['a', 'b', 'c'], 'a', -1), 'c');
});

test('visitors see only the frames whose photo is on the media site', () => {
  const wall = { frames: [frame('a', 0, 0), frame('b', 50, 0, { photo: photo('b') }), frame('c', 100, 0, { photo: photo('c', true) })] };
  assert.deepEqual(hungFrom(wall, '/x').map((f) => f.id), ['c']);
  assert.deepEqual(hungFrom(wall, '/x', true).map((f) => f.id), ['b', 'c']);
  assert.equal(hungFrom(wall, '/x')[0].photo.small, '/x/c-s.jpg');
  assert.ok(!JSON.stringify(hungFrom(wall, '/x')).includes('heic'));
});

test('a wall is checked before it is kept', () => {
  assert.throws(() => cleanWall({}), /arrive/);
  assert.throws(() => cleanWall({ frames: [{ id: 'a', shape: '9:1' }] }), /shape/);
  assert.throws(() => cleanWall({ frames: [frame('a', 0, 0), frame('b', 5, 5)] }), /overlap/);
  const kept = cleanWall({ frames: [frame('a', 0, 0, { mat: 'pink', color: 'javascript', title: '  Dawn ', year: 20, photo: { ...photo('a'), file: '../a.jpg' } })], order: ['a', 'a', 'z'] });
  assert.deepEqual(kept, { frames: [{ id: 'a', shape: '1:1', x: 0, y: 0, width: 20, mat: 'offwhite', color: 'black', title: 'Dawn' }], order: ['a'] });
});

test('only the file says which photos are uploaded, and what is taken down is remembered', () => {
  const before = { frames: [frame('a', 0, 0, { photo: photo('a', true) })] };
  assert.equal(cleanWall({ frames: [frame('b', 0, 0, { photo: photo('b', true) })] }, before).frames[0].photo!.up, undefined);
  const gone = cleanWall({ frames: [frame('a', 0, 0)] }, before);
  assert.deepEqual(gone.remove, ['a.jpg', 'a-s.jpg']);
  const back = cleanWall({ frames: [frame('a', 0, 0, { photo: photo('a') })] }, gone); // put back with Undo
  assert.equal(back.frames[0].photo!.up, true);
  assert.equal(back.remove, undefined);
});

test('a frame has its place in the room', () => {
  const [tl, , br] = cornersOf(frame('a', 0, 0));
  assert.deepEqual(tl, [WALL.x, WALL.y1, WALL.z0]);
  assert.ok(br[1] < tl[1] && br[2] > tl[2]);
});

// ---- several frames, arrangements, labels ----

// A full wall of mixed shapes, hung loosely: what the ready-made arrangements must cope with.
const SIXTEEN: Frame[] = Array.from({ length: MOST }, (_, i) => frame('f' + i, 4 + (i % 6) * 41, 4 + Math.floor(i / 6) * 45, { shape: SHAPES[i % SHAPES.length], width: 22, mat: i % 2 ? 'offwhite' : null, color: i % 3 ? 'oak' : 'black', photo: photo('p' + i), title: 'Title ' + i }));
const same = (a: Frame, b: Frame) => { const { x: _x, y: _y, width: _w, ...one } = a, { x: _x2, y: _y2, width: _w2, ...other } = b; assert.deepEqual(one, other); };

test('several frames move together, and line up as in the photobook Designer', () => {
  assert.equal(whyNot(SIXTEEN), null);
  const frames = [frame('a', 10, 10), frame('b', 60, 30, { width: 30 }), frame('c', 150, 50), frame('d', 200, 100)];
  const moved = shift(frames, ['a', 'b'], 5, -3);
  assert.deepEqual(moved.map((f) => [f.x, f.y]), [[15, 7], [65, 27], [150, 50], [200, 100]]);
  assert.deepEqual(around(frames.slice(0, 2)), { x: 10, y: 10, w: 50 + sizeOf(frames[1]).w, h: 20 + sizeOf(frames[1]).h });
  const ids = ['a', 'b', 'c'];
  assert.deepEqual(lineUp(frames, ids, 'top').map((f) => f.y), [10, 10, 10, 100]);
  assert.deepEqual(lineUp(frames, ids, 'left').map((f) => f.x), [10, 10, 10, 200]);
  const bottom = lineUp(frames, ids, 'bottom');
  assert.ok(bottom.slice(0, 3).every((f) => Math.abs(f.y + sizeOf(f).h - (50 + sizeOf(frames[2]).h)) < 0.01));
  const across = lineUp(frames, ids, 'across').slice(0, 3).map(boxOf);
  assert.ok(Math.abs((across[1].x - across[0].x - across[0].w) - (across[2].x - across[1].x - across[1].w)) < 0.02);
  assert.equal(across[0].x, 10);
  // One frame alone lines up with the wall, and the others are left alone.
  const alone = lineUp(frames, ['d'], 'centre');
  assert.ok(Math.abs(boxOf(alone[3]).x + boxOf(alone[3]).w / 2 - WALL_W / 2) < 0.01);
  assert.deepEqual(alone.slice(0, 3), frames.slice(0, 3));
  // Lining up can put frames on top of each other: the answer says so through whyNot.
  assert.match(whyNot(lineUp([frame('a', 0, 0), frame('b', 60, 10)], ['a', 'b'], 'left'))!, /overlap/);
});

test('two frames change photos and labels, and keep everything else', () => {
  const frames = [frame('a', 0, 0, { photo: photo('a'), title: 'Dawn', year: 2020, color: 'oak' }), frame('b', 50, 0, { shape: '3:2', width: 30, photo: photo('b'), place: 'Oakland', camera: 'X-T4' }), frame('c', 120, 0)];
  const [a, b, c] = swapPhotos(frames, 'a', 'b');
  assert.deepEqual(a, { id: 'a', shape: '1:1', x: 0, y: 0, width: 20, mat: null, color: 'oak', photo: photo('b'), place: 'Oakland', camera: 'X-T4' });
  assert.deepEqual(b, { id: 'b', shape: '3:2', x: 50, y: 0, width: 30, mat: null, color: 'black', photo: photo('a'), title: 'Dawn', year: 2020 });
  assert.equal(c, frames[2]);
  assert.deepEqual(swapPhotos(swapPhotos(frames, 'a', 'b'), 'b', 'a'), frames);
  assert.equal(swapPhotos(frames, 'a', 'gone'), frames);
  // With an empty frame, the photo simply moves over.
  const [, , filled] = swapPhotos(frames, 'a', 'c');
  assert.equal(filled.title, 'Dawn');
  assert.equal(swapPhotos(frames, 'a', 'c')[0].photo, undefined);
});

test('a label takes from the photo only what is not typed yet', () => {
  const facts = { taken: '2026-03-14', year: 2026, camera: 'FUJIFILM X-T4' };
  assert.deepEqual(missing({}, facts), { year: 2026, camera: 'FUJIFILM X-T4' });
  assert.deepEqual(missing({ year: 2019 }, facts), { camera: 'FUJIFILM X-T4' });
  assert.deepEqual(missing({ year: 2019, camera: 'Leica' }, facts), {});
  assert.deepEqual(missing({}, {}), {});
});

test('the ready-made arrangements hang every frame on the wall, apart, and change only place and size', () => {
  for (const how of Object.keys(READY) as Ready[]) for (const frames of [SIXTEEN, SIXTEEN.slice(0, 7), SIXTEEN.slice(0, 1)]) {
    const laid = arrange({ frames }, how);
    if (how === 'row' && frames.length === MOST) { assert.equal(laid, null, 'sixteen do not fit in one row'); continue; }
    assert.ok(laid, `${how} ${frames.length}`);
    assert.equal(whyNot(laid), null);
    assert.deepEqual(laid.map((f) => f.id), frames.map((f) => f.id));
    laid.forEach((f, i) => same(f, frames[i]));
    // In the middle of the wall.
    const box = around(laid);
    assert.ok(Math.abs(box.x + box.w / 2 - WALL_W / 2) < 1.5 && Math.abs(box.y + box.h / 2 - WALL_H / 2) < 1.5, `${how} ${frames.length} is in the middle`);
  }
  assert.equal(arrange({ frames: [] }, 'grid'), null);
  // A row is one line at one height, in the order of the walk.
  const line = arrange({ frames: SIXTEEN.slice(0, 7), order: ['f6', 'f0'] }, 'row')!;
  assert.ok(line.every((f) => Math.abs(sizeOf(f).h - sizeOf(line[0]).h) < 0.1 && Math.abs(f.y - line[0].y) < 0.1));
  assert.ok(line[6].x < line[0].x && line[0].x < line[1].x);
  // A grid's frames sit in equal squares.
  const squares = arrange({ frames: SIXTEEN.slice(0, 6) }, 'grid')!.map(boxOf);
  assert.equal(new Set(squares.map((b) => Math.floor((b.y + b.h / 2) / 10))).size, 2);
});

test('a saved arrangement brings back places and sizes, and never takes a frame down', () => {
  const frames = [frame('a', 0, 0, { photo: photo('a') }), frame('b', 50, 0), frame('c', 100, 0)];
  const saved = placesOf(frames);
  assert.ok(isOnWall(frames, saved));
  const laid = arrange({ frames }, 'salon')!;
  assert.ok(!isOnWall(laid, saved));
  assert.deepEqual(backTo(laid, saved), frames);
  // A frame hung since then stays, moved aside where its place is taken; one taken down since then is not missed.
  const newer = [...laid.slice(1), frame('new', 1, 1, { photo: photo('n') })];
  const back = backTo(newer, saved)!;
  assert.deepEqual(back.map((f) => f.id), ['b', 'c', 'new']);
  assert.deepEqual(back.slice(0, 2), frames.slice(1));
  assert.equal(whyNot(back), null);
  assert.deepEqual(back[2].photo, photo('n'));
  assert.ok(!isOnWall(back, saved));
  // A frame whose shape was changed since may no longer fit: then nothing is moved.
  assert.equal(backTo([frame('a', 0, 100, { shape: '16:9' }), frames[1]], [{ id: 'a', x: 0, y: 0, width: 200 }, saved[1]]), null);
});

test('saved arrangements are checked before they are kept', () => {
  assert.throws(() => cleanArrangements({}), /arrive/);
  assert.throws(() => cleanArrangements([{ id: 'a', name: '  ', places: [] }]), /name/);
  assert.throws(() => cleanArrangements([{ id: '../a', name: 'x', places: [] }]), /whole/);
  assert.throws(() => cleanArrangements([{ id: 'a', name: 'x', places: [] }, { id: 'a', name: 'y', places: [] }]), /same/);
  assert.throws(() => cleanArrangements(Array.from({ length: 31 }, (_, i) => ({ id: 'a' + i, name: 'x', places: [] }))), /30/);
  assert.deepEqual(cleanArrangements([{ id: 'a1', name: ' Winter ', extra: 1, places: [{ id: 'f1', x: '3.456', y: 2, width: 20, photo: 'x' }, { id: '../x', x: 0, y: 0, width: 5 }, { id: 'f2', x: 0, y: 0, width: 0 }] }]), [{ id: 'a1', name: 'Winter', places: [{ id: 'f1', x: 3.46, y: 2, width: 20 }] }]);
});

test('a frame may say its camera, and the wall Vishesh has hung is kept exactly as it is', () => {
  const kept = cleanWall({ frames: [frame('a', 0, 0, { camera: '  FUJIFILM X-T4 ' })] });
  assert.equal(kept.frames[0].camera, 'FUJIFILM X-T4');
  let real;
  try { real = JSON.parse(readFileSync(new URL('../content/gallery-wall.json', import.meta.url), 'utf8')); } catch { return; } // only read, never written
  assert.deepEqual(cleanWall(real, real), real);
});

test('no saved arrangement counts as on an empty wall', () => {
  assert.equal(isOnWall([], [{ id: 'f1', x: 0, y: 0, width: 20 }]), false);
});
