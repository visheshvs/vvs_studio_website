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
  assert.equal(nearStop(750, 1, tops, 900), 900);
  assert.equal(nearStop(100, 1, tops, 900), null); // a small push down is not pulled back up
});

test('the end of a flick is held at the stop, a new push is not', () => {
  assert.ok(stillHeld({ gap: 16, held: 100, size: 300, before: 200 }));
  assert.ok(stillHeld({ gap: 16, held: 900, size: 40, before: 42 }));
  assert.ok(!stillHeld({ gap: 200, held: 250, size: 5, before: 5 }));
  assert.ok(!stillHeld({ gap: 16, held: 600, size: 30, before: 12 }));
  assert.ok(!stillHeld({ gap: 60, held: 600, size: 120, before: 120 })); // a mouse wheel turned on and on
});
