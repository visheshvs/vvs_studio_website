import assert from 'node:assert/strict';
import { test } from 'node:test';
import { audioType, fromName, inOrder, isArtFile, isLink, isOtherPlayer, isTrackFile, linkWords, rangeOf, trackFile, whyNot, withTrack, type Track } from './musicTracks.ts';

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
