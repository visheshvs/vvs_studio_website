import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hashOf, lookOf, openChain, openInfo, parseHash, targetOf } from './roomOpen.ts';

test('every open thing has an address that opens it again', () => {
  for (const [open, window] of [['desk', null], ['desk', 'about'], ['desk', 'projects'], ['journal', null],
    ['journal/in-the-margins', null], ['shelf', null], ['photobooks/proof-of-concept', null], ['photobooks/none', null], ['music/dj-sets', null], ['music/all', null], ['films', null]] as const) {
    const info = openInfo(open)!;
    const back = parseHash('#' + hashOf(info.stop, open, window));
    assert.equal(back.open, open);
    assert.equal(back.stop, info.stop);
    assert.equal(back.window ?? null, window);
  }
});

test('stops have their section\'s address, and the wide view has none', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map((s) => hashOf(s, null)), ['', 'about', 'journal', 'photobooks', 'music', 'photos', 'moving-images']);
  for (let s = 0; s <= 5; s++) assert.deepEqual(parseHash(hashOf(s, null)), { stop: s, open: null });
  assert.deepEqual(parseHash('#projects'), { stop: 1, open: null });
});

test('an address that names nothing is the wide view, and one half known is the stop', () => {
  assert.deepEqual(parseHash(''), { stop: 0, open: null });
  assert.deepEqual(parseHash('#nowhere/open'), { stop: 0, open: null });
  assert.deepEqual(parseHash('#music/open'), { stop: 4, open: null });
  assert.equal(openInfo('nothing'), null);
  assert.equal(openInfo('toString'), null);
});

test('one step back at a time: an entry to its list, a book to its shelf, a post to the list it was opened from', () => {
  assert.deepEqual(openChain('desk'), ['desk']);
  assert.deepEqual(openChain('journal/slow-systems'), ['journal', 'journal/slow-systems']);
  assert.deepEqual(openChain('photobooks/proof-of-concept'), ['shelf', 'photobooks/proof-of-concept']);
  assert.deepEqual(openChain('music/yearly-list'), ['music/yearly-list']);
  assert.deepEqual(openChain('music/yearly-list', ['music/all']), ['music/all', 'music/yearly-list']);
  assert.deepEqual(openChain('music/all', ['music/all']), ['music/all']);
  assert.deepEqual(openChain('music/all', ['music/all', 'music/dj-sets']), ['music/all']);
  assert.deepEqual(openChain('music/digging', ['desk']), ['music/digging']);
  assert.deepEqual(openChain('nothing'), []);
});

test('the camera stays close to the shelf while a book is open, and does not move for a page over the room', () => {
  assert.equal(lookOf(openChain('photobooks/proof-of-concept')), 'shelf');
  assert.equal(lookOf(openChain('journal/slow-systems')), 'journal');
  assert.equal(lookOf(openChain('music/dj-sets')), null);
  assert.equal(lookOf([]), null);
});

test('the keyboard goes back to the thing that opens the page', () => {
  assert.equal(targetOf('music/dj-sets'), 'deck');
  assert.equal(targetOf('music/now-playing'), 'turntable');
  assert.equal(targetOf('music/digging'), 'musicBooks');
  assert.equal(targetOf('music/hifi-bars'), 'musicBooks');
  assert.equal(targetOf('films'), null);
  assert.equal(targetOf(undefined), null);
});
