import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync } from 'node:fs';
import { closeUp, hotspots, stills, stops, wideView } from './studioHotspots.ts';

test('the dock and the number keys follow the agreed order', () => {
  assert.deepEqual(
    hotspots.map((h) => h.label),
    ['About', 'Projects', 'Journal', 'Photobooks', 'Music', 'Photo Gallery', 'Moving Images'],
  );
});

// ---- the 3D room ----

test('every section names a real stop', () => {
  const ids = stops.map((s) => s.id);
  for (const h of hotspots) assert.ok(ids.includes(h.stop), h.id + ' names ' + h.stop);
});

test('there are six stops in the agreed order', () => {
  assert.deepEqual(stops.map((s) => s.id), ['computer', 'notebook', 'shelf', 'turntable', 'gallery', 'projector']);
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

test('every still picture of the room exists, day and evening', () => {
  const files = [stills.wide, stills.tall].flatMap((s) => [s.day, s.evening]).concat(stops.flatMap((s) => [closeUp(s.id, 'day'), closeUp(s.id, 'evening')]));
  for (const file of files) assert.ok(existsSync('public' + file), file);
});
