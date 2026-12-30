import assert from 'node:assert/strict';
import test from 'node:test';
import type { Release } from './listeningLog.ts';
import { baseTitle, byArtist, bySong, flat, fromColl, fromPlaylist, groupsOf, holder, inLog, isEdition, joined, kindOfColl, mightHold, named, ownGenres, regularOf, songKey, songsOf, toRelease, type Coll } from './playlistImport.ts';

const HEAD = 'Track URI,Track Name,Album Name,Artist Name(s),Release Date,Added At,Genres';
const line = (id: string, title: string, album: string, artists: string, date = '2026-03-01', genres = '') => `spotify:track:${id},"${title}","${album}","${artists}",${date},2026-04-0${id.length}T10:00:00Z,"${genres}"`;
const csv = [HEAD,
  line('a', 'Dopamine', 'Dopamine', 'Robyn', '2025-11-01', 'electropop'),
  line('bb', 'Really Real', 'Sexistential', 'Robyn'),
  line('ccc', 'One, ""Two""', 'Echo in the Dust (Deluxe)', 'Julianna Riolino;Odile', '2026-01-15', 'alt country, indie folk'),
  line('dddd', 'Three', 'Echo in the Dust', 'Julianna Riolino'),
  line('eeeee', 'Alive - SG Lewis Remix', 'Alive (Reimagined)', 'Empire Of The Sun'),
].join('\r\n');
const coll = (id: number, name: string, count: number, date = '2026-03-01', artist = 'Robyn'): Coll => ({ collectionId: id, collectionName: name, artistName: artist, trackCount: count, releaseDate: `${date}T08:00:00Z`, artworkUrl100: 'https://is1.mzstatic.com/a/100x100bb.jpg', collectionViewUrl: `https://music.apple.com/us/album/x/${id}?uo=4`, primaryGenreName: 'Pop' });

test('a playlist file becomes songs, filed under the first artist', () => {
  const songs = songsOf(csv);
  assert.equal(songs.length, 5);
  assert.deepEqual(songs[2], { title: 'One, "Two"', album: 'Echo in the Dust (Deluxe)', artists: ['Julianna Riolino', 'Odile'], date: '2026-01-15', added: '2026-04-03', genres: 'alt country, indie folk', id: 'ccc' });
  assert.throws(() => songsOf('Name,Artist\nx,y'), /Exportify/);
  const groups = groupsOf(songs);
  // The deluxe and the regular edition are one release; a single is a group of its own until its album is found.
  assert.deepEqual(groups.map((g) => `${g.artist}: ${g.title} (${g.songs.length})`), ['Robyn: Dopamine (1)', 'Robyn: Sexistential (1)', 'Julianna Riolino: Echo in the Dust (2)', 'Empire Of The Sun: Alive (Reimagined) (1)']);
  assert.deepEqual(byArtist(groups).map((a) => [a.artist, a.groups.length]), [['Robyn', 2], ['Julianna Riolino', 1], ['Empire Of The Sun', 1]]);
});

test('names are compared without their edition and their guests, but with their version', () => {
  assert.equal(baseTitle('Echo in the Dust (Deluxe)'), 'Echo in the Dust');
  assert.equal(baseTitle('Viagr Aboys (Japanese Deluxe Edition)'), 'Viagr Aboys');
  assert.equal(baseTitle('Scared - Single'), 'Scared');
  assert.equal(baseTitle('Alive (Reimagined)'), 'Alive (Reimagined)');
  assert.equal(isEdition('Rest Here [Expanded]'), true);
  assert.equal(isEdition('Rest Here - EP'), false);
  assert.equal(flat('WOR$T GIRL in América'), 'wortgirlinamerica');
  assert.equal(songKey('Fire Away (feat. Slayyyter)'), songKey('Fire Away'));
  assert.equal(songKey('Alive - SG Lewis Remix'), songKey('Alive (SG Lewis Remix)'));
  assert.notEqual(songKey('Alive - SG Lewis Remix'), songKey('Alive'));
  assert.notEqual(songKey('Now, Now - Live'), songKey('Now, Now'));
});

test('the regular edition is taken, and a single goes under the album that holds it', () => {
  const [single, album, echo, remix] = groupsOf(songsOf(csv));
  const robyn = [coll(1, 'Dopamine - Single', 1, '2025-11-01'), coll(2, 'Sexistential', 11), coll(3, 'Sexistential (Deluxe)', 15, '2026-06-01'), coll(4, 'Body Talk', 15, '2010-11-22'), coll(5, 'Guest Spot - Single', 1, '2026-01-01', 'Someone Else')];
  assert.equal(kindOfColl(robyn[0]), 'single');
  assert.equal(kindOfColl(coll(9, 'Four Songs', 4)), 'ep');
  assert.equal(named(album, robyn)?.collectionId, 2);
  assert.equal(named(single, robyn)?.collectionId, 1);
  assert.deepEqual(mightHold(single, robyn).map((c) => c.collectionId), [2, 3, 4]); // albums and EPs only, the nearest first
  const tracks = [{ collectionId: 2, trackName: 'Dopamine' }, { collectionId: 3, trackName: 'Dopamine' }, { collectionId: 4, trackName: 'Dancing On My Own' }];
  assert.equal(holder(single, mightHold(single, robyn), tracks)?.collectionId, 2);
  // A remix is not on the album unless that very remix is.
  assert.equal(holder(remix, [coll(7, 'Ice On the Dune', 12, '2013-06-14', 'Empire Of The Sun')], [{ collectionId: 7, trackName: 'Alive' }]), null);
  // A deluxe edition gives way to the regular one, and stays when it is the only one.
  const riolino = [coll(10, 'Echo in the Dust (Deluxe)', 16, '2026-01-15', 'Julianna Riolino'), coll(11, 'Echo in the Dust', 11, '2025-10-01', 'Julianna Riolino')];
  assert.equal(named(echo, riolino)?.collectionId, 11);
  assert.equal(regularOf(riolino[0], riolino).collectionId, 11);
  assert.equal(regularOf(riolino[0], [riolino[0]]).collectionId, 10);
  assert.deepEqual(fromColl(riolino[0], echo).notes, ['Only this edition was found']);
});

test('what is found becomes a release that is not rated yet', () => {
  const [single, album, echo] = groupsOf(songsOf(csv));
  const piece = joined([fromColl(coll(2, 'Sexistential', 11), album), fromColl(coll(2, 'Sexistential', 11), single, 'A single, filed under its album')])[0];
  assert.equal(piece.songs.length, 2);
  assert.deepEqual(piece.notes, ['A single, filed under its album']);
  const release = toRelease(piece, '2026-12-29');
  assert.deepEqual({ ...release, links: undefined }, { artist: 'Robyn', title: 'Sexistential', kind: 'album', year: 2026, genres: ['Pop', 'Electronic'], rating: null, rated: '2026-04-02', cover: 'https://is1.mzstatic.com/a/600x600bb.jpg', links: undefined });
  assert.deepEqual(release.links, { apple: 'https://music.apple.com/us/album/x/2' });
  // The other artists are those named on every song, after the first.
  assert.equal(toRelease(fromColl(coll(11, 'Echo in the Dust', 11), echo), '').others, undefined);
  assert.deepEqual(toRelease(fromColl(coll(11, 'Echo in the Dust', 11), { ...echo, songs: [echo.songs[0]] }), '').others, ['Odile']);
  assert.deepEqual(ownGenres('alt country, indie folk'), ['Alt', 'Country', 'Folk', 'Indie']);
  assert.deepEqual(ownGenres('Hip-Hop/Rap'), ['Hip-hop']);
  // Apple does not know it: the playlist's own words, marked to be checked.
  const lone = fromPlaylist(single, 'https://image-cdn-fa.spotifycdn.com/image/x');
  assert.deepEqual([lone.kind, lone.unsure, lone.links.spotify, lone.year], ['single', true, 'https://open.spotify.com/track/a', 2025]);
  assert.equal(fromPlaylist(echo).kind, 'album');
  const edit = groupsOf(songsOf([HEAD, line('f', 'DANCE... - Edit', 'DANCE...', 'Slayyyter')].join('\n')))[0];
  assert.equal(bySong(edit, [coll(20, 'DANCE... (Edit) - Single', 1, '2026-01-16', 'Slayyyter')])?.collectionId, 20);
  assert.equal(fromPlaylist(edit).kind, 'single');
  assert.equal(inLog(piece, [{ ...(release as Release), id: 'x', artist: 'ROBYN', title: 'Sexistential (Deluxe)', links: {} }]), true);
  assert.equal(inLog(piece, []), false);
  // Names written in signs alone still make their own groups.
  const signs = groupsOf(songsOf([HEAD, line('g', '♡', '☆☆', '◞༎ຶ'), line('h', '♡♡', '★', '◞༎ຶ')].join('\n')));
  assert.equal(signs.length, 2);
  assert.equal(byArtist(signs).length, 1);
  assert.notEqual(fromPlaylist(signs[0]).key, fromPlaylist(signs[1]).key);
});
