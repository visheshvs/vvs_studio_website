import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DESKTOP, SCREEN_ASPECT, dockPlaces, iconBox } from './roomDesktop.ts';

const boxes = DESKTOP.icons.map(iconBox);
const { dock } = DESKTOP;

test('the desktop has About, the resume, Projects, Music and the bin, as a profile, a document, two folders and a bin', () => {
  assert.deepEqual(DESKTOP.icons.map((icon) => [icon.id, icon.kind]), [['about', 'profile'], ['resume', 'resume'], ['projects', 'folder'], ['music', 'folder'], ['bin', 'bin']]);
  assert.deepEqual(boxes.map((box) => box.name), ['about', 'resume', 'projects', 'music', 'bin']);
});

test('every icon is inside the screen, clear of the menu bar and of the dock', () => {
  for (const box of boxes) {
    assert.ok(box.u0 >= 0 && box.u1 <= 1 && box.v0 >= 0 && box.v1 <= 1, box.name + ' is inside the screen');
    assert.ok(box.v0 > DESKTOP.menuBar, box.name + ' is below the menu bar');
    assert.ok(box.u1 < dock.u0 || box.v1 < dock.v0, box.name + ' is clear of the dock');
  }
});

test('the icons do not overlap, and read from the top down', () => {
  for (let i = 1; i < boxes.length; i++) assert.ok(boxes[i].v0 >= boxes[i - 1].v1);
});

test('the dock is inside the screen and below the menu bar', () => {
  assert.ok(dock.u0 > 0 && dock.u1 < 1 && dock.v1 < 1 && dock.v0 > DESKTOP.menuBar && dock.u0 < dock.u1 && dock.v0 < dock.v1);
});

test('the small icons stand inside the dock in order, none touching, the bin past the divider', () => {
  const { apps, divider } = dockPlaces(DESKTOP);
  assert.deepEqual(apps.map((app) => app.id), DESKTOP.apps.map((app) => app.id));
  assert.equal(new Set(apps.map((app) => app.id)).size, apps.length);
  apps.forEach((app, i) => {
    const half = app.size / SCREEN_ASPECT / 2;
    assert.ok(app.u - half > dock.u0 && app.u + half < dock.u1, app.id + ' is inside the dock');
    assert.ok(app.v - app.size / 2 > dock.v0 && app.v + app.size / 2 < dock.v1, app.id + ' fits its height');
    if (i > 0) assert.ok(app.u - half > apps[i - 1].u + half, app.id + ' is clear of its neighbour');
  });
  const bin = apps[apps.length - 1], last = apps[apps.length - 2], half = bin.size / SCREEN_ASPECT / 2;
  assert.equal(bin.id, 'bin');
  assert.ok(divider > last.u + half && divider < bin.u - half);
});
