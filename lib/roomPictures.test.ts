import assert from 'node:assert/strict';
import { test } from 'node:test';
import { coverCrop, photosFrom, SLOTS } from './roomPictures.ts';

test('a photo fills its place, never leaves its own edges, and keeps the chosen point near the middle', () => {
  for (const { ratio } of SLOTS) for (const at of [[0, 0], [0.5, 0.5], [0.8, 0.3], [1, 1]] as [number, number][]) {
    const [x, y, w, h] = coverCrop(3000, 2000, ratio * 100, 100, at);
    assert.ok(Math.abs(w / h - ratio) < 1e-9);
    assert.ok(x >= 0 && y >= 0 && x + w <= 3000 + 1e-6 && y + h <= 2000 + 1e-6);
  }
  assert.deepEqual(coverCrop(2000, 1000, 100, 100), [500, 0, 1000, 1000]);
  assert.deepEqual(coverCrop(2000, 1000, 100, 100, [1, 0.5]), [1000, 0, 1000, 1000]);
});

test('a photo whose place is no longer in the room is not handed to it', () => {
  const p = { file: 'a.jpg', original: 'a.png', at: [0.5, 0.5] as [number, number] };
  assert.deepEqual(photosFrom({ wallpaper: p, gallery1: p, nonsense: p }, '/x'), { wallpaper: { src: '/x/a.jpg', at: [0.5, 0.5] } });
});
