import assert from 'node:assert/strict';
import { test } from 'node:test';
import { factsOf } from './galleryWallFacts.ts';

// A photo file's notes, made by hand: a first list with the camera and pointers to two more lists, one
// with the day and one with a place on the map.
function notes(small: boolean, { make = 'FUJIFILM', model = 'X-T4', taken = '2026:03:14 07:31:05' } = {}): Uint8Array {
  const bytes = new Uint8Array(400), view = new DataView(bytes.buffer), T = 12; // T: where the notes begin
  bytes.set([0xff, 0xd8, 0xff, 0xe1, 0, 0, 0x45, 0x78, 0x69, 0x66, 0, 0]);
  bytes.set(small ? [0x49, 0x49] : [0x4d, 0x4d], T);
  view.setUint16(T + 2, 42, small); view.setUint32(T + 4, 8, small);
  const text = (at: number, words: string) => { for (let i = 0; i < words.length; i++) bytes[T + at + i] = words.charCodeAt(i); };
  const entry = (at: number, tag: number, kind: number, long: number, value: number) => { view.setUint16(T + at, tag, small); view.setUint16(T + at + 2, kind, small); view.setUint32(T + at + 4, long, small); view.setUint32(T + at + 8, value, small); };
  view.setUint16(T + 8, 4, small);
  entry(10, 0x010f, 2, make.length + 1, make ? 100 : 0); text(100, make);
  entry(22, 0x0110, 2, model.length + 1, model ? 140 : 0); text(140, model);
  entry(34, 0x8769, 4, 1, 200);
  entry(46, 0x8825, 4, 1, 260); // the place on the map
  view.setUint16(T + 200, 1, small);
  entry(202, 0x9003, 2, 20, 220); text(220, taken);
  view.setUint16(T + 260, 1, small);
  entry(262, 0x0002, 2, 12, 300); text(300, 'SECRETPLACE');
  return bytes;
}

test('a photo says when it was taken and with what, in either byte order', () => {
  for (const small of [true, false]) assert.deepEqual(factsOf(notes(small)), { taken: '2026-03-14', year: 2026, camera: 'FUJIFILM X-T4' });
  assert.equal(factsOf(notes(true, { make: 'Canon', model: 'Canon EOS R5' })).camera, 'Canon EOS R5');
});

test('where a photo was taken is never read', () => {
  const facts = factsOf(notes(true));
  assert.deepEqual(Object.keys(facts).sort(), ['camera', 'taken', 'year']);
  assert.ok(!JSON.stringify(facts).includes('SECRET'));
});

test('a file without notes, or with broken ones, says nothing', () => {
  assert.deepEqual(factsOf(new Uint8Array(0)), {});
  assert.deepEqual(factsOf(new Uint8Array(5000).fill(7)), {});
  assert.deepEqual(factsOf(notes(true).slice(0, 40)), {});
  assert.deepEqual(factsOf(notes(true, { taken: '0000:00:00 00:00:00', make: '', model: '' })), {});
});

test('a film scan names the scanner, which is not offered as the camera', () => {
  assert.deepEqual(factsOf(notes(true, { make: 'NORITSU KOKI', model: 'EZ Controller', taken: '' })), {});
  assert.deepEqual(factsOf(notes(true, { make: 'FUJI PHOTO FILM CO., LTD.', model: 'SP-3000' })), { taken: '2026-03-14', year: 2026 });
});
