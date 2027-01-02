import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { audioType, clock, fromName, inOrder, isArtFile, isFarQuieter, isLink, isOtherPlayer, isTrackFile, levelled, levelOf, lineAt, linkWords, rangeOf, readTracklist, shownOnSite, siteState, trackFile, tracklistText, uploadPlan, volumeFor, whyNot, withTrack, type Track } from './musicTracks.ts';

test('only what every browser plays is taken, and nothing too large for one upload', () => {
  assert.equal(whyNot('Mix 1.MP3', 80e6), null);
  assert.equal(audioType('mix.m4a'), 'audio/mp4');
  assert.equal(whyNot('mix.WAV', 800e6), null); // it is converted on the way in
  assert.match(whyNot('mix.wav', 2000 * 1024 * 1024)!, /Larger/);
  assert.equal(audioType('mix.wav'), null);
  assert.match(whyNot('mix.aiff', 1000)!, /MP3/);
  assert.match(whyNot('constructor', 1000)!, /MP3/);
  assert.match(whyNot('mix.mp3', 400 * 1024 * 1024)!, /Larger/);
});

test('a file gets a safe address, new each time', () => {
  assert.equal(trackFile('Global Funk: Test Mix 1.mp3', 'k3x'), 'global-funk-test-mix-1-k3x.mp3');
  assert.equal(trackFile('夜.M4A', 'k3x'), 'k3x.m4a');
  assert.ok(isTrackFile(trackFile('../../secret.mp3', 'k3x')));
  assert.ok(!isTrackFile('../secret.mp3') && !isTrackFile('tracks.json'));
});

test('a file name can say what the file does not', () => {
  assert.deepEqual(fromName('Jing Ru & Radhika - Sketches.23 - 02 Red Waterfall.wav'), { artist: 'Jing Ru & Radhika', album: 'Sketches.23', number: 2, title: 'Red Waterfall' });
  assert.deepEqual(fromName('Global Funk: Mix 1.wav'), { title: 'Global Funk: Mix 1' });
});

test('a player can ask for a part of a file', () => {
  assert.deepEqual(rangeOf('bytes=0-', 100), [0, 99]);
  assert.deepEqual(rangeOf('bytes=10-19', 100), [10, 19]);
  assert.deepEqual(rangeOf('bytes=90-500', 100), [90, 99]);
  assert.deepEqual(rangeOf('bytes=-20', 100), [80, 99]);
  assert.equal(rangeOf(null, 100), null);
  assert.equal(rangeOf('bytes=200-', 100), null);
});

test('an album stays together in its own order, and shares its link and artwork', () => {
  const track = (file: string, more: Partial<Track> = {}): Track => ({ file, title: file, note: '', size: 1, ...more });
  let list = [track('mix')];
  list = withTrack(list, track('b', { album: 'Sketches.23', number: 2, art: 'cover.jpg' }));
  list = withTrack(list, track('a', { album: 'sketches 23', number: 1 }));
  list = withTrack(list, track('new'));
  assert.deepEqual(list.map((t) => t.file), ['mix', 'a', 'b', 'new']);
  assert.equal(list[1].art, 'cover.jpg');
  assert.equal(list[1].link, 'https://jingru.bandcamp.com/album/sketches-23');
  assert.equal(list[3].link, undefined);
});

test('the order chosen by hand, which never loses a record', () => {
  const list = ['a', 'b', 'c'].map((file): Track => ({ file, title: file, note: '', size: 1 }));
  assert.deepEqual(inOrder(list, ['c', 'a', 'b']).map((t) => t.file), ['c', 'a', 'b']);
  assert.deepEqual(inOrder(list, ['b', 'gone']).map((t) => t.file), ['b', 'a', 'c']);
});

test('links and artwork', () => {
  assert.equal(linkWords('https://jingru.bandcamp.com/album/x'), 'Listen on Bandcamp');
  assert.equal(linkWords('https://notbandcamp.com/'), 'More about this music');
  assert.ok(isLink('https://a.b/c') && !isLink('javascript:alert(1)') && !isLink('/music'));
  assert.ok(isArtFile('art-k3x.jpg') && !isArtFile('../a.jpg') && !isArtFile('a.svg'));
});

test('a player from another site, which the music makes way for', () => {
  assert.ok(isOtherPlayer('https://open.spotify.com/embed/album/x') && isOtherPlayer('https://w.soundcloud.com/player/?url=x') && isOtherPlayer('https://www.youtube-nocookie.com/embed/x'));
  assert.ok(!isOtherPlayer('https://visheshvsingh.substack.com/embed') && !isOtherPlayer('https://notspotify.com/') && !isOtherPlayer(''));
});

const record = (file: string, more: Partial<Track> = {}): Track => ({ file, title: file, note: '', size: 1, ...more });

test('records are turned down to the quietest one, and never by more than 12 dB', () => {
  const list = levelled([record('loud', { loudness: -8 }), record('soft', { loudness: -14.5 }), record('unmeasured')]);
  assert.deepEqual(list.map((t) => t.down), [6.5, undefined, undefined]);
  assert.ok(!('down' in list[1]) && !('down' in list[2])); // nothing is written where nothing is turned
  // One far quieter than the rest does not pull the others down to it, and it is pointed out.
  const far = levelled([record('loud', { loudness: -8 }), record('mid', { loudness: -12 }), record('edge', { loudness: -20 }), record('faint', { loudness: -30 })]);
  assert.deepEqual(far.map((t) => t.down), [12, 8, undefined, undefined]);
  assert.equal(levelOf(far), -20);
  assert.deepEqual(levelled([record('loud', { loudness: -8 }), record('faint', { loudness: -30 })]).map((t) => t.down), [undefined, undefined]);
  assert.ok(isFarQuieter(far[3], far) && !isFarQuieter(far[2], far) && !isFarQuieter(far[1], far) && !isFarQuieter(record('x'), far));
  // A hidden one is not on the site, so it does not set the level; it is still turned down to it.
  const hidden = levelled([record('a', { loudness: -10 }), record('b', { loudness: -9 }), record('quiet', { loudness: -16, hidden: true })]);
  assert.deepEqual(hidden.map((t) => t.down), [undefined, 1, undefined]);
  // A level that moved takes the old number away again.
  assert.deepEqual(levelled([record('a', { loudness: -10, down: 4 })]).map((t) => t.down), [undefined]);
});

test('a list without measurements stays exactly as it is', () => {
  const kept = JSON.parse(readFileSync(new URL('../content/music-tracks.json', import.meta.url), 'utf8')) as Track[];
  const unmeasured = kept.map(({ loudness: _l, down: _d, ...t }) => t); // eslint-disable-line @typescript-eslint/no-unused-vars
  assert.deepEqual(levelled(unmeasured), unmeasured);
  assert.equal(JSON.stringify(levelled(unmeasured)), JSON.stringify(unmeasured));
  assert.equal(levelOf(unmeasured), null);
});

test('how far a player is turned down', () => {
  assert.equal(volumeFor(undefined), 1);
  assert.equal(volumeFor(0), 1);
  assert.equal(volumeFor(-3), 1); // never louder than the recording
  assert.ok(Math.abs(volumeFor(6) - 0.501) < 0.001 && Math.abs(volumeFor(20) - volumeFor(12)) < 1e-9);
});

test('a tracklist is read from typed lines', () => {
  const { lines, problems } = readTracklist('0:00 Fela Kuti - Water No Get Enemy\n\n 4:05  Intro \n[12:40] William Onyeabor – Fantastic Man\n4. 59:59 - A - B - C\n1:02:30 Last one\r\n');
  assert.deepEqual(problems, []);
  assert.deepEqual(lines, [
    { at: 0, artist: 'Fela Kuti', title: 'Water No Get Enemy' }, { at: 245, title: 'Intro' }, { at: 760, artist: 'William Onyeabor', title: 'Fantastic Man' },
    { at: 3599, artist: 'A', title: 'B - C' }, { at: 3750, title: 'Last one' },
  ]);
  assert.deepEqual(readTracklist(''), { lines: [], problems: [] });
  assert.deepEqual(readTracklist('75:10 Past the hour in minutes').lines, [{ at: 4510, title: 'Past the hour in minutes' }]);
  assert.deepEqual(readTracklist('3:10 Half-time (live)').lines, [{ at: 190, title: 'Half-time (live)' }]); // a dash inside a word is not a divider
});

test('mistakes in a tracklist are said plainly', () => {
  const problems = (text: string) => readTracklist(text).problems;
  assert.match(problems('0:00 A\nJust a title')[0], /^Line 2 does not begin with a time/);
  assert.match(problems('0:00 A\n5:00 B\n4:00 C')[0], /^Line 3 \(4:00\) is not later than the line before it \(5:00\)/);
  assert.match(problems('0:00 A\n0:00 B')[0], /not later/);
  assert.match(problems('1:75 A')[0], /^Line 1: 1:75 is not a time/);
  assert.match(problems('1:61:00 A')[0], /not a time/);
  assert.match(problems('12:40')[0], /^Line 1 has a time and no title/);
  assert.equal(problems('0:00 A\nno time\n1:00 B\n0:30 C').length, 2);
});

test('a tracklist goes back into the box as it was typed', () => {
  const text = '0:00 Fela Kuti - Water No Get Enemy\n4:05 Intro\n1:02:30 Last one';
  assert.equal(tracklistText(readTracklist(text).lines), text);
  assert.equal(tracklistText(undefined), '');
  assert.equal(clock(3750), '1:02:30');
});

test('which line of a tracklist is playing', () => {
  const lines = readTracklist('0:30 A\n4:05 B\n1:02:30 C').lines;
  assert.deepEqual([0, 29.9, 30, 244, 245, 3749, 3750, 99999].map((s) => lineAt(lines, s)), [-1, -1, 0, 0, 1, 1, 2, 2]);
  assert.equal(lineAt(undefined, 10), -1);
  assert.equal(lineAt([], 10), -1);
});

test('what the site has of each record', () => {
  const site = [record('a', { artist: 'X', art: 'art-a.jpg' }), record('b')];
  assert.equal(siteState({ art: 'art-a.jpg', size: 1, note: '', title: 'a', file: 'a', artist: 'X' }, site), 'on'); // the order of the words does not matter
  assert.equal(siteState({ ...site[0], link: undefined, hidden: undefined }, site), 'on');
  assert.equal(siteState(record('a', { artist: 'Y', art: 'art-a.jpg' }), site), 'changed');
  assert.equal(siteState(record('b', { down: 3 }), site), 'changed');
  assert.equal(siteState(record('c'), site), 'new');
  assert.equal(siteState(record('a', { hidden: true }), site), 'hidden');
});

test('an upload leaves hidden records out, and takes away only what is off the list', () => {
  const site = [record('a', { art: 'art-a.jpg' }), record('b'), record('gone', { art: 'art-gone.jpg' })];
  const mac = [record('a', { art: 'art-a.jpg' }), record('b', { hidden: true }), record('c', { art: 'art-c.jpg' }), record('secret', { hidden: true })];
  const plan = uploadPlan(mac, site);
  assert.deepEqual(plan.list.map((t) => t.file), ['a', 'c']);
  assert.deepEqual(plan.send, ['c', 'art-c.jpg']);        // the hidden one that was never sent is not sent now
  assert.deepEqual(plan.remove, ['gone', 'art-gone.jpg']); // b is hidden, not off the list: its file stays
  // With nothing hidden it is what an upload always did.
  const plain = uploadPlan([record('a'), record('c')], [record('a'), record('b')]);
  assert.deepEqual([plain.list.length, plain.send, plain.remove], [2, ['c'], ['b']]);
  assert.deepEqual(shownOnSite(mac).map((t) => t.file), ['a', 'c']);
});
