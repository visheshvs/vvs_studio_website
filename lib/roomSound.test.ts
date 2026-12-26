import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keyVariant, SOUND, soundChoice, type Click } from './roomSound.ts';

const parts = (c: Click) => [c.noise, ...(c.knock ? [c.knock] : [])];

test('every sound is short, quiet enough and a real number', () => {
  const taps = [0, 0.5, 1].map((r) => keyVariant(() => r));
  for (const click of [SOUND.press, SOUND.release, SOUND.key, ...taps]) for (const part of parts(click)) {
    assert.ok(part.seconds > 0 && part.seconds <= 0.06);
    assert.ok(part.hz > 20 && part.hz < 12000);
    assert.ok(part.level > 0 && part.level <= 1);
  }
  assert.ok(SOUND.volume > 0 && SOUND.volume < 0.5);
});

test('press and release are two different sounds, and key taps vary', () => {
  assert.notDeepEqual(SOUND.press, SOUND.release);
  assert.ok(SOUND.release.noise.level < SOUND.press.noise.level);
  assert.notDeepEqual(keyVariant(() => 0.1), keyVariant(() => 0.9));
});

test('sounds are on unless they were turned off', () => {
  assert.equal(soundChoice(null), true);
  assert.equal(soundChoice('on'), true);
  assert.equal(soundChoice('rubbish'), true);
  assert.equal(soundChoice('off'), false);
});
