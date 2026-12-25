import assert from 'node:assert/strict';
import { test } from 'node:test';
import { audioType, isTrackFile, rangeOf, trackFile, whyNot } from './musicTracks.ts';

test('only what every browser plays is taken, and nothing too large for one upload', () => {
  assert.equal(whyNot('Mix 1.MP3', 80e6), null);
  assert.equal(audioType('mix.m4a'), 'audio/mp4');
  assert.match(whyNot('mix.wav', 1000)!, /MP3/);
  assert.match(whyNot('constructor', 1000)!, /MP3/);
  assert.match(whyNot('mix.mp3', 400 * 1024 * 1024)!, /Larger/);
});

test('a file gets a safe address, new each time', () => {
  assert.equal(trackFile('Global Funk: Test Mix 1.mp3', 'k3x'), 'global-funk-test-mix-1-k3x.mp3');
  assert.equal(trackFile('夜.M4A', 'k3x'), 'k3x.m4a');
  assert.ok(isTrackFile(trackFile('../../secret.mp3', 'k3x')));
  assert.ok(!isTrackFile('../secret.mp3') && !isTrackFile('tracks.json'));
});

test('a player can ask for a part of a file', () => {
  assert.deepEqual(rangeOf('bytes=0-', 100), [0, 99]);
  assert.deepEqual(rangeOf('bytes=10-19', 100), [10, 19]);
  assert.deepEqual(rangeOf('bytes=90-500', 100), [90, 99]);
  assert.deepEqual(rangeOf('bytes=-20', 100), [80, 99]);
  assert.equal(rangeOf(null, 100), null);
  assert.equal(rangeOf('bytes=200-', 100), null);
});
