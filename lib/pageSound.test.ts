import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PEAK, pageSound, SECONDS, turnSounds, type PageSound } from './pageSound.ts';

// The same "random" numbers every time.
const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const RATE = 22050;
const energy = (d: Float32Array, from: number, to: number) => { let sum = 0; for (let i = Math.floor(from * RATE); i < to * RATE && i < d.length; i++) sum += d[i] ** 2; return sum; };

test('every sound is short, stays under its loudest and begins and ends in silence', () => {
  for (const kind of Object.keys(SECONDS) as PageSound[]) for (const seed of [3, 77, 4242]) {
    const data = pageSound(kind, dice(seed), RATE);
    assert.ok(data.length <= RATE && data.every(Number.isFinite));
    const peak = data.reduce((most, x) => Math.max(most, Math.abs(x)), 0);
    assert.ok(Math.abs(peak - PEAK) < 1e-3);
    assert.ok(Math.abs(data[0]) < 1e-6 && Math.abs(data[data.length - 1]) < 1e-3);
  }
});

test('no two pages sound the same; a page is mostly over by the time it lands, a thud at once', () => {
  assert.notDeepEqual(pageSound('page', dice(5), RATE), pageSound('page', dice(6), RATE));
  const page = pageSound('page', dice(5), RATE), thud = pageSound('thud', dice(5), RATE);
  assert.ok(energy(page, 0.05, 0.5) > 3 * energy(page, 0.5, 1));
  assert.ok(energy(thud, 0, 0.1) > 5 * energy(thud, 0.1, 1));
});

test('a page rustles as it starts, a cover creaks open and thuds shut where it lands', () => {
  const at = (phase: 'start' | 'end', board: boolean, closing = false) => turnSounds({ phase, board, closing, seconds: 1.3 });
  assert.deepEqual(at('start', false).map((s) => s.kind), ['page']);
  assert.deepEqual(at('end', false), []);
  assert.equal(at('start', true)[0].kind, 'creak');
  assert.ok(!at('start', true, true).some((s) => s.kind === 'thud'));
  assert.equal(at('end', true, true)[0].kind, 'thud');
  assert.ok(at('end', true, true)[0].level > at('end', true)[0].level);
});
