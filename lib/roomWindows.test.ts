import assert from 'node:assert/strict';
import { test } from 'node:test';
import { closeWin, fitWins, focusWin, frontWin, minimizeWin, moveWin, openWin, toggleMax, WINDOW, type Area, type Wins } from './roomWindows.ts';

const area: Area = { w: 1440, h: 900, top: 30, bottom: 90 };
const two = () => openWin(openWin([], 'about', area), 'projects', area);

test('opening: one window each, the newest in front, each a step further on', () => {
  const all = two();
  assert.deepEqual(all.map((w) => w.id), ['about', 'projects']);
  assert.equal(frontWin(all), 'projects');
  assert.ok(all[1].x > all[0].x && all[1].y > all[0].y);
  const again = openWin(all, 'about', area);
  assert.equal(again.length, 2);
  assert.equal(frontWin(again), 'about');
  for (const w of all) assert.ok(w.x >= 0 && w.x + w.w <= area.w && w.y >= area.top && w.y + w.h <= area.h - area.bottom, w.id + ' is inside');
});

test('closing, minimising and bringing back', () => {
  assert.equal(frontWin(closeWin(two(), 'projects')), 'about');
  const away = minimizeWin(two(), 'projects');
  assert.equal(frontWin(away), 'about');
  assert.equal(away.length, 2);
  const back = openWin(away, 'projects', area);
  assert.equal(frontWin(back), 'projects');
  assert.deepEqual(back.at(-1), two().at(-1));
  assert.equal(frontWin(minimizeWin(minimizeWin(two(), 'projects'), 'about')), null);
  assert.equal(frontWin([]), null);
});

test('maximising brings it to the front and it goes back to the same place', () => {
  const big = toggleMax(two(), 'about');
  assert.equal(frontWin(big), 'about');
  assert.equal(big.at(-1)!.state, 'maximized');
  assert.deepEqual(toggleMax(big, 'about').at(-1), two()[0]);
  assert.equal(focusWin(big, 'about').at(-1)!.state, 'maximized');
});

test('dragged far outside, its title bar can still be reached', () => {
  for (const [x, y] of [[-9999, -9999], [9999, 9999], [-9999, 9999], [NaN, 0]]) {
    const w = moveWin(two(), 'about', Number.isNaN(x) ? 0 : x, y, area)[0];
    assert.ok(w.x + w.w >= WINDOW.grip && w.x <= area.w - WINDOW.grip);
    assert.ok(w.y >= area.top && w.y + WINDOW.titleBar <= area.h - area.bottom);
  }
});

test('a browser window made small and large again gives the windows their size and place back', () => {
  const all = moveWin(two(), 'about', 500, 200, area);
  assert.deepEqual(fitWins(fitWins(all, { w: 500, h: 500, top: 30, bottom: 90 }), area), all);
});

test('a smaller browser window pulls the windows back in and makes them no bigger than it', () => {
  const small: Area = { w: 600, h: 420, top: 30, bottom: 90 };
  const all: Wins = fitWins(moveWin(two(), 'about', 1300, 700, area), small);
  for (const w of all) {
    assert.ok(w.w <= small.w && w.h <= small.h - small.top - small.bottom);
    assert.ok(w.x <= small.w - WINDOW.grip && w.y + WINDOW.titleBar <= small.h - small.bottom);
  }
});
