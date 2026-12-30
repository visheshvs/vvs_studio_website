import assert from 'node:assert/strict';
import { test } from 'node:test';
import { linkOf, readLink } from './heardLink.ts';
import { ANY, EVERYTHING, UNRATED } from './listeningLog.ts';
import { SAMPLE } from './listeningLogSample.ts';

const plain = { top: '', choice: EVERYTHING, order: 'new' as const };

test('everything has the plain address, and what is chosen comes back from its link', () => {
  assert.equal(linkOf(plain), '');
  assert.deepEqual(readLink('', SAMPLE), plain);
  for (const atLeast of [ANY, UNRATED, 0, 8]) {
    const showing = { top: '', order: 'rating' as const, choice: { kind: 'ep' as const, genres: ['R&B and Soul', 'Jazz'], year: 2025, atLeast, hearts: true } };
    assert.deepEqual(readLink(linkOf(showing), SAMPLE), showing);
  }
});

test('a top list has a short link, and the year alone opens its first list', () => {
  assert.equal(linkOf({ ...plain, top: '2026:singles' }), '?top=2026-singles');
  assert.equal(readLink('?top=2026-singles', SAMPLE).top, '2026:singles');
  assert.equal(readLink('?top=2026', SAMPLE).top, '2026:albums');
});

test('what the log does not have is left out', () => {
  assert.deepEqual(readLink('?top=1999-albums&kind=tape&genre=Polka&year=1&rated=11&order=toString', SAMPLE), plain);
});
