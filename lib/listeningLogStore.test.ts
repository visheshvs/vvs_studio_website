// The log's file and its safety copies. Everything here is written in a folder of its own, made for
// the test and removed after: never in content/ or in the real folder of copies.
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, beforeEach, test } from 'node:test';
import { COPY_NAME, type Log, type Release } from './listeningLog.ts';
import { AlreadyThere, dropRelease, listCopies, NoCopy, readLog, restoreCopy, saveAll, saveRelease, TooSmall } from './listeningLogStore.ts';

const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'heard-test-'));
const file = path.join(folder, 'content', 'listening-log.json'), copies = path.join(folder, 'copies');
process.env.HEARD_LOG_FILE = file;
process.env.HEARD_COPIES = copies;
after(() => fs.rm(folder, { recursive: true, force: true }));

const one = (n: number, over: Partial<Release> = {}): Release => ({ id: `r${n}`, artist: `Artist ${n}`, title: `Title ${n}`, kind: 'album', year: 2026, genres: ['Jazz'], rating: 7, rated: '2026-12-01', links: {}, ...over });
const logOf = (n: number): Log => ({ releases: Array.from({ length: n }, (_, i) => one(i)), tops: {} });
const put = async (log: Log) => { await fs.mkdir(path.dirname(file), { recursive: true }); await fs.writeFile(file, JSON.stringify(log, null, 2) + '\n'); };
const text = () => fs.readFile(file, 'utf8');
const copyNames = async () => (await fs.readdir(copies).catch(() => [] as string[])).filter((n) => COPY_NAME.test(n)).sort();

beforeEach(async () => { await fs.rm(path.join(folder, 'content'), { recursive: true, force: true }); await fs.rm(copies, { recursive: true, force: true }); process.env.HEARD_COPIES = copies; });

test('the file as it stood is copied before every save', async () => {
  await put(logOf(3));
  const first = await text();
  await saveRelease(one(0, { rating: 9 }));
  assert.deepEqual(await copyNames().then((n) => n.length), 1);
  assert.equal(await fs.readFile(path.join(copies, (await copyNames())[0]), 'utf8'), first);
  assert.equal((await readLog()).releases.find((r) => r.id === 'r0')?.rating, 9);
  const second = await text();
  await saveAll([one(1, { rating: 2 }), one(2, { rating: 3 })]);
  await dropRelease('r2');
  const names = await copyNames();
  assert.equal(names.length, 3);
  assert.equal(await fs.readFile(path.join(copies, names[1]), 'utf8'), second);
  assert.equal((await readLog()).releases.length, 2);
});

test('saving what the file says already writes nothing and makes no copy', async () => {
  await put(logOf(3));
  const before = await text(), stamp = (await fs.stat(file)).mtimeMs;
  await saveAll([]);
  await saveRelease(one(1));
  assert.equal(await text(), before);
  assert.equal((await fs.stat(file)).mtimeMs, stamp);
  assert.deepEqual(await copyNames(), []);
});

test('the very first save needs no copy, since there is nothing to copy', async () => {
  await saveRelease(one(0));
  assert.equal((await readLog()).releases.length, 1);
  assert.deepEqual(await copyNames(), []);
});

test('when the copy cannot be made, nothing is saved', async () => {
  await put(logOf(3));
  const before = await text();
  // The folder of copies is a file here, so nothing can be written into it.
  const blocked = path.join(folder, 'blocked');
  await fs.writeFile(blocked, 'not a folder');
  process.env.HEARD_COPIES = blocked;
  await assert.rejects(saveRelease(one(0, { rating: 1 })), (error) => error instanceof NoCopy && /safety copy of the log could not be made first, so nothing was changed/.test((error as Error).message));
  assert.equal(await text(), before);
});

test('a save that would empty the log is refused, unless it is meant', async () => {
  await put(logOf(20));
  const before = await text();
  // (As if a fault sent the whole log without its ratings.)
  const unrated = logOf(20).releases.map((r) => ({ ...r, rating: null }));
  await assert.rejects(saveAll(unrated), (error) => error instanceof TooSmall && /every rating/.test((error as Error).message));
  assert.equal(await text(), before);
  assert.deepEqual(await copyNames(), []);
  await saveAll(unrated, undefined, { smaller: true });
  assert.equal((await readLog()).releases.every((r) => r.rating === null), true);
  assert.equal((await copyNames()).length, 1);
});

test('a release that is there already is refused, unless it is added on purpose', async () => {
  await put(logOf(3));
  const twin = { ...one(9), id: '', artist: 'artist 1', title: 'Title 1 (Deluxe Edition)' };
  await assert.rejects(saveRelease(twin), (error) => error instanceof AlreadyThere && /Title 1 by Artist 1 is in Heard already/.test((error as Error).message));
  assert.equal((await readLog()).releases.length, 3);
  const log = await saveRelease(twin, { twice: true });
  assert.equal(log.releases.length, 4);
  // Kept on purpose, each of the two can be changed afterwards without being asked again.
  await saveRelease({ ...log.releases[0], rating: 3 });
  await saveRelease(one(1, { rating: 4 }));
  assert.equal((await readLog()).releases.length, 4);
});

test('a copy is put back exactly, after a copy of what is there', async () => {
  await put(logOf(12));
  const first = await text();
  await saveRelease(one(0, { rating: 1 }));
  await saveRelease(one(50));
  const changed = await text(), [oldest] = await copyNames();
  const listed = await listCopies();
  assert.deepEqual(listed.map((c) => [c.releases, c.rated, c.same]), [[12, 12, false], [12, 12, false]]);
  assert.equal(listed[1].name, oldest);
  const back = await restoreCopy(oldest);
  assert.equal(await text(), first);
  assert.deepEqual(back.changed, { added: 0, removed: 1, ratings: 1, other: 0 });
  const names = await copyNames();
  assert.equal(names.length, 3);
  assert.equal(await fs.readFile(path.join(copies, names[2]), 'utf8'), changed);
  assert.equal((await listCopies()).find((c) => c.name === oldest)?.same, true);
});

test('only a copy can be put back, and a much smaller one only when it is meant', async () => {
  await put(logOf(3));
  const before = await text();
  for (const name of ['../content/listening-log.json', 'listening-log.json', '/etc/hosts', 'listening-log-2026-03-09T21-04-55-007.json/../x']) await assert.rejects(restoreCopy(name), /not a safety copy/);
  await assert.rejects(restoreCopy('listening-log-2026-03-09T21-04-55-007.json'), /cannot be read, so nothing was changed/);
  await fs.mkdir(copies, { recursive: true });
  await fs.writeFile(path.join(copies, 'listening-log-2026-03-09T21-04-55-008.json'), '{ "half a fi');
  await assert.rejects(restoreCopy('listening-log-2026-03-09T21-04-55-008.json'), /cannot be read/);
  assert.equal(await text(), before);
  assert.equal((await listCopies())[0].releases, null);

  await put(logOf(20));
  const small = 'listening-log-2026-03-09T21-04-55-009.json';
  await fs.writeFile(path.join(copies, small), JSON.stringify(logOf(2), null, 2) + '\n');
  await assert.rejects(restoreCopy(small), TooSmall);
  assert.equal((await readLog()).releases.length, 20);
  assert.equal((await restoreCopy(small, { smaller: true })).log.releases.length, 2);
  assert.equal((await readLog()).releases.length, 2);
});

test('the real log loads, and saving it unchanged leaves every byte as it was', async () => {
  // A copy of the real file is read here; the real one is only ever read.
  const real = await fs.readFile(path.join(process.cwd(), 'content', 'listening-log.json'), 'utf8').catch(() => null);
  if (real === null) return;
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, real);
  const log = await readLog();
  await saveAll([]);
  assert.equal(await text(), real);
  // Every release saved again as it is: nothing in the file changes either.
  await saveAll(log.releases, log.tops);
  assert.equal(await text(), real);
  assert.deepEqual(await copyNames(), []);
});
