import assert from 'node:assert/strict';
import { test } from 'node:test';
import { imageKind, readTags } from './id3.ts';

const bytes = (...parts: (string | number[])[]) => parts.flatMap((p) => (typeof p === 'string' ? [...Buffer.from(p, 'latin1')] : p));
const seven = (n: number) => [(n >> 21) & 127, (n >> 14) & 127, (n >> 7) & 127, n & 127];
const eight = (n: number) => [(n >>> 24) & 255, (n >> 16) & 255, (n >> 8) & 255, n & 255];
const jpg = [0xff, 0xd8, 0xff, 0xe0, 1, 2, 0, 3];
const tagged = (version: 3 | 4, frames: [string, number[]][]) => {
  const body = frames.flatMap(([id, data]) => bytes(id, version === 4 ? seven(data.length) : eight(data.length), [0, 0], data));
  return new Uint8Array(bytes('ID3', [version, 0, 0], seven(body.length + 20), body, Array(20).fill(0), [0xff, 0xfb]));
};

test('an MP3 says what it is, and brings its artwork', () => {
  for (const version of [3, 4] as const) {
    const tags = readTags(tagged(version, [
      ['TIT2', bytes([0], 'Chaos')], ['TPE1', [1, 0xff, 0xfe, ...Buffer.from('Jing Ru', 'utf16le')]], ['TALB', [3, ...Buffer.from('Übung', 'utf8')]],
      ['TRCK', bytes([0], '3/5')], ['APIC', bytes([0], 'image/jpeg', [0, 3], 'cover', [0], jpg)],
    ]));
    assert.deepEqual({ ...tags, art: undefined }, { title: 'Chaos', artist: 'Jing Ru', album: 'Übung', number: 3, art: undefined });
    assert.deepEqual([...tags.art!.data], jpg);
    assert.equal(tags.art!.extension, 'jpg');
  }
});

test('artwork whose description is in wide letters', () => {
  assert.deepEqual([...readTags(tagged(3, [['APIC', bytes([1], 'image/jpeg', [0, 3, 0xff, 0xfe, 0x41, 0, 0, 0], jpg)]])).art!.data], jpg);
});

test('a file without a tag, a broken one, or artwork that is no picture says nothing', () => {
  assert.deepEqual(readTags(new Uint8Array([0xff, 0xfb, 1, 2])), {});
  assert.deepEqual(readTags(new Uint8Array()), {});
  assert.equal(readTags(tagged(3, [['APIC', bytes([0], 'image/svg', [0, 3, 0], '<svg>')]])).art, undefined);
  assert.equal(imageKind(new Uint8Array([1, 2, 3])), null);
});
