import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { changed, coverCrop, photosForDay, photosFrom, pickForDay, placeOf, putBack, remembered, seasonOn, shotsOf, SLOTS, withShots, PAST_KEPT, type Kept, type Shot } from './roomPictures.ts';

const shot = (name: string, more: Partial<Shot> = {}): Shot => ({ file: `${name}.jpg`, original: `${name}.png`, at: [0.5, 0.5], ...more });

test('a photo fills its place, never leaves its own edges, and keeps the chosen point near the middle', () => {
  for (const { ratio } of SLOTS) for (const at of [[0, 0], [0.5, 0.5], [0.8, 0.3], [1, 1]] as [number, number][]) for (const zoom of [undefined, 1, 2.5, 4]) {
    const [x, y, w, h] = coverCrop(3000, 2000, ratio * 100, 100, at, zoom);
    assert.ok(Math.abs(w / h - ratio) < 1e-9);
    assert.ok(x >= 0 && y >= 0 && x + w <= 3000 + 1e-6 && y + h <= 2000 + 1e-6);
  }
  assert.deepEqual(coverCrop(2000, 1000, 100, 100), [500, 0, 1000, 1000]);
  assert.deepEqual(coverCrop(2000, 1000, 100, 100, [1, 0.5]), [1000, 0, 1000, 1000]);
});

test('zoom shows a part that many times smaller around the point, and no zoom is the whole fit as before', () => {
  assert.deepEqual(coverCrop(2000, 1000, 100, 100, [0.5, 0.5], 1), coverCrop(2000, 1000, 100, 100));
  assert.deepEqual(coverCrop(2000, 1000, 100, 100, [0.5, 0.5], 2), [750, 250, 500, 500]);
  assert.deepEqual(coverCrop(2000, 1000, 100, 100, [0, 0], 2), [0, 0, 500, 500]);
  // Out of range or nonsense: held between 1 and 4.
  assert.deepEqual(coverCrop(2000, 1000, 100, 100, [0.5, 0.5], 0.2), coverCrop(2000, 1000, 100, 100));
  assert.deepEqual(coverCrop(2000, 1000, 100, 100, [0.5, 0.5], 99), coverCrop(2000, 1000, 100, 100, [0.5, 0.5], 4));
  assert.deepEqual(coverCrop(2000, 1000, 100, 100, [0.5, 0.5], NaN), coverCrop(2000, 1000, 100, 100));
});

test('a photo whose place is no longer in the room is not handed to it', () => {
  const p = { file: 'a.jpg', original: 'a.png', at: [0.5, 0.5] as [number, number] };
  assert.deepEqual(photosFrom({ wallpaper: p, gallery1: p, nonsense: p }, '/x'), { wallpaper: { src: '/x/a.jpg', at: [0.5, 0.5] } });
});

test('the room is told of every photo of a place, with its zoom and season only when they were set', () => {
  const kept: Kept = { deskPhoto: { ...shot('a', { zoom: 2 }), more: [shot('b', { season: 'winter' }), shot('c')] } };
  assert.deepEqual(photosFrom(kept, '/x'), { deskPhoto: { src: '/x/a.jpg', at: [0.5, 0.5], zoom: 2, more: [{ src: '/x/b.jpg', at: [0.5, 0.5], season: 'winter' }, { src: '/x/c.jpg', at: [0.5, 0.5] }] } });
});

test('a place reads as a list and the list as a place, and one photo stays one photo as it was kept', () => {
  const one = shot('a'), kept: Kept = { shelfSmall: one, deskPhoto: { ...shot('b'), more: [shot('c')] } };
  assert.deepEqual(shotsOf(undefined), []);
  assert.deepEqual(shotsOf(one), [one]);
  assert.deepEqual(placeOf(shotsOf(one)), one);
  assert.deepEqual(placeOf(shotsOf(kept.deskPhoto)), kept.deskPhoto);
  assert.deepEqual(shotsOf(kept.deskPhoto).map((s) => s.file), ['b.jpg', 'c.jpg']);
  // Changing one place leaves the others, and their order, alone; an emptied place is off the list.
  assert.deepEqual(Object.keys(withShots(kept, 'shelfSmall', [shot('z'), shot('a')])), ['shelfSmall', 'deskPhoto']);
  assert.deepEqual(withShots(kept, 'shelfSmall', [shot('z'), shot('a')]).shelfSmall, { ...shot('z'), more: [shot('a')] });
  assert.deepEqual(withShots(kept, 'deskPhoto', []), { shelfSmall: one });
});

test('the lists as they are today load unchanged: one photo for each place, none with a zoom', async () => {
  const kept: Kept = JSON.parse(await fs.readFile(path.join(process.cwd(), 'content', 'room-pictures.json'), 'utf8'));
  for (const [id, place] of Object.entries(kept)) {
    assert.deepEqual(placeOf(shotsOf(place)), place);
    assert.deepEqual(withShots(kept, id, shotsOf(place)), kept);
    assert.deepEqual(changed(place, {}), place);
  }
  const told = photosFrom(kept, '/x');
  assert.equal(photosForDay(told, new Date(2027, 0, 1)), told);
  for (const photo of Object.values(told)) assert.deepEqual(Object.keys(photo), ['src', 'at']);
});

test('a change to a photo is made safe, and a zoom of 1 or no season is not written down', () => {
  const a = shot('a', { zoom: 2, season: 'summer' });
  assert.deepEqual(changed(a, { at: [2, -1] }), { ...a, at: [1, 0] });
  assert.deepEqual(changed(a, { zoom: 9 }).zoom, 4);
  assert.deepEqual(changed(a, { zoom: 1.234 }).zoom, 1.23);
  assert.deepEqual(changed(a, { zoom: 1 }), shot('a', { season: 'summer' }));
  assert.deepEqual(changed(a, { zoom: 'x' }), shot('a', { season: 'summer' }));
  assert.deepEqual(changed(a, { season: 'monsoon' }), shot('a', { zoom: 2 }));
  assert.deepEqual(changed(a, { season: 'winter' }).season, 'winter');
});

test('the seasons are the northern ones', () => {
  const months = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'];
  months.forEach((season, month) => assert.equal(seasonOn(new Date(2027, month, 15)), season));
});

test('a place with several photos shows the same one all day and the next one the day after', () => {
  const list = [shot('a'), shot('b'), shot('c')];
  const morning = pickForDay(list, new Date(2027, 0, 1, 0, 5)), night = pickForDay(list, new Date(2027, 0, 1, 23, 55));
  assert.equal(morning, night);
  const days = [1, 2, 3, 4].map((d) => list.indexOf(pickForDay(list, new Date(2027, 0, d, 12))!));
  assert.deepEqual(days.map((i) => (i - days[0] + 3) % 3), [0, 1, 2, 0]);
  // Across a change of the clocks and a new year, still one step a day.
  for (const start of [new Date(2027, 2, 13), new Date(2027, 10, 6), new Date(2026, 11, 31)]) {
    const a = list.indexOf(pickForDay(list, start)!), b = list.indexOf(pickForDay(list, new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1))!);
    assert.equal((a + 1) % 3, b);
  }
  assert.equal(pickForDay([], new Date()), undefined);
  assert.equal(pickForDay([list[0]], new Date()), list[0]);
});

test('photos for the season it is take turns alone; without any, the ones for any time of year do, or else all', () => {
  const list = [shot('any'), shot('w1', { season: 'winter' }), shot('s', { season: 'summer' }), shot('w2', { season: 'winter' })];
  const seen = (month: number) => new Set([1, 2, 3, 4, 5, 6, 7, 8].map((d) => pickForDay(list, new Date(2027, month, d))!.file));
  assert.deepEqual([...seen(0)].sort(), ['w1.jpg', 'w2.jpg']);
  assert.deepEqual([...seen(6)], ['s.jpg']);
  assert.deepEqual([...seen(3)], ['any.jpg']);
  const others = list.slice(1), spring = new Set([1, 2, 3, 4, 5, 6].map((d) => pickForDay(others, new Date(2027, 3, d))!.file));
  assert.deepEqual([...spring].sort(), ['s.jpg', 'w1.jpg', 'w2.jpg']);
});

test('the room is given one photo for each place, and a room without several is handed back as it came', () => {
  const single = photosFrom({ wallpaper: shot('a', { zoom: 2 }) }, '/x');
  assert.equal(photosForDay(single, new Date(2027, 0, 1)), single);
  const several = photosFrom({ wallpaper: shot('a'), deskPhoto: { ...shot('b'), more: [shot('c', { zoom: 3 })] } }, '/x');
  const one = photosForDay(several, new Date(2027, 0, 1)), next = photosForDay(several, new Date(2027, 0, 2));
  assert.deepEqual(one.wallpaper, several.wallpaper);
  assert.deepEqual(new Set([one.deskPhoto.src, next.deskPhoto.src]), new Set(['/x/b.jpg', '/x/c.jpg']));
  for (const day of [one, next]) assert.equal('more' in day.deskPhoto, false);
  assert.equal((one.deskPhoto.src === '/x/c.jpg' ? one : next).deskPhoto.zoom, 3);
});

test('the history keeps the last few photos of each place, newest first, each once', () => {
  let past = {};
  for (const name of ['a', 'b', 'c', 'd', 'e', 'f', 'g']) past = remembered(past, 'deskPhoto', [shot(name)]);
  past = remembered(past, 'deskPhoto', [shot('e')]);
  assert.deepEqual((past as Record<string, Shot[]>).deskPhoto.map((s) => s.file), ['e.jpg', 'g.jpg', 'f.jpg', 'd.jpg', 'c.jpg']);
  assert.equal((past as Record<string, Shot[]>).deskPhoto.length, PAST_KEPT);
  assert.equal(remembered(past, 'wallpaper', []), past);
});

test('putting the previous photo back: a replaced one swaps with its replacement, one taken out joins the end', () => {
  assert.equal(putBack({}, {}, 'deskPhoto'), null);
  // Replaced: b took the place of a, in the middle of three.
  const kept: Kept = { deskPhoto: { ...shot('x'), more: [shot('b'), shot('y')] }, shelfSmall: shot('s') };
  const swapped = putBack(kept, { deskPhoto: [{ ...shot('a', { zoom: 2 }), instead: 'b.jpg' }] }, 'deskPhoto')!;
  assert.deepEqual(shotsOf(swapped.kept.deskPhoto), [shot('x'), shot('a', { zoom: 2 }), shot('y')]);
  assert.deepEqual(swapped.kept.shelfSmall, kept.shelfSmall);
  assert.deepEqual(swapped.past.deskPhoto, [{ ...shot('b'), instead: 'a.jpg' }]);
  // And again: back to where it started.
  assert.deepEqual(putBack(swapped.kept, swapped.past, 'deskPhoto')!.kept, kept);
  // Taken out of a place that is now empty, or whose replacement has gone too.
  assert.deepEqual(putBack({}, { deskPhoto: [shot('a'), shot('older')] }, 'deskPhoto'), { kept: { deskPhoto: shot('a') }, past: { deskPhoto: [shot('older')] } });
  assert.deepEqual(shotsOf(putBack(kept, { deskPhoto: [{ ...shot('a'), instead: 'gone.jpg' }] }, 'deskPhoto')!.kept.deskPhoto).map((s) => s.file), ['x.jpg', 'b.jpg', 'y.jpg', 'a.jpg']);
});
