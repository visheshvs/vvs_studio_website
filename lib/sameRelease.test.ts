import assert from 'node:assert/strict';
import test from 'node:test';
import type { Release } from './listeningLog.ts';
import { alreadyThere } from './sameRelease.ts';

const one = (change: Partial<Release> = {}): Release => ({ id: 'a', artist: 'Mira Vale', title: 'Slow Weather', kind: 'album', year: 2026, genres: ['Ambient'], rating: null, rated: '2026-01-01', links: { apple: 'https://music.apple.com/us/album/slow-weather/1234567890' }, ...change });
const log = [one()];

test('a release that is in the log already is found', () => {
  const at = (asked: Parameters<typeof alreadyThere>[0], list = log) => alreadyThere(asked, list)?.id ?? null;
  assert.equal(at({ artist: 'MIRA VALÉ', title: 'Slow weather', kind: 'album' }), 'a');
  assert.equal(at({ artist: 'Mira Vale', title: 'Slow Weather (Deluxe Edition)', kind: 'album' }), 'a');
  assert.equal(at({ artist: 'Mira Vale', title: 'Slow Weather (feat. Odile)', kind: 'ep' }), 'a');
  // The same link is the same release, whatever it is called there and in whichever country's store.
  assert.equal(at({ artist: 'Other', title: 'Words', links: { apple: 'https://music.apple.com/gb/album/x/1234567890?uo=4' } }), 'a');
  assert.equal(at({ artist: 'x', title: 'y', links: { spotify: 'https://open.spotify.com/album/abc?si=1' } }, [one({ links: { spotify: 'https://open.spotify.com/album/abc' } })]), 'a');
});

test('what is not a repeat is let through', () => {
  const none = (asked: Parameters<typeof alreadyThere>[0], list = log) => assert.equal(alreadyThere(asked, list), null);
  none({ artist: 'Mira Vale', title: 'Slow Weather', kind: 'single' }); // the title song, out as a single
  none({ artist: 'Kito', title: 'Slow Weather', kind: 'album' });
  none({ artist: 'Mira Vale', title: 'Slow Weather (Kito Remix)', kind: 'album' });
  none({ id: 'a', artist: 'Mira Vale', title: 'Slow Weather', kind: 'album' }); // itself, being changed
  none({ artist: '', title: '' });
  // Other scripts, and names written in signs alone, are told apart.
  none({ artist: '♡', title: '☆', kind: 'album' }, [one({ artist: '♡', title: '★', links: {} })]);
  none({ artist: '椎名林檎', title: '三毒史 (Live)', kind: 'album' }, [one({ artist: '椎名林檎', title: '日出処 (Live)', links: {} })]);
});
