import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { journalList, latelyList, noPush, onePage, pagePush, SUBSTACK_URL, shortDate, type EntryLike } from './roomJournal.ts';

const entry = (slug: string, date: string, content: string, externalLink?: string): EntryLike => ({ slug, title: slug, date, content, externalLink });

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
  assert.equal(latelyList(readEntries(), 7)[0].date, shortDate(readEntries().map((e) => e.date).sort().pop()!)); // the newest there is
});

test('the notebook lists every entry, newest first, and says which ones live elsewhere', () => {
  const list = journalList([
    { slug: 'old', title: "It's old", date: '2024-01-02', content: 'x' },
    { slug: 'new', title: 'New', date: '2026-03-04', externalLink: SUBSTACK_URL + '/p/new', content: '' },
    { slug: 'no-title', date: '2025-05-06', content: 'x' },
  ]);
  assert.deepEqual(list.map((e) => e.slug), ['new', 'no-title', 'old']);
  assert.deepEqual(list.map((e) => e.external), [true, false, false]);
  assert.deepEqual(list.map((e) => e.href), [SUBSTACK_URL + '/p/new', '/journal/no-title', '/journal/old']);
  assert.deepEqual(list[0], { slug: 'new', date: '4 Mar 2026', title: 'New', href: SUBSTACK_URL + '/p/new', external: true });
  assert.equal(list[1].title, 'no-title');
});

test('with the journal as it is today: every entry is listed, and every outside one is on the Substack', () => {
  const list = journalList(readEntries());
  assert.ok(list.length >= 10);
  assert.ok(list.filter((e) => e.external).every((e) => e.href.startsWith(SUBSTACK_URL)));
  assert.ok(list.filter((e) => !e.external).every((e) => e.href === '/journal/' + e.slug));
});

// ---- reading it ----

const push = (sizes: number[], gap = 16, from = 0, start = noPush) => {
  let state = start, turns = 0, now = from;
  for (const size of sizes) { const next = pagePush(state, size, now); state = next.push; turns += next.turn; now += gap; }
  return { state, turns, now };
};
const flick = (size: number) => Array.from({ length: 60 }, (_, i) => size * 0.93 ** i);

test('one push of the wheel or trackpad turns one page, however long it glides', () => {
  assert.equal(push(flick(40)).turns, 1);
  assert.equal(push(flick(-120)).turns, -1);
  assert.equal(push([100]).turns, 1); // one notch of a mouse wheel
  assert.equal(push([3, 4, 2]).turns, 0); // a touch by accident
});

test('a second push turns the next page, after a pause or over the tail of the first', () => {
  const first = push(flick(40));
  assert.equal(push(flick(40), 16, first.now + 300, first.state).turns, 1);
  assert.equal(push(flick(40), 16, first.now, first.state).turns, 1);
});

test('phones and narrow windows read on one page', () => {
  for (const [w, h] of [[390, 844], [820, 1180], [640, 760], [844, 1100]]) assert.equal(onePage(w, h), true, w + 'x' + h);
  for (const [w, h] of [[1440, 900], [1024, 768], [900, 1000]]) assert.equal(onePage(w, h), false, w + 'x' + h);
});
