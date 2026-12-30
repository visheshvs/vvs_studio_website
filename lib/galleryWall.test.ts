import assert from 'node:assert/strict';
import { test } from 'node:test';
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
