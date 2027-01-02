import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { drew, stillShots } from './roomStillShots.ts';
import { closeUp, stills, stops } from './studioHotspots.ts';

test('every still picture the site uses is one that is retaken, and is in the folder', () => {
  const files = stillShots.map((s) => '/images/room/' + s.file);
  const used = [stills.wide, stills.tall].flatMap((s) => [s.day, s.evening]).concat(stops.flatMap((s) => [closeUp(s.id, 'day'), closeUp(s.id, 'evening')]));
  assert.deepEqual([...files].sort(), [...used].sort());
  assert.equal(new Set(files).size, files.length);
  for (const file of files) assert.ok(fs.existsSync('public' + file), file);
});

test('the stops are asked for by their number in the room', () => {
  const shelf = stillShots.find((s) => s.file === 'stop-shelf-evening.jpg')!;
  assert.equal(shelf.address, `/room?still=1&stop=${stops.findIndex((s) => s.id === 'shelf') + 1}&light=evening`);
  assert.deepEqual([shelf.width, shelf.height], [1600, 1000]);
});

test('a flat picture did not draw', () => {
  assert.equal(drew([0, 0, 0]), false);
  assert.equal(drew([0.5, 1, 2]), false);
  assert.equal(drew([30, 28, 25]), true);
});
