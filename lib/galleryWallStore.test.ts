import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { readArrangements, saveArrangements } from './galleryWallStore.ts';

// The saved arrangements are kept in a folder of this test's own: the real files are never touched.
let root = '';
const file = () => path.join(root, 'gallery', 'arrangements.json');
before(async () => { root = await fs.mkdtemp(path.join(tmpdir(), 'wall-store-test-')); });
after(() => fs.rm(root, { recursive: true, force: true }));

const one = [{ id: 'a1', name: 'Winter', places: [{ id: 'f1', x: 10, y: 20, width: 30 }] }];

test('saved arrangements are kept and read back, and none are there before the first', async () => {
  assert.deepEqual(await readArrangements(file()), []);
  await saveArrangements(one, file());
  assert.deepEqual(await readArrangements(file()), one);
  assert.deepEqual(await fs.readdir(path.dirname(file())), ['arrangements.json']);
});

test('a file that cannot be read counts as none saved, and is put aside before it is written over', async () => {
  await fs.writeFile(file(), '{ "arrangements": [ { "id": "a1", "na');
  assert.deepEqual(await readArrangements(file()), []);
  assert.equal(await fs.readFile(file(), 'utf8'), '{ "arrangements": [ { "id": "a1", "na'); // reading writes nothing
  await saveArrangements(one, file());
  const names = await fs.readdir(path.dirname(file())), aside = names.find((name) => name.includes('unreadable'));
  assert.equal(names.length, 2);
  assert.equal(await fs.readFile(path.join(path.dirname(file()), aside!), 'utf8'), '{ "arrangements": [ { "id": "a1", "na');
  assert.deepEqual(await readArrangements(file()), one);
});
