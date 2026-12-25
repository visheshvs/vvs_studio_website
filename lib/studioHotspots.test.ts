import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hotspots, noteOpensLeft, NOTE_ROOM, stops, wideView } from './studioHotspots.ts';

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

// ---- the 3D room ----

test('every section names a real stop', () => {
  const ids = stops.map((s) => s.id);
  for (const h of hotspots) assert.ok(ids.includes(h.stop), h.id + ' names ' + h.stop);
});

test('there are five stops in the agreed order', () => {
  assert.deepEqual(stops.map((s) => s.id), ['computer', 'notebook', 'shelf', 'turntable', 'projector']);
});

test('every stop has at least one section', () => {
  for (const s of stops) assert.ok(hotspots.some((h) => h.stop === s.id), s.id);
});

test('the computer serves About and Projects, and every other stop serves one section', () => {
  assert.deepEqual(hotspots.filter((h) => h.stop === 'computer').map((h) => h.id), ['about', 'projects']);
  for (const s of stops.slice(1)) assert.equal(hotspots.filter((h) => h.stop === s.id).length, 1, s.id);
});

test('every number in the wide view and the stops is finite', () => {
  const views = [wideView, wideView.portrait, ...stops, ...stops.map((s) => s.portrait)];
  for (const v of views) {
    assert.equal(v.position.length, 3);
    assert.equal(v.target.length, 3);
    for (const n of [...v.position, ...v.target, v.fov]) assert.ok(Number.isFinite(n));
    assert.ok(v.fov > 5 && v.fov < 120);
  }
  for (const s of stops) {
    assert.equal(s.anchor.length, 3, s.id);
    for (const n of s.anchor) assert.ok(Number.isFinite(n), s.id);
  }
});

test('no camera sits at the point it looks at', () => {
  const views = [wideView, wideView.portrait, ...stops, ...stops.map((s) => s.portrait)];
  for (const v of views) {
    const d = Math.hypot(v.position[0] - v.target[0], v.position[1] - v.target[1], v.position[2] - v.target[2]);
    assert.ok(d > 0.1, JSON.stringify(v.position));
  }
});

test('every stop names its object in words', () => {
  for (const s of stops) assert.match(s.object, /^the /, s.id);
});
