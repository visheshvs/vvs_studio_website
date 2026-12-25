import assert from 'node:assert/strict';
import { test } from 'node:test';
import { consoleTop, overlaps, fitsOnTop, turnedSpan, CONSOLE_DEPTH, type TopItem } from './roomLayout.ts';

const LENGTH = 1.4; // the record console in scene/room.js: CONSOLE.z1 - CONSOLE.z0

test('nothing on the record console runs into anything else', () => {
  const items = consoleTop(LENGTH);
  assert.deepEqual(items.map((item) => item.name), ['speakerFar', 'turntable', 'deck', 'speakerNear']);
  assert.deepEqual(overlaps(items), []);
  // at least four centimetres between neighbours
  assert.deepEqual(overlaps(items, 0.0399), []);
  for (let i = 1; i < items.length; i++) assert.ok(items[i].from - items[i - 1].to >= 0.04 - 1e-9);
});

test('everything stands wholly on the top, along it and across it', () => {
  const items = consoleTop(LENGTH);
  assert.ok(fitsOnTop(items, LENGTH, CONSOLE_DEPTH));
  assert.ok(items[0].from > 0 && items[3].to < LENGTH);
});

test('the old layout is caught: the deck and the near speaker overlapped', () => {
  const old: TopItem[] = [
    { name: 'deck', width: 0.5, depth: 0.3, turn: 0, centre: 0.905, from: 0.655, to: 1.155, across: 0.22, reach: 0.3 },
    { name: 'speakerNear', width: 0.16, depth: 0.19, turn: -0.22, centre: 1.225, from: 1.126, to: 1.324, across: 0.18, reach: 0.22 },
  ];
  assert.deepEqual(overlaps(old), [['deck', 'speakerNear']]);
  assert.equal(fitsOnTop(old, 1.3), false);
});

test('a console that is too short is reported, not hidden', () => {
  assert.ok(overlaps(consoleTop(1.2)).length > 0);
});

test('a turned box takes more room than a square one', () => {
  assert.equal(turnedSpan(0.16, 0.19, 0), 0.16);
  assert.ok(turnedSpan(0.16, 0.19, 0.12) > 0.18 && turnedSpan(0.16, 0.19, 0.12) < 0.185);
  assert.ok(Math.abs(turnedSpan(0.16, 0.19, Math.PI / 2) - 0.19) < 1e-12);
});
