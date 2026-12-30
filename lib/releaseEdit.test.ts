import assert from 'node:assert/strict';
import test from 'node:test';
import type { Release } from './listeningLog.ts';
import { edited, editOf, withEdit } from './releaseEdit.ts';

const r: Release = { id: 'a', artist: 'Mira Vale', title: 'Slow Weather', kind: 'album', year: 2026, genres: ['Ambient'], rating: null, rated: '2026-03-01', links: {} };

test('a first rating is dated today, and taken away again leaves nothing to save', () => {
  const one = edited(r, undefined, { rating: '8.5' }, '2026-12-29')!;
  assert.deepEqual([one.rating, one.rated], ['8.5', '2026-12-29']);
  assert.equal(edited(r, one, { rating: '' }, '2026-12-29'), null);
  // A day chosen by hand is kept, and so is the day of a release that was rated before.
  assert.equal(edited(r, { ...editOf(r), rated: '2026-05-05' }, { rating: '7' }, '2026-12-29')!.rated, '2026-05-05');
  assert.equal(edited({ ...r, rating: 6 }, undefined, { rating: '7' }, '2026-12-29')!.rated, '2026-03-01');
});

test('only a real change waits to be saved', () => {
  const rated = { ...r, rating: 8, tags: ['late night'] };
  assert.equal(edited(rated, undefined, { rating: '8' }, 'x'), null);
  assert.equal(edited(rated, undefined, { heart: true }, 'x')!.heart, true);
  assert.equal(edited(rated, undefined, { tags: 'late night,' }, 'x')!.tags, 'late night,'); // still being typed
  assert.deepEqual(withEdit(rated, { ...editOf(rated), tags: 'late night, , rain ', rating: '' }), { ...rated, rating: null, heart: false, tags: ['late night', 'rain'], thoughts: '', check: '', coming: undefined });
  // A flag is taken off like any other change.
  assert.equal(edited({ ...rated, check: 'Check it' }, undefined, { check: '' }, 'x')!.check, '');
});
