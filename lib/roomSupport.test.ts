import assert from 'node:assert/strict';
import { test } from 'node:test';
import { afterSlowReading, canRun3D, framesTooSlow, isSoftwareRenderer, type RoomFacts } from './roomSupport.ts';

const good: RoomFacts = { finePointer: true, width: 1440, webgl2: true, softwareRenderer: false };

test('a computer with a graphics card gets the 3D room', () => {
  assert.equal(canRun3D(good), true);
});

test('each "no" alone gives the Pages view', () => {
  assert.equal(canRun3D({ ...good, webgl2: false }), false);
  assert.equal(canRun3D({ ...good, softwareRenderer: true }), false);
});

test('a phone with a graphics card gets it too, and forcing never skips the other rules', () => {
  assert.equal(canRun3D({ ...good, finePointer: false, width: 390 }), true);
  assert.equal(canRun3D({ ...good, forced: true, webgl2: false }), false);
  assert.equal(canRun3D({ ...good, forced: true, softwareRenderer: true }), false);
});

test('frames are slow only when slower than the display allows', () => {
  // an ordinary 60 frames a second display (16.7 ms between frames)
  assert.equal(framesTooSlow(17, 16.7), false);
  assert.equal(framesTooSlow(22, 16.7), false);
  assert.equal(framesTooSlow(25, 16.7), true);
  assert.equal(framesTooSlow(33.4, 16.7), true);
  // a fast display: the same 22 ms rule, not a stricter one
  assert.equal(framesTooSlow(20, 8.3), false);
  assert.equal(framesTooSlow(30, 8.3), true);
  // a browser that hands out 30 frames a second: 33 ms is all it can do, so it is not slow
  assert.equal(framesTooSlow(33.4, 33.3), false);
  assert.equal(framesTooSlow(44, 33.3), false);
  assert.equal(framesTooSlow(50, 33.3), true);
  // the display's pace could not be read: only clearly slow frames count
  assert.equal(framesTooSlow(33.4, 0), false);
  assert.equal(framesTooSlow(45, 0), true);
});

test('software graphics drivers are told from real ones', () => {
  assert.equal(isSoftwareRenderer('Google SwiftShader'), true);
  assert.equal(isSoftwareRenderer('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)'), true);
  assert.equal(isSoftwareRenderer('llvmpipe (LLVM 15.0.7, 256 bits)'), true);
  assert.equal(isSoftwareRenderer('Apple Software Renderer'), true);
  assert.equal(isSoftwareRenderer('Apple M2'), false);
  assert.equal(isSoftwareRenderer('ANGLE (Apple, ANGLE Metal Renderer: Apple M1 Pro, Unspecified Version)'), false);
  assert.equal(isSoftwareRenderer(''), false);
  assert.equal(isSoftwareRenderer(null), false);
});

const STEPS = [1.5, 1.25, 1];

test('a computer goes one step down on a slow reading, and gives up on the next', () => {
  assert.deepEqual(afterSlowReading(2, STEPS, 0, false), { cap: 1.5, strikes: 1, giveUp: false });
  assert.deepEqual(afterSlowReading(1.5, STEPS, 1, false), { cap: null, strikes: 1, giveUp: true });
  // A screen that is already at the lowest sharpness gets one more reading.
  assert.deepEqual(afterSlowReading(1, STEPS, 0, false), { cap: null, strikes: 1, giveUp: false });
  assert.deepEqual(afterSlowReading(1, STEPS, 1, false), { cap: null, strikes: 1, giveUp: true });
});

test('a phone goes down every step before the 3D room gives up', () => {
  assert.deepEqual(afterSlowReading(1.5, STEPS, 0, true), { cap: 1.25, strikes: 0, giveUp: false });
  assert.deepEqual(afterSlowReading(1.25, STEPS, 0, true), { cap: 1, strikes: 0, giveUp: false });
  assert.deepEqual(afterSlowReading(1, STEPS, 0, true), { cap: null, strikes: 1, giveUp: false });
  assert.deepEqual(afterSlowReading(1, STEPS, 1, true), { cap: null, strikes: 1, giveUp: true });
});
