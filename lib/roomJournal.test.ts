import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { latelyList, markdownToBlocks, pickNotebookEntry, shortDate, type EntryLike } from './roomJournal.ts';

const entry = (slug: string, date: string, content: string, externalLink?: string): EntryLike => ({ slug, title: slug, date, content, externalLink });

test('the notebook shows the newest entry with its own text', () => {
  const picked = pickNotebookEntry([
    entry('old', '2024-11-28', 'Older words.'),
    entry('mine', '2024-12-01', 'My own words.'),
    entry('substack', '2026-07-15', '', 'https://example.substack.com/p/a'),
  ]);
  assert.equal(picked?.slug, 'mine');
});

test('an entry that links out is never picked, even with template text in it', () => {
  const picked = pickNotebookEntry([
    entry('template', '2026-02-10', 'This content will not be displayed.\n\n## How to Use This Template', 'https://example.substack.com/p/b'),
    entry('mine', '2024-12-01', 'My own words.'),
  ]);
  assert.equal(picked?.slug, 'mine');
});

test('an entry with an empty body is never picked', () => {
  assert.equal(pickNotebookEntry([entry('blank', '2027-01-01', '  \n\n'), entry('mine', '2024-12-01', 'Words.')])?.slug, 'mine');
  assert.equal(pickNotebookEntry([entry('blank', '2027-01-01', '')]), null);
  assert.equal(pickNotebookEntry([]), null);
});

// The real files, read the simple way: the part between the first two --- lines is the head.
function readEntries(): EntryLike[] {
  const folder = path.join(process.cwd(), 'content/journal');
  return fs.readdirSync(folder).filter((name) => name.endsWith('.mdx')).map((name) => {
    const text = fs.readFileSync(path.join(folder, name), 'utf8');
    const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text);
    assert.ok(match, name);
    const field = (key: string) => new RegExp('^' + key + ':\\s*"?(.*?)"?\\s*$', 'm').exec(match[1])?.[1];
    return { slug: name.replace(/\.mdx$/, ''), title: field('title'), date: field('date') ?? '', externalLink: field('externalLink'), content: match[2] };
  });
}

test('with the journal as it is today, the notebook shows In the Margins', () => {
  const entries = readEntries();
  assert.ok(entries.length >= 10);
  const picked = pickNotebookEntry(entries);
  assert.equal(picked?.slug, 'in-the-margins');
  assert.equal(picked?.title, 'In the Margins');
  assert.notEqual(picked?.slug, 'on-beginnings-substack');
  const blocks = markdownToBlocks(picked!.content);
  assert.ok(blocks.length > 5);
  assert.doesNotMatch(JSON.stringify(blocks), /How to Use This Template/);
});

test('markdown becomes the blocks the notebook draws', () => {
  const blocks = markdownToBlocks('First line\nof a paragraph.\n\n## A Heading\n\nThat is **bold** and [a link](https://example.com).\n\nPermission to:\n- Be wrong\n- Be weird\n\nLast.');
  assert.deepEqual(blocks, [
    { p: 'First line of a paragraph.' },
    { h: 'A Heading' },
    { p: 'That is bold and a link.' },
    { p: 'Permission to:' },
    { list: ['Be wrong', 'Be weird'] },
    { p: 'Last.' },
  ]);
  assert.deepEqual(markdownToBlocks(''), []);
});

test('quotes are curled as on a printed page', () => {
  assert.deepEqual(markdownToBlocks('the "real" work you\'re doing'), [{ p: 'the \u201creal\u201d work you\u2019re doing' }]);
});

test('short dates', () => {
  assert.equal(shortDate('2026-07-15'), '15 Jul 2026');
  assert.equal(shortDate('2024-12-01'), '1 Dec 2024');
  assert.equal(shortDate('sometime'), 'sometime');
});

test('the list beside the entry: newest first, Substack entries link out, the rest link here', () => {
  const list = latelyList([
    entry('a', '2026-03-02', '', 'https://example.substack.com/p/a'),
    entry('b', '2026-07-15', '', 'https://example.substack.com/p/b'),
    entry('c', '2024-11-28', 'Words.'),
    entry('shown', '2024-12-01', 'Words.'),
  ], 7, 'shown');
  assert.deepEqual(list, [
    { date: '15 Jul 2026', title: 'b', href: 'https://example.substack.com/p/b', external: true },
    { date: '2 Mar 2026', title: 'a', href: 'https://example.substack.com/p/a', external: true },
    { date: '28 Nov 2024', title: 'c', href: '/journal/c', external: false },
  ]);
  assert.equal(latelyList(readEntries(), 7).length, 7);
  assert.equal(latelyList(readEntries(), 7)[0].title, 'agency');
});
