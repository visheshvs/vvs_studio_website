import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bookItems, changedFiles, contentItems, differing, gitItems, inOrder, lines, musicItems, roomItems, summary, wallItems } from './designerWaiting.ts';
import type { Frame } from './galleryWall.ts';
import type { Track } from './musicTracks.ts';

const ids = (items: { id: string }[]) => items.map((i) => i.id);
const book = (slug: string, site: 'live' | 'waiting-for-push' | 'removal-waiting-for-push' | 'not-on-site', unpublishedChanges = false, hasDraft = true) => ({ slug, title: slug, site, unpublishedChanges, hasDraft });

test('a live photobook with nothing changed is not waiting', () => {
  assert.deepEqual(bookItems([book('a', 'live')]), []);
});

test('photobooks: draft changes, a first draft, and the two waits for a push', () => {
  const items = bookItems([book('a', 'live', true), book('b', 'not-on-site'), book('c', 'waiting-for-push'), book('d', 'removal-waiting-for-push', false, false)]);
  assert.deepEqual(ids(items), ['book-draft-a', 'book-new-b', 'book-push-c', 'book-gone-d']);
  assert.deepEqual(items.map((i) => i.step), ['publish', 'publish', 'push', 'push']);
  assert.equal(items[0].href, '/designer/a');
});

const frame = (id: string, photo?: { up?: boolean }): Frame => ({ id, shape: '1:1', x: 0, y: 0, width: 20, mat: null, color: 'black', photo: photo && { file: `${id}.jpg`, small: `${id}-s.jpg`, original: `${id}.jpg`, width: 1, height: 1, at: [0.5, 0.5], ...photo } });

test('the wall: photos without "up" wait, empty frames and uploaded ones do not', () => {
  assert.deepEqual(wallItems({ frames: [frame('a'), frame('b', { up: true })] }), []);
  const [item] = wallItems({ frames: [frame('a', {}), frame('b', { up: true }), frame('c', {})] });
  assert.equal(item.text, 'Gallery wall: 2 photos are not uploaded yet');
  assert.deepEqual(ids(wallItems({ frames: [], remove: ['x.jpg'] })), ['wall-remove']);
  assert.deepEqual(wallItems({ frames: [], remove: [] }), []);
});

test('the room: a new photo, a changed one, an emptied place and a moved point', () => {
  const slots = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, name: id.toUpperCase() }));
  const p = (file: string, at: [number, number] = [0.5, 0.5]) => ({ file, original: file, at });
  const items = roomItems({ a: p('1.jpg'), b: p('2.jpg'), d: p('4.jpg', [0.2, 0.5]), e: p('5.jpg') }, { b: p('old.jpg'), c: p('3.jpg'), d: p('4.jpg'), e: p('5.jpg') }, slots);
  assert.deepEqual(ids(items), ['room-a', 'room-b', 'room-c', 'room-d']);
  assert.match(items[2].text, /“C” was emptied/);
  assert.equal(items[0].href, '/designer/pictures#a');
  // Anything else the place holds counts too, in whatever order it was written.
  assert.deepEqual(ids(roomItems({ a: { ...p('1.jpg'), more: [p('2.jpg')] } as never }, { a: p('1.jpg') }, slots)), ['room-a']);
  assert.deepEqual(roomItems({ a: { at: [0.5, 0.5], original: '1.jpg', file: '1.jpg' } }, { a: p('1.jpg') }, slots), []);
  // A photo kept for a place the room no longer has is nobody's business.
  assert.deepEqual(roomItems({ gone: p('9.jpg') }, {}, slots), []);
});

const track = (file: string, more: Partial<Track> = {}): Track => ({ file, title: file, note: '', size: 1, ...more });

test('music: recordings not uploaded, removed, changed, and a new order', () => {
  assert.deepEqual(musicItems([track('a.mp3')], [track('a.mp3')]), []);
  assert.deepEqual(ids(musicItems([track('a.mp3'), track('b.mp3')], [track('a.mp3'), track('c.mp3')])), ['music-upload', 'music-remove']);
  assert.deepEqual(ids(musicItems([track('a.mp3', { title: 'New name' })], [track('a.mp3')])), ['music-details']);
  assert.deepEqual(ids(musicItems([track('b.mp3'), track('a.mp3')], [track('a.mp3'), track('b.mp3')])), ['music-order']);
  // A recording hidden from the site is not uploaded, so it never waits; one that was online waits to come off.
  assert.deepEqual(musicItems([track('a.mp3'), track('b.mp3', { hidden: true })], [track('a.mp3')]), []);
  assert.deepEqual(ids(musicItems([track('a.mp3', { hidden: true })], [track('a.mp3')])), ['music-remove']);
  // Whatever the music page calls changed counts here too (how loud it plays, say).
  assert.deepEqual(ids(musicItems([track('a.mp3', { loudness: -12 })], [track('a.mp3')])), ['music-details']);
});

test('content files are named in words, and only the known ones', () => {
  const items = contentItems(['content/listening-log.json', 'content/photobooks/a.json', 'content/journal/x.mdx']);
  assert.deepEqual(items.map((i) => i.text), ['Heard: your log has changes that are not live yet']);
  assert.equal(items[0].href, '/designer/log');
});

test('reading git status', () => {
  const status = changedFiles(' M lib/a.ts\n?? content/gallery-wall.json\nR  old.ts -> content/new.json\n?? "with space.txt"\n');
  assert.deepEqual(status, [{ file: 'lib/a.ts', untracked: false }, { file: 'content/gallery-wall.json', untracked: true }, { file: 'content/new.json', untracked: false }, { file: 'with space.txt', untracked: true }]);
  assert.deepEqual(changedFiles(''), []);
  assert.deepEqual(differing(['content/listening-log.json'], status), ['content/listening-log.json', 'content/gallery-wall.json']);
  assert.deepEqual(lines('one\n\n two \n'), ['one', 'two']);
});

test('commits and uncommitted files', () => {
  assert.deepEqual(gitItems([], 0, 0), []);
  const [ahead, dirty] = gitItems(['First', 'Second'], 5, 1);
  assert.equal(ahead.text, '5 commits are on this Mac but not on the live site’s code yet');
  assert.deepEqual(ahead.more, ['First', 'Second', 'and 3 more']);
  assert.equal(dirty.text, '1 file is changed or new, and not committed yet');
});

test('what the owner can do here comes first', () => {
  const items = inOrder([...gitItems(['x'], 1, 0), ...wallItems({ frames: [frame('a', {})] }), ...bookItems([book('a', 'live', true)])]);
  assert.deepEqual(items.map((i) => i.step), ['publish', 'upload', 'push']);
  assert.equal(summary(0), 'Nothing is waiting: everything here is live.');
  assert.equal(summary(1), '1 thing is waiting to go live');
});
