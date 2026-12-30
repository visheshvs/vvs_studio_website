import assert from 'node:assert/strict';
import test from 'node:test';
import { aboutAlbum, albumOfSong, fillIn, likely, linksOf, missing, searchAt, type Group, type Issue } from './findLinks.ts';
import { clean, forVisitors, toCheck, type Release } from './listeningLog.ts';

const r: Release = { id: 'a', artist: 'Mira Vale', title: 'Slow Weather', kind: 'album', year: 2026, genres: ['Ambient'], rating: null, rated: '2026-03-01', links: { apple: 'https://music.apple.com/us/album/slow-weather/1234567' } };
const group = (over: Partial<Group> = {}): Group => ({ id: 'g', title: 'Slow Weather', 'primary-type': 'Album', 'first-release-date': '2026-02-01', 'artist-credit': [{ name: 'Mira Vale' }], ...over });
const issue = (title: string, ...urls: string[]): Issue => ({ title, relations: urls.map((resource) => ({ url: { resource } })) });

test('a song\'s page on Spotify leads to its release', () => {
  assert.equal(albumOfSong('<meta name="music:album" content="https://open.spotify.com/album/abc123"/>'), 'https://open.spotify.com/album/abc123');
  assert.equal(albumOfSong('<p>nothing</p>'), null);
  assert.deepEqual(aboutAlbum('<meta property="og:title" content="Listen to Don&#x27;t Go - Single by Mira Vale | Spotify"/>'), { title: "Don't Go", kind: 'single' });
});

test('an entry of MusicBrainz is only used for the same release', () => {
  assert.deepEqual(likely(r, [group({ 'artist-credit': [{ name: 'Someone Else' }] }), group({ title: 'Slow Weather Remixes' }), group({ id: 's', 'primary-type': 'Single' }), group()]).map((g) => g.id), ['g', 's']);
  const spotify = 'https://open.spotify.com/album/abc', bandcamp = 'https://miravale.bandcamp.com/album/slow-weather';
  // Another kind and year: not believed, unless it carries the very address the release has.
  const other = group({ 'primary-type': 'Single', 'first-release-date': '2019' });
  assert.equal(linksOf(r, other, [issue('Slow Weather', spotify)]), null);
  assert.deepEqual(linksOf(r, other, [issue('Slow Weather', spotify, 'https://music.apple.com/gb/album/1234567')]), { spotify, apple: 'https://music.apple.com/gb/album/1234567' });
  // The regular edition's addresses come before a deluxe one's, and an artist's page or a video is not a release.
  assert.deepEqual(linksOf(r, group(), [issue('Slow Weather (Deluxe)', 'https://open.spotify.com/album/deluxe'), issue('Slow Weather', spotify, bandcamp, 'https://miravale.bandcamp.com/', 'https://www.youtube.com/watch?v=x', 'https://music.youtube.com/playlist?list=OLAK5uy_a')]),
    { bandcamp, spotify, youtube: 'https://music.youtube.com/playlist?list=OLAK5uy_a' });
});

test('only an empty place is filled, and a song gives way to its album', () => {
  const song = 'https://open.spotify.com/track/s', album = 'https://open.spotify.com/album/a';
  assert.deepEqual(fillIn({ apple: 'mine', spotify: song }, { apple: 'theirs', spotify: album }), { apple: 'mine', spotify: album });
  assert.deepEqual(missing({ links: { apple: 'x', spotify: song } }), ['bandcamp', 'spotify', 'youtube']);
  assert.equal(searchAt('bandcamp', { artist: 'A & B', title: 'C (Deluxe)' }), 'https://bandcamp.com/search?item_type=a&q=A%20%26%20B%20C');
});

test('a flag, or an album that has come out, asks for a look, and visitors are sent neither', () => {
  const coming = { title: 'Long Weather', date: '2027-01-29', link: 'https://music.apple.com/us/album/x/7654321' };
  assert.equal(toCheck({ coming }, '2027-01-28'), null);
  assert.equal(toCheck({ coming }, '2027-01-29'), 'Its album, Long Weather, is out now');
  assert.equal(toCheck({ check: 'Check it', coming }, '2027-02-01'), 'Check it');
  const kept = clean({ ...r, check: 'Check it', coming, looked: '2026-12-29' }, []);
  assert.deepEqual([kept.check, kept.coming, kept.looked], ['Check it', coming, '2026-12-29']);
  assert.deepEqual(forVisitors({ releases: [kept], tops: {} }).releases, [clean(r, [])]);
});
