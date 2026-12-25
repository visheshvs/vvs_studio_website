import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arrival, sectionAt } from './plainScroll.ts';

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
