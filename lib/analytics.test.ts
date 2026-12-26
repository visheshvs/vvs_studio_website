import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eventParams, openedName, roomReading, siteOf } from './analytics.ts';

test('empty values are left out, and a switch is sent as yes or no', () => {
  assert.deepEqual(eventParams({ stop: 'shelf', why: '', how: null, extra: undefined, touch: true, fine: false }), { stop: 'shelf', touch: 'yes', fine: 'no' });
});

test('a long word is cut to what the tool keeps, and numbers lose their tail', () => {
  const sent = eventParams({ title: 'x'.repeat(140), frame: 16.66666, count: 3, broken: Number.NaN });
  assert.equal((sent.title as string).length, 100);
  assert.equal(sent.frame, 16.67);
  assert.equal(sent.count, 3);
  assert.equal('broken' in sent, false);
});

test('a link to another site is named by its host, without www', () => {
  const here = 'https://www.visheshvs.com/about';
  assert.equal(siteOf('https://www.instagram.com/vvsishere/', here), 'instagram.com');
  assert.equal(siteOf('https://visheshvsingh.notion.site/Resume', here), 'visheshvsingh.notion.site');
});

test('links that stay on the site, its own files, mail and places on the page are not leaving', () => {
  const here = 'https://www.visheshvs.com/about';
  assert.equal(siteOf('/journal', here), null);
  assert.equal(siteOf('https://visheshvs.com/music', here), null);
  assert.equal(siteOf('https://media.visheshvs.com/card/contact.vcf', here), null);
  assert.equal(siteOf('mailto:someone@example.com', here), null);
  assert.equal(siteOf('#about', here), null);
  assert.equal(siteOf('http://localhost:3167/room', 'http://localhost:3167/'), null);
});

test('what opened is named for a report: the computer by its window, the rest as it is', () => {
  assert.equal(openedName('desk', 'about'), 'computer/about');
  assert.equal(openedName('desk', null), 'computer');
  assert.equal(openedName('journal/agency', null), 'journal/agency');
  assert.equal(openedName('music/now-playing', 'about'), 'music/now-playing');
});

test('a reading of the room: whether it stayed in 3D, and why not', () => {
  const base = { quality: 'low', sharpness: 1.25, lowered: 1, buildMs: 1512.4, firstPictureMs: 2031.7, frameMs: 21.44, width: 390, height: 844, touch: true };
  assert.deepEqual(eventParams(roomReading({ ...base, gaveUp: null })), {
    quality: 'low', sharpness: 1.25, lowered: 1, build_ms: 1512, first_picture_ms: 2032, frame_ms: 21.4, stayed_3d: 'yes', gave_up: 'no', window: '390x844', touch: 'yes',
  });
  const stopped = eventParams(roomReading({ ...base, gaveUp: 'slow' }));
  assert.equal(stopped.stayed_3d, 'no');
  assert.equal(stopped.gave_up, 'slow');
});

test('with the tool\'s ID an event goes onto its queue the way gtag puts it there; without it nothing does', async () => {
  const page: { dataLayer?: unknown[]; setTimeout: (run: () => void) => number } = { setTimeout: (run) => { run(); return 0; } };
  (globalThis as { window?: unknown }).window = page;
  try {
    const none = await import('./analytics.ts');
    none.track('light_changed', { light: 'day' });
    assert.equal(page.dataLayer, undefined);

    process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID = 'G-TEST';
    const again = './analytics.ts?with-id'; // a second copy of the file, read with the ID set
    const withId: typeof none = await import(again);
    withId.track('stop_reached', { stop: 'shelf', empty: '' });
    const queue = page.dataLayer ?? [];
    assert.equal(queue.length, 1);
    const [command, name, params] = Array.from(queue[0] as ArrayLike<unknown>);
    assert.equal(Array.isArray(queue[0]), false); // gtag reads `arguments`, not arrays
    assert.deepEqual([command, name, params], ['event', 'stop_reached', { stop: 'shelf', send_to: 'G-TEST' }]);
  } finally {
    delete process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
    delete (globalThis as { window?: unknown }).window;
  }
});
