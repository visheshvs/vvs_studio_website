import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arrival, sectionAt, nearStop, stillHeld, stopBetween } from './pagesScroll.ts';

const tops = [0, 900, 2400, 3300], tall = 900;

test('each section is the one being read when the page stands at its top', () => {
  tops.forEach((top, i) => assert.equal(sectionAt(top, tops, tall), i));
  assert.equal(sectionAt(0, tops, tall), 0);
});

test('a picture comes in smoothly, and is all there when its section stands at the top', () => {
  assert.equal(arrival(0, 900, tall), 0);
  assert.equal(arrival(900, 900, tall), 1);
  let before = 0;
  for (let y = 0; y <= 900; y += 10) { const now = arrival(y, 900, tall); assert.ok(now >= before && now - before < 0.05); before = now; }
});

test('the name and the picture change over at the same moment', () => {
  assert.ok(Math.abs(arrival(450, 900, tall) - 0.5) < 1e-9);
  assert.equal(sectionAt(449, tops, tall), 0);
  assert.equal(sectionAt(450, tops, tall), 1);
});

test('a push halts at the first top it would pass, either way, and leaves the one it stands on', () => {
  const tops = [0, 900, 2300];
  assert.equal(stopBetween(0, 120, tops), null);
  assert.equal(stopBetween(850, 970, tops), 900);
  assert.equal(stopBetween(100, 5000, tops), 900);
  assert.equal(stopBetween(900, 1020, tops), null);
  assert.equal(stopBetween(1000, 100, tops), 900);
  assert.equal(stopBetween(900, 780, tops), null);
  assert.equal(nearStop(820, 1, tops, 900), 900);
  assert.equal(nearStop(100, 1, tops, 900), null); // a small push down is not pulled back up
});

test('only the dying end of a flick is held at the stop', () => {
  assert.ok(stillHeld({ gap: 16, held: 50, size: 300, earlier: 200, least: 200 }));
  assert.ok(stillHeld({ gap: 16, held: 500, size: 40, earlier: 60, least: 42 }));
  assert.ok(!stillHeld({ gap: 90, held: 150, size: 5, earlier: 20, least: 5 }));
  assert.ok(!stillHeld({ gap: 16, held: 300, size: 30, earlier: 60, least: 12 })); // pushed again
  assert.ok(!stillHeld({ gap: 16, held: 150, size: 14, earlier: 14, least: 13 })); // fingers still moving
  assert.ok(!stillHeld({ gap: 50, held: 120, size: 120, earlier: 120, least: 120 })); // a mouse wheel turned on and on
});
