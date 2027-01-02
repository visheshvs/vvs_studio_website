import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import type { Track } from './musicTracks.ts';

// The store works in a folder of its own here, with a copy of the site's real list: the real
// files are only ever read.
let root = '', siteText = '', store: typeof import('./musicStore.ts');
const real = new URL('../content/music-tracks.json', import.meta.url);
const list = () => path.join(root, 'studio-music', 'tracks.json'), site = () => path.join(root, 'content', 'music-tracks.json');
const kept = async (file: string) => fs.readFile(file, 'utf8').catch(() => null);

before(async () => {
  root = await fs.mkdtemp(path.join(tmpdir(), 'music-store-test-'));
  await fs.mkdir(path.join(root, 'content'));
  await fs.copyFile(real, site());
  process.env.STUDIO_MUSIC_ROOT = root;
  store = await import('./musicStore.ts');
});
after(() => fs.rm(root, { recursive: true, force: true }));

test('the list as it is today loads unchanged, and reading writes nothing', async () => {
  const written = await fs.readFile(real, 'utf8'), tracks = JSON.parse(written) as Track[];
  assert.deepEqual(await store.readTracks(), tracks);
  assert.deepEqual((await store.getTracks()).map((t) => t.file), tracks.filter((t) => !t.hidden).map((t) => t.file));
  assert.equal(await kept(site()), written);
  assert.equal(await kept(list()), null); // no list was made on the Mac by looking
});

test('a loudness, a tracklist and hiding are added to a record and take nothing away', async () => {
  // The copy starts without any measurement, whatever the real list holds by now.
  siteText = JSON.stringify((JSON.parse(await fs.readFile(real, 'utf8')) as Track[]).map(({ loudness: _l, down: _d, ...rest }) => rest), null, 2);
  await fs.writeFile(site(), siteText);
  const start = await store.readTracks(), [first, second] = start;
  await store.setLoudness(first.file, -9.04);
  let now = await store.setLoudness(second.file, -12.5);
  assert.deepEqual([now[0].loudness, now[0].down, now[1].loudness, now[1].down], [-9, 3.5, -12.5, undefined]);
  now = await store.nameTrack({ file: first.file, title: first.title, artist: first.artist ?? '', note: first.note, link: first.link ?? '', set: !!first.set, tracklist: '0:00 A - B\n3:10 C' });
  assert.deepEqual(now[0].tracklist, [{ at: 0, artist: 'A', title: 'B' }, { at: 190, title: 'C' }]);
  // Saved again without a tracklist in the request, it keeps the one it has.
  now = await store.nameTrack({ file: first.file, title: first.title, artist: first.artist ?? '', note: first.note, link: first.link ?? '', set: !!first.set });
  assert.equal(now[0].tracklist?.length, 2);
  await assert.rejects(store.nameTrack({ file: first.file, title: 'x', artist: '', note: '', link: '', set: false, tracklist: 'no time here' }), /Nothing was saved/);
  await assert.rejects(store.setLoudness(first.file, Number.NaN), /not a loudness/);
  await assert.rejects(store.hideTrack('nothing.mp3', true), /not on the list/);
  now = await store.hideTrack(second.file, true);
  assert.equal(now[1].hidden, true);
  assert.equal(now[0].down, undefined); // the quiet one is hidden, so the other plays as it is
  assert.equal((await store.readTracks()).length, start.length); // still on the list on this Mac
  now = await store.hideTrack(second.file, false);
  assert.ok(!('hidden' in JSON.parse((await kept(list()))!)[1]));
  // Everything a record said before is still there, word for word.
  for (const [i, t] of start.entries()) for (const [key, value] of Object.entries(t)) assert.deepEqual((now[i] as Record<string, unknown>)[key], value, `${t.file}: ${key}`);
  assert.equal(await kept(site()), siteText); // and the site's list was not touched
});

test('an upload is refused where Cloudflare is not set up, and changes nothing', async (t) => {
  const { r2Ready } = await import('./photobook/r2.ts');
  if (r2Ready()) return t.skip('this Mac has Cloudflare keys: nothing is uploaded from a test');
  await assert.rejects(store.publishTracks(), /Cloudflare is not set up/);
  assert.equal(await kept(site()), siteText);
});
