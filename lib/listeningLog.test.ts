import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ANY, appleId, byline, clean, cleanTops, EVERYTHING, fromApple, fromBandcamp, fromBandcampAddress, fromSpotify, forVisitors, idOf, inOrder, narrowing, pick, placeOf, plain, sameName, spotifyId, startTop, topOf, topsOf, UNRATED, whyNot, withoutRelease, withRelease, type Log, type Release } from './listeningLog.ts';

const one = (over: Partial<Release> = {}): Release => ({ id: 'a', artist: 'Mira Vale', title: 'Slow Weather', kind: 'album', year: 2026, genres: ['Ambient'], rating: 8.5, rated: '2026-12-01', links: {}, ...over });

test('a rating has one decimal place and lies between 0 and 10', () => {
  assert.equal(clean(one({ rating: 8.449 }), []).rating, 8.4);
  assert.equal(clean(one({ rating: 7.25 }), []).rating, 7.3);
  assert.equal(clean(one({ rating: 0 }), []).rating, 0);
  assert.match(whyNot(one({ rating: 10.1 }))!, /0 to 10/);
  assert.match(whyNot(one({ rating: NaN }))!, /0 to 10/);
  assert.equal(clean(one({ rating: null }), []).rating, null); // not rated yet
});

test('a release says what it is missing', () => {
  assert.equal(whyNot(one()), null);
  assert.match(whyNot(one({ artist: ' ' }))!, /artist/);
  assert.match(whyNot(one({ kind: 'lp' as never }))!, /album, EP, single or compilation/);
  assert.match(whyNot(one({ rated: '12/01/2026' }))!, /day/);
  assert.match(whyNot(one({ cover: 'http://example.com/a.jpg' }))!, /https/);
  assert.match(whyNot(one({ links: { spotify: 'javascript:alert(1)' } }))!, /Spotify/);
});

test('what is kept is trimmed, with nothing empty in it', () => {
  const kept = clean(one({ id: '', title: ' Slow Weather ', thoughts: '  ', tags: ['dub', 'dub', ' '], links: { spotify: ' https://open.spotify.com/album/x ', apple: '' }, colors: ['#aabbcc', 'red'] as never }), ['mira-vale-slow-weather']);
  assert.equal(kept.id, 'mira-vale-slow-weather-2');
  assert.equal(kept.title, 'Slow Weather');
  assert.deepEqual(kept.tags, ['dub']);
  assert.deepEqual(kept.links, { spotify: 'https://open.spotify.com/album/x' });
  assert.ok(!('thoughts' in kept) && !('colors' in kept) && !('heart' in kept));
  assert.equal(idOf('夜', '夜', []), 'release');
});

test('a link says where it leads', () => {
  assert.equal(placeOf('https://khruangbin.bandcamp.com/album/mordechai'), 'bandcamp');
  assert.equal(placeOf('https://open.spotify.com/album/1weenld61qoidwYuZ1GESA?si=1'), 'spotify');
  assert.equal(placeOf('https://music.apple.com/us/album/kind-of-blue/268443092'), 'apple');
  assert.equal(placeOf('https://youtu.be/abc'), 'youtube');
  assert.equal(placeOf('https://notbandcamp.com/album/x'), null);
  assert.equal(placeOf('http://open.spotify.com/album/x'), null);
  assert.equal(appleId('https://music.apple.com/us/album/kind-of-blue/268443092?uo=4'), '268443092');
  assert.equal(spotifyId('https://open.spotify.com/intl-de/album/1weenld61qoidwYuZ1GESA?si=1'), '1weenld61qoidwYuZ1GESA');
  assert.equal(appleId('https://example.com/album/x/268443092'), null);
});

test('Apple names the release, its year, its kind and a larger cover', () => {
  const found = fromApple({ collectionName: 'Small Hours - EP', artistName: 'Kito', releaseDate: '2026-03-01T08:00:00Z', primaryGenreName: 'R&B/Soul', trackCount: 5, artworkUrl100: 'https://is1-ssl.mzstatic.com/image/thumb/a/b/100x100bb.jpg', collectionViewUrl: 'https://music.apple.com/us/album/small-hours-ep/123456789?uo=4' });
  assert.deepEqual(found, { artist: 'Kito', title: 'Small Hours', kind: 'ep', year: 2026, genre: 'R&B and Soul', cover: 'https://is1-ssl.mzstatic.com/image/thumb/a/b/600x600bb.jpg', links: { apple: 'https://music.apple.com/us/album/small-hours-ep/123456789' } });
  assert.equal(fromApple({ collectionName: 'Kind of Blue', trackCount: 5 }).kind, 'album');
  assert.equal(fromApple({ collectionName: 'One Song - Single', trackCount: 1 }).kind, 'single');
});

test('Spotify names the release, the artist and its largest cover', () => {
  const entity = { title: 'Kind Of Blue', subtitle: 'Miles Davis', visualIdentity: { image: [{ url: 'https://i.scdn.co/image/small', maxWidth: 64 }, { url: 'https://i.scdn.co/image/large', maxWidth: 640 }] } };
  const html = `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps: { state: { data: { entity } } } } })}</script></html>`;
  assert.deepEqual(fromSpotify(html, 'https://open.spotify.com/album/x?si=1'), { title: 'Kind Of Blue', artist: 'Miles Davis', cover: 'https://i.scdn.co/image/large', links: { spotify: 'https://open.spotify.com/album/x' } });
  assert.deepEqual(fromSpotify('<html></html>', 'https://open.spotify.com/album/x'), { title: undefined, artist: undefined, cover: undefined, links: { spotify: 'https://open.spotify.com/album/x' } });
});

test('Bandcamp names the release from what its page tells search engines', () => {
  const html = `<meta property="og:title" content="Mordechai, by Khruangbin"><meta property="og:image" content="https://f4.bcbits.com/img/a1_5.jpg">
    <script type="application/ld+json">${JSON.stringify({ '@type': 'MusicAlbum', name: 'Mordechai', datePublished: '26 Jun 2020 00:00:00 GMT', numTracks: 10, byArtist: { name: 'Khruangbin' }, keywords: ['psych', 'Funk'] })}</script>`;
  assert.deepEqual(fromBandcamp(html, 'https://khruangbin.bandcamp.com/album/mordechai?from=x'), { title: 'Mordechai', artist: 'Khruangbin', kind: 'album', year: 2020, genre: 'Funk', cover: 'https://f4.bcbits.com/img/a1_5.jpg', links: { bandcamp: 'https://khruangbin.bandcamp.com/album/mordechai' } });
  const bare = fromBandcamp('<meta property="og:title" content="Tom &amp; Jerry&#39;s, by A &quot;B&quot;">', 'https://x.bandcamp.com/album/y');
  assert.equal(bare.title, "Tom & Jerry's");
  assert.equal(bare.artist, 'A "B"');
  assert.equal(plain('&#x4e;&unknown;'), 'N&unknown;');
  assert.ok(sameName('Kind Of Blue', 'kind of blue!') && !sameName('', ''));
  assert.deepEqual(fromBandcampAddress('https://low-tide-choir.bandcamp.com/album/glass-hours?x=1'), { artist: 'Low Tide Choir', title: 'Glass Hours', links: { bandcamp: 'https://low-tide-choir.bandcamp.com/album/glass-hours' } });
  assert.equal(fromBandcampAddress('https://kito.bandcamp.com/track/saffron').kind, 'single');
  assert.deepEqual(fromBandcampAddress('https://kito.bandcamp.com/'), { artist: 'Kito', links: { bandcamp: 'https://kito.bandcamp.com/' } });
});

const a = one({ id: 'a', rating: 8.5, rated: '2026-12-01' }), b = one({ id: 'b', title: 'Glass Hours', rating: 9.1, rated: '2026-11-01', kind: 'ep', genres: ['House', 'Disco'] });
const c = one({ id: 'c', title: 'Nine Rivers', rating: 8.5, rated: '2026-10-01', heart: true, kind: 'single' }), d = one({ id: 'd', title: 'Old One', rating: 9.6, rated: '2026-12-20', year: 2019 });

test('the log is in the order asked for', () => {
  const ids = (order: Parameters<typeof inOrder>[1]) => inOrder([a, b, c, d], order).map((r) => r.id).join('');
  assert.equal(ids('new'), 'dabc');
  assert.equal(ids('rating'), 'dbca'); // a heart comes first among equals
  assert.equal(ids('low'), 'acbd');
  assert.equal(inOrder([one({ id: 'e', rating: null }), d, a], 'low').map((r) => r.id).join(''), 'ade'); // not rated comes last here too
  assert.equal(ids('year'), 'abcd');
});

test('a choice narrows the log', () => {
  const ids = (over: object) => pick([a, b, c, d], { ...EVERYTHING, ...over }).map((r) => r.id).join('');
  assert.equal(ids({}), 'abcd');
  assert.equal(ids({ kind: 'ep' }), 'b');
  assert.equal(ids({ genres: ['House'] }), 'b');
  assert.equal(ids({ genres: ['Disco'] }), 'b'); // a release can have several genres
  assert.match(whyNot(one({ genres: [] }))!, /genre/);
  assert.deepEqual(clean(one({ genres: ['Jazz', ' Jazz ', 'Funk'] }), []).genres, ['Jazz', 'Funk']);
  // Several artists: the first is the one it is filed under.
  const many = clean(one({ others: [' Odile ', 'Mira Vale', '', 'Kito'] }), []);
  assert.deepEqual(many.others, ['Odile', 'Kito']);
  assert.equal(byline(many), 'Mira Vale with Odile, Kito');
  assert.equal(byline(one()), 'Mira Vale');
  assert.equal(ids({ genres: ['House', 'Ambient'] }), 'abcd');
  const later = one({ id: 'n', rating: null, kind: 'compilation' });
  // The page starts with everything, so a log with nothing rated yet is not an empty page.
  assert.equal(EVERYTHING.atLeast, ANY);
  assert.equal(pick([a, later], EVERYTHING).length, 2);
  assert.equal(pick([a, later], { ...EVERYTHING, atLeast: 0 }).length, 1);
  assert.equal(pick([a, later], { ...EVERYTHING, atLeast: UNRATED }).map((r) => r.id).join(''), 'n');
  assert.equal(narrowing({ ...EVERYTHING, genres: ['House', 'Jazz'], hearts: true }), 2);
  assert.deepEqual(startTop([a, later], 2026, 'albums'), ['a']);
  assert.equal(ids({ year: 2019 }), 'd');
  assert.equal(ids({ atLeast: 9 }), 'bd');
  assert.equal(ids({ hearts: true }), 'c');
});

test('a top list starts from the ratings and is then made by hand', () => {
  assert.deepEqual(startTop([a, b, c, d], 2026, 'albums'), ['b', 'a']);
  assert.deepEqual(startTop([a, b, c, d], 2026, 'singles'), ['c']);
  const log: Log = { releases: [a, b, c, d], tops: cleanTops({ 2026: { albums: ['a', 'gone', 'b', 'a'] }, 2019: { albums: [], singles: [] }, later: { albums: ['a'] } }, [a, b, c, d]) };
  assert.deepEqual(log.tops, { 2026: { albums: ['a', 'b'], singles: [] } });
  assert.deepEqual(topOf(log, 2026, 'albums').map((r) => r.id), ['a', 'b']);
  assert.deepEqual(topsOf(log), [{ year: 2026, which: 'albums' }]);
});

test('a release is added in front, changed in place, and leaves its lists when it goes', () => {
  const log: Log = { releases: [a, b], tops: { 2026: { albums: ['a', 'b'], singles: [] } } };
  assert.deepEqual(withRelease(log, c).releases.map((r) => r.id), ['c', 'a', 'b']);
  assert.equal(withRelease(log, { ...a, rating: 3 }).releases[0].rating, 3);
  assert.deepEqual(withoutRelease(log, 'a'), { releases: [b], tops: { 2026: { albums: ['b'], singles: [] } } });
});

test('a top list is a draft until it is published, and visitors never get a draft', () => {
  const [a, b] = ['a', 'b'].map((id) => ({ id, artist: id, title: id, kind: 'album', year: 2026, genres: ['Jazz'], rating: 8, rated: '2026-01-01', links: {} }) as Release);
  const log: Log = { releases: [a, b], tops: cleanTops({ 2026: { albums: ['a'], singles: ['b'], published: ['albums', 'other'] }, 2025: { albums: ['b'] }, 2024: { albums: ['a'], published: ['singles'] } }, [a, b]) };
  assert.deepEqual(log.tops, { 2026: { albums: ['a'], singles: ['b'], published: ['albums'] }, 2025: { albums: ['b'], singles: [] }, 2024: { albums: ['a'], singles: [] } });
  assert.deepEqual(forVisitors(log).tops, { 2026: { albums: ['a'], singles: [] } });
  // Emptied, it is no longer published.
  assert.deepEqual(withoutRelease(log, 'a').tops[2026], { albums: [], singles: ['b'] });
});
