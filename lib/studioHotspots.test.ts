import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync } from 'node:fs';
import { closeUp, closeUpFocus, hotspots, inPicture, placeInStill, stills, stops, wideView, inStill } from './studioHotspots.ts';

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

// ---- the 2D room ----

test('the point a camera looks at is in the middle of its picture', () => {
  for (const s of stops) for (const n of inPicture(s, 1.6, s.target)) assert.ok(Math.abs(n - 50) < 1e-9, s.id);
});

test('a lens shift draws the horizon higher', () => {
  const view = { position: [0, 1, 9] as [number, number, number], target: [0, 1, 0] as [number, number, number], fov: 60, shift: 0.08 };
  assert.ok(Math.abs(inPicture(view, 0.5, view.target)[1] - 42) < 1e-9);
});

test('every section has its object inside the wide picture', () => {
  for (const h of hotspots) {
    const { x, y, w, h: tall } = placeInStill(h, stills.wide);
    assert.ok(x > 0 && y > 0 && w > 0 && tall > 0 && x + w < 100 && y + tall < 100, h.id);
  }
});

test('the upright picture is closer: it shows the computer and the notebook, and is the 3D room\'s own upright view', () => {
  assert.equal(stills.tall.view, wideView.portrait);
  const seen = hotspots.filter((h) => inStill(placeInStill(h, stills.tall))).map((h) => h.stop);
  assert.ok(seen.includes('computer') && seen.includes('notebook'), seen.join());
});

test('the links lie where the objects were measured in the wide picture', () => {
  // read off public/images/room/room-day.jpg, in percent
  const seen: Record<string, [number, number]> = { about: [35.7, 45], projects: [39, 45], journal: [46.3, 55.6], photobooks: [59.7, 45.5], music: [69.8, 52.5], moving: [74.3, 55.2] };
  for (const h of hotspots) {
    const p = placeInStill(h, stills.wide), [x, y] = seen[h.id];
    assert.ok(Math.hypot(p.x + p.w / 2 - x, p.y + p.h / 2 - y) < 2, h.id + ' is at ' + (p.x + p.w / 2).toFixed(1) + ', ' + (p.y + p.h / 2).toFixed(1));
  }
});

test('every picture of the 2D room exists, day and evening', () => {
  const files = [stills.wide, stills.tall].flatMap((s) => [s.day, s.evening]).concat(stops.flatMap((s) => [closeUp(s.id, 'day'), closeUp(s.id, 'evening')]));
  for (const file of files) assert.ok(existsSync('public' + file), file);
  for (const s of stops) assert.ok(closeUpFocus(s.id) >= 0 && closeUpFocus(s.id) <= 100);
});
