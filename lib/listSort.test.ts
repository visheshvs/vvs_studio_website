import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Release } from './listeningLog.ts';
import { sortBy } from './listSort.ts';

const r = (artist: string, title: string, rating: number | null) => ({ id: title, artist, title, kind: 'album', year: 2026, genres: ['Jazz'], rating, rated: '2026-01-01', links: {} }) as Release;

test('releases sort by rating, artist and title, and the list given is left as it was', () => {
  const list = [r('PVA', 'Mix 10', null), r('Élan', 'mix 2', 7), r('deBasement', 'Zebra', 9), r('Fcukers', 'Ö', null), r('Élan', 'Apple', 8)];
  const titles = (by: 'rating' | 'artist' | 'title') => sortBy(list, by).map((x) => x.title);
  assert.deepEqual(titles('rating').slice(0, 3), ['Zebra', 'Apple', 'mix 2']);
  assert.deepEqual(titles('artist'), ['Zebra', 'Apple', 'mix 2', 'Ö', 'Mix 10']);
  assert.deepEqual(titles('title'), ['Apple', 'mix 2', 'Mix 10', 'Ö', 'Zebra']);
  assert.equal(list[0].title, 'Mix 10');
});
