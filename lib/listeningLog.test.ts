import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ANY, bareTitle, copiesToRemove, copyName, copyWhen, difference, differenceWords, heardAgain, linkKey, matches, matchOf, matchWords, minusGenre, minusTag, plusGenre, plusTag, repeatOf, shiftOf, statsOf, tooMuchLost, withAgain, withoutAgain, withShift, appleId, byline, clean, cleanTops, EVERYTHING, fromApple, fromBandcamp, fromBandcampAddress, fromSpotify, forVisitors, idOf, inOrder, narrowing, pick, placeOf, plain, sameName, spotifyId, startTop, topOf, topsOf, UNRATED, whyNot, withoutRelease, withRelease, type Log, type Release } from './listeningLog.ts';

const EMPTY_LOG: Log = { releases: [], tops: {} };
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

// ---- Finding, and changing several at once ----

test('a release is found by every typed word, whatever the capitals and accents', () => {
  const r = one({ artist: 'Sigur Rós', others: ['Brian Eno'], title: 'Ágætis byrjun', tags: ['late night'], genres: ['Ambient', 'Rock'], year: 1999, kind: 'ep' });
  assert.ok(matches(r, ''));
  assert.ok(matches(r, 'sigur ros'));
  assert.ok(matches(r, 'AGÆTIS BYRJUN 1999'));
  assert.ok(matches(r, 'eno ambient ep'));
  assert.ok(matches(r, 'late rock'));
  assert.ok(!matches(r, 'sigur jazz'));
  assert.ok(!matches(r, '2001'));
});

test('a change to genres or kind is only kept while it differs from what is saved', () => {
  const r = one({ genres: ['Ambient'], kind: 'album' });
  assert.deepEqual(shiftOf(r, undefined, { genres: ['Ambient', 'Jazz'] }), { genres: ['Ambient', 'Jazz'] });
  assert.deepEqual(shiftOf(r, { genres: ['Ambient', 'Jazz'] }, { kind: 'ep' }), { genres: ['Ambient', 'Jazz'], kind: 'ep' });
  assert.deepEqual(shiftOf(r, { genres: ['Ambient', 'Jazz'], kind: 'ep' }, { genres: ['Ambient'] }), { kind: 'ep' });
  assert.equal(shiftOf(r, { kind: 'ep' }, { kind: 'album' }), null);
  assert.deepEqual(withShift(r, { kind: 'ep' }).kind, 'ep');
  assert.equal(withShift(r, undefined), r);
});

test('genres and tags are added once, and the last genre stays', () => {
  assert.deepEqual(plusGenre(['Jazz'], 'Funk'), ['Jazz', 'Funk']);
  assert.deepEqual(plusGenre(['Jazz'], 'Jazz'), ['Jazz']);
  assert.deepEqual(minusGenre(['Jazz', 'Funk'], 'Jazz'), ['Funk']);
  assert.deepEqual(minusGenre(['Jazz'], 'Jazz'), ['Jazz']);
  assert.equal(plusTag('dub, late', 'Live'), 'dub, late, Live');
  assert.equal(plusTag('dub, late', 'DUB'), 'dub, late');
  assert.equal(plusTag('', ' live '), 'live');
  assert.equal(minusTag('dub, Late', 'late'), 'dub');
  assert.equal(minusTag('dub, late', 'live'), 'dub, late');
});

// ---- In the log already ----

test('a title is compared without its edition, its mark or its guests', () => {
  assert.equal(bareTitle('Slow Weather (Deluxe Edition)'), 'Slow Weather');
  assert.equal(bareTitle('Slow Weather - EP'), 'Slow Weather');
  assert.equal(bareTitle('Slow Weather (Remastered 2011)'), 'Slow Weather');
  assert.equal(bareTitle('Slow Weather - 2011 Remaster'), 'Slow Weather');
  assert.equal(bareTitle('Slow Weather [10th Anniversary] - Single'), 'Slow Weather');
  assert.equal(bareTitle('Slow Weather (feat. Someone)'), 'Slow Weather');
  assert.equal(bareTitle('Slow Weather (Live)'), 'Slow Weather (Live)');
  assert.equal(bareTitle('(Deluxe Edition)'), '(Deluxe Edition)');
});

test('a link names its release whatever is written around it', () => {
  assert.equal(linkKey('spotify', 'https://open.spotify.com/intl-de/album/1weenld61qoidwYuZ1GESA?si=abc'), 'album/1weenld61qoidwYuZ1GESA');
  assert.equal(linkKey('apple', 'https://music.apple.com/gb/album/other-words/268443092?uo=4'), '268443092');
  assert.equal(linkKey('youtube', 'https://music.youtube.com/playlist?list=OLAK5uy_abc-1&si=x'), 'OLAK5uy_abc-1');
  assert.equal(linkKey('bandcamp', 'https://Mira.bandcamp.com/album/slow-weather/?from=x'), 'mira.bandcamp.com/album/slow-weather');
  assert.equal(linkKey('bandcamp', ' '), null);
});

test('a release that is in the log already is found by a link or by its names', () => {
  const log = [
    one({ id: 'a', links: { spotify: 'https://open.spotify.com/album/AAA', youtube: 'https://music.youtube.com/playlist?list=YYY' } }),
    one({ id: 'b', artist: 'Sigur Rós', title: 'Takk... (Deluxe Edition)' }),
    one({ id: 'c', artist: 'Mira Vale', title: 'Harbour', kind: 'single' }),
  ];
  const link = matchOf({ artist: 'Someone', title: 'Else', links: { spotify: 'https://open.spotify.com/intl-fr/album/AAA?si=1' } }, log)!;
  assert.equal(link.release.id, 'a'); assert.equal(link.by, 'link'); assert.equal(link.place, 'spotify');
  assert.equal(matchOf({ artist: 'x', title: 'y', links: { youtube: 'https://music.youtube.com/playlist?list=YYY' } }, log)?.place, 'youtube');
  const name = matchOf({ artist: 'SIGUR ROS', title: 'takk (Remastered 2011)', kind: 'album' }, log)!;
  assert.equal(name.release.id, 'b'); assert.equal(name.by, 'name');
  assert.match(matchWords(name), /Takk\.\.\. \(Deluxe Edition\) by Sigur Rós is in Heard already \(rated 8\.5\): it has the same artist and title/);
  assert.match(matchWords(link), /same Spotify link/);
  // A single and an album that share a name are two releases.
  assert.equal(matchOf({ artist: 'Mira Vale', title: 'Harbour', kind: 'album' }, log), null);
  assert.equal(matchOf({ artist: 'Mira Vale', title: 'Harbour - Single', kind: 'single' }, log)?.release.id, 'c');
  // A release is never its own repeat, and nothing matches nothing.
  assert.equal(matchOf(log[0], log), null);
  assert.equal(matchOf({ artist: '', title: '' }, log), null);
});

test('two releases kept side by side on purpose are not asked about again', () => {
  const twin = one({ id: 'a2', title: 'Slow Weather (Deluxe Edition)' }), log = [one(), twin, one({ id: 'z', title: 'Other' })];
  assert.equal(matchOf(twin, log)?.release.id, 'a');
  const rated = { ...twin, rating: 9 };
  assert.equal(repeatOf(rated, log), null);
  // But a change that makes it repeat another release is.
  assert.equal(repeatOf({ ...twin, title: 'Other' }, log)?.release.id, 'z');
  assert.equal(repeatOf({ artist: 'Mira Vale', title: 'slow weather', kind: 'album' }, log)?.release.id, 'a');
});

// ---- Listened again ----

test('the days a release was listened to again are kept in order, each once', () => {
  assert.deepEqual(withAgain(['2026-03-02'], '2026-01-15'), ['2026-01-15', '2026-03-02']);
  assert.deepEqual(withAgain(['2026-03-02'], '2026-03-02'), ['2026-03-02']);
  assert.deepEqual(withAgain(undefined, 'soon'), []);
  assert.deepEqual(withoutAgain(['2026-01-15', '2026-03-02'], '2026-01-15'), ['2026-03-02']);
  assert.deepEqual(clean(one({ again: ['2026-03-02', '2026-01-15', '2026-03-02'] }), []).again, ['2026-01-15', '2026-03-02']);
  assert.ok(!('again' in clean(one({ again: [] }), [])));
  assert.ok(!('again' in clean(one(), [])));
  assert.match(whyNot(one({ again: ['yesterday'] }))!, /listened to again/);
  assert.equal(heardAgain(one()), null);
  assert.equal(heardAgain(one({ again: ['2026-03-02', '2026-01-15'] })), '3 times, last in March 2026');
  // Visitors see them.
  assert.deepEqual(forVisitors({ releases: [one({ again: ['2026-03-02'] })], tops: {} }).releases[0].again, ['2026-03-02']);
});

// ---- The log in numbers ----

test('the log is counted by year, month, genre, kind, rating and artist', () => {
  const stats = statsOf([
    one({ id: 'a', rating: 8.5, rated: '2025-11-03', year: 1999, genres: ['Ambient', 'Jazz'], heart: true, again: ['2026-01-01', '2026-02-01'] }),
    one({ id: 'b', rating: 8.9, rated: '2026-01-20', year: 2026, genres: ['Jazz'], kind: 'ep' }),
    one({ id: 'c', rating: 10, rated: '2026-01-21', year: 2026, genres: ['Rock'], artist: 'Other' }),
    one({ id: 'd', rating: null, rated: '2026-01-22', year: 2026, genres: ['Rock'], kind: 'single' }),
  ]);
  assert.equal(stats.total, 4); assert.equal(stats.rated, 3); assert.equal(stats.waiting, 1); assert.equal(stats.hearts, 1);
  assert.equal(stats.average, 9.13);
  assert.equal(stats.again, 1); assert.equal(stats.listens, 2);
  assert.deepEqual(stats.addedByYear, [{ name: '2025', count: 1 }, { name: '2026', count: 3 }]);
  assert.deepEqual(stats.addedByMonth, [{ name: '2025-11', count: 1 }, { name: '2025-12', count: 0 }, { name: '2026-01', count: 3 }]);
  assert.deepEqual(stats.outByYear, [{ name: '1999', count: 1 }, { name: '2026', count: 3 }]);
  assert.deepEqual(stats.byGenre, [{ name: 'Jazz', count: 2 }, { name: 'Rock', count: 2 }, { name: 'Ambient', count: 1 }]);
  assert.deepEqual(stats.byKind.map((k) => k.count), [2, 1, 1, 0]);
  assert.equal(stats.ratings.length, 21);
  assert.deepEqual(stats.ratings.filter((r) => r.count), [{ name: '8.5', count: 2 }, { name: '10.0', count: 1 }]);
  assert.deepEqual(stats.artists, [{ name: 'Mira Vale', count: 3 }]);
  const none = statsOf([]);
  assert.equal(none.average, null); assert.deepEqual(none.addedByMonth, []);
});

// ---- Safety copies ----

test('a safety copy is named after its moment, and says when it was made', () => {
  const name = copyName(new Date(2026, 2, 9, 21, 4, 55, 7));
  assert.equal(name, 'listening-log-2026-03-09T21-04-55-007.json');
  assert.equal(copyWhen(name), '9 Mar 2026, 21:04:55');
});

test('old safety copies are thinned out, and the newest always stays', () => {
  const at = (day: string, time = '10-00-00-000') => `listening-log-${day}T${time}.json`, now = new Date(2026, 5, 30, 12);
  const names = [
    at('2025-12-03'), at('2025-12-28'),                                  // long ago: the last of the month stays
    at('2026-01-10', '09-00-00-000'), at('2026-01-10', '18-00-00-000'),  // long ago too
    at('2026-05-20', '09-00-00-000'), at('2026-05-20', '18-00-00-000'), at('2026-05-21'), // within 60 days: the last of each day
    at('2026-06-28', '09-00-00-000'), at('2026-06-28', '18-00-00-000'), at('2026-06-29'), at('2026-06-30', '08-00-00-000'), // the last two days: all of them
    'notes.txt', 'listening-log.json',
  ];
  assert.deepEqual(copiesToRemove(names, now).sort(), [at('2025-12-03'), at('2026-01-10', '09-00-00-000'), at('2026-05-20', '09-00-00-000')].sort());
  // The newest stays even when it is old, and what is left after thinning is left alone the next time.
  assert.deepEqual(copiesToRemove([at('2024-01-01', '09-00-00-000'), at('2024-01-01', '10-00-00-000')], now), [at('2024-01-01', '09-00-00-000')]);
  const left = names.filter((n) => !copiesToRemove(names, now).includes(n));
  assert.deepEqual(copiesToRemove(left, now), []);
  assert.deepEqual(copiesToRemove([], now), []);
});

test('a save that would lose much of the log is seen as a mistake', () => {
  const many = (n: number, rating: number | null = 7): Log => ({ releases: Array.from({ length: n }, (_, i) => one({ id: `r${i}`, rating })), tops: {} });
  const full = many(20);
  assert.equal(tooMuchLost(full, full), null);
  assert.equal(tooMuchLost(full, { ...full, releases: full.releases.slice(0, 16) }), null);      // a fifth exactly
  assert.match(tooMuchLost(full, { ...full, releases: full.releases.slice(0, 15) })!, /5 of the 20 releases/);
  assert.match(tooMuchLost(full, EMPTY_LOG)!, /20 of the 20 releases/);
  assert.match(tooMuchLost(full, many(20, null))!, /every rating/);
  assert.match(tooMuchLost(full, { ...full, releases: full.releases.map((r, i) => (i < 6 ? { ...r, rating: null } : r)) })!, /6 of the 20 ratings/);
  assert.equal(tooMuchLost(full, { ...full, releases: full.releases.map((r, i) => (i < 3 ? { ...r, rating: null } : r)) }), null);
  // Growing, and changing a small log, are never stopped.
  assert.equal(tooMuchLost(full, many(40)), null);
  assert.equal(tooMuchLost(many(4), many(3)), null);
  assert.equal(tooMuchLost(EMPTY_LOG, full), null);
  // The top lists are made by hand: a save that leaves none of them is stopped, a shorter list is not.
  const ids = full.releases.map((r) => r.id), listed: Log = { ...full, tops: { '2026': { albums: ids.slice(0, 6), singles: [] } } };
  assert.match(tooMuchLost(listed, full)!, /every top list in Heard \(6 places\)/);
  assert.equal(tooMuchLost(listed, { ...full, tops: { '2026': { albums: ids.slice(0, 1), singles: [] } } }), null);
  assert.equal(tooMuchLost({ ...full, tops: { '2026': { albums: ids.slice(0, 2), singles: [] } } }, full), null);
});

test('what is different between two states of the log is counted', () => {
  const before: Log = { releases: [one({ id: 'a' }), one({ id: 'b' }), one({ id: 'c' })], tops: {} };
  const after: Log = { releases: [one({ id: 'a', rating: 2 }), one({ id: 'b', thoughts: 'More' }), one({ id: 'd' }), one({ id: 'e' })], tops: {} };
  assert.deepEqual(difference(before, after), { added: 2, removed: 1, ratings: 1, other: 1 });
  assert.equal(differenceWords(difference(before, after)), '2 releases came back, 1 release went out, 1 rating changed, 1 release changed in another way');
  assert.equal(differenceWords(difference(before, before)), 'The releases are the same as before');
});
