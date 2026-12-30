import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sectionAt } from './pagesScroll.ts';

const tops = [0, 900, 2400, 3300], tall = 900;

test('each section is the one being read when the page stands at its top', () => {
  tops.forEach((top, i) => assert.equal(sectionAt(top, tops, tall), i));
});

test('the next one takes over when its top passes the middle of the window', () => {
  assert.equal(sectionAt(449, tops, tall), 0);
  assert.equal(sectionAt(450, tops, tall), 1);
});
