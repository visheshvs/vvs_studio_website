import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kWeights, loudnessMeter } from './loudness.ts';

const near = (a: number | null, b: number, by = 0.1) => assert.ok(a !== null && Math.abs(a - b) <= by, `${a} is not within ${by} of ${b}`);
// A pure tone, as loud as `peak` at its top, cut off or silent for part of the time if asked.
const tone = (rate: number, seconds: number, hz: number, peak: number) => Float32Array.from({ length: rate * seconds }, (_, i) => peak * Math.sin((2 * Math.PI * hz * i) / rate));
const measured = (rate: number, channels: Float32Array[], piece = channels[0].length) => {
  const meter = loudnessMeter(rate, channels.length);
  for (let from = 0; from < channels[0].length; from += piece) meter.add(channels.map((c) => c.subarray(from, from + piece)));
  return meter.result();
};

test('at 48000 the filters are the ones printed in the standard', () => {
  const [shelf, pass] = kWeights(48000);
  near(shelf.b0, 1.53512485958697, 1e-9); near(shelf.b1, -2.69169618940638, 1e-9); near(shelf.b2, 1.19839281085285, 1e-9);
  near(shelf.a1, -1.69065929318241, 1e-9); near(shelf.a2, 0.73248077421585, 1e-9);
  near(pass.a1, -1.99004745483398, 1e-9); near(pass.a2, 0.99007225036621, 1e-9);
});

test('a 997 Hz tone measures what the standard says it must', () => {
  // At full scale in one of two channels: -3.01 LUFS. In both: 0.
  near(measured(48000, [tone(48000, 5, 997, 1), new Float32Array(48000 * 5)]), -3.01);
  near(measured(48000, [tone(48000, 5, 997, 1), tone(48000, 5, 997, 1)]), 0);
  // Ten times smaller is 20 dB quieter, whatever rate the sound was opened at.
  for (const rate of [48000, 44100, 24000, 12000]) near(measured(rate, [tone(rate, 5, 997, 0.1), tone(rate, 5, 997, 0.1)]), -20);
});

test('a mono recording counts as playing from both speakers', () => {
  near(measured(24000, [tone(24000, 5, 997, 0.1)]), -20);
});

test('ears weigh the notes: deep rumble counts for less, high notes for more', () => {
  const at = (hz: number) => measured(48000, [tone(48000, 5, hz, 0.1), tone(48000, 5, hz, 0.1)])!;
  assert.ok(at(30) < -25 && at(5000) > -17.5 && at(5000) < -15.5);
});

test('silence and quiet stretches do not pull a recording down', () => {
  const rate = 24000, loud = tone(rate, 10, 997, 0.1), gaps = new Float32Array(rate * 30);
  gaps.set(loud, 0); // ten seconds of music, twenty of silence
  near(measured(rate, [gaps, gaps]), -20);
  const soft = new Float32Array(rate * 20);
  soft.set(loud, 0); soft.set(tone(rate, 10, 997, 0.002), rate * 10); // then ten seconds 34 dB quieter
  near(measured(rate, [soft, soft]), -20);
  assert.equal(measured(rate, [new Float32Array(rate * 5), new Float32Array(rate * 5)]), null);
  assert.equal(measured(rate, [tone(rate, 0.2, 997, 0.5)]), null); // shorter than one block
});

test('it makes no difference how the sound is handed over', () => {
  const rate = 24000, sound = tone(rate, 7, 440, 0.3);
  assert.equal(measured(rate, [sound, sound], 1000), measured(rate, [sound, sound]));
});
