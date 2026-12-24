import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hotspots, noteOpensLeft, NOTE_ROOM } from './studioHotspots.ts';

test('a note opens on its usual side when there is room', () => {
  assert.equal(noteOpensLeft(true, 600, 1200), true);
  assert.equal(noteOpensLeft(false, 600, 1200), false);
});

test('a note flips when its usual side would run off the screen', () => {
  assert.equal(noteOpensLeft(true, NOTE_ROOM - 1, 1200), false);
  assert.equal(noteOpensLeft(false, 1200 - NOTE_ROOM + 1, 1200), true);
});

test('a note keeps its usual side when neither side has room', () => {
  assert.equal(noteOpensLeft(true, 150, 300), true);
  assert.equal(noteOpensLeft(false, 150, 300), false);
});

test('every hotspot says where its note opens', () => {
  for (const h of hotspots) assert.match(h.note, /^(left|right)-(up|down)$/, h.id);
});

test('the dock and the number keys follow the agreed order', () => {
  assert.deepEqual(
    hotspots.map((h) => h.label),
    ['About', 'Projects', 'Journal', 'Photobooks', 'Music', 'Moving Images'],
  );
});
