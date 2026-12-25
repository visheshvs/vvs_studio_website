import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canRun3D, framesTooSlow, isSoftwareRenderer, MIN_WIDTH, type RoomFacts } from './roomSupport.ts';

const good: RoomFacts = { finePointer: true, width: 1440, webgl2: true, softwareRenderer: false, switchedOff: false };

test('a computer with a graphics card gets the 3D room', () => {
  assert.equal(canRun3D(good), true);
  assert.equal(canRun3D({ ...good, width: MIN_WIDTH }), true);
});

test('each "no" alone keeps the 2D room', () => {
  assert.equal(canRun3D({ ...good, finePointer: false }), false);
  assert.equal(canRun3D({ ...good, width: MIN_WIDTH - 1 }), false);
  assert.equal(canRun3D({ ...good, webgl2: false }), false);
  assert.equal(canRun3D({ ...good, softwareRenderer: true }), false);
  assert.equal(canRun3D({ ...good, switchedOff: true }), false);
});

test('forcing skips only the pointer and width rules', () => {
  assert.equal(canRun3D({ ...good, finePointer: false, width: 390, forced: true }), true);
  assert.equal(canRun3D({ ...good, forced: true, webgl2: false }), false);
  assert.equal(canRun3D({ ...good, forced: true, softwareRenderer: true }), false);
  assert.equal(canRun3D({ ...good, forced: true, switchedOff: true }), false);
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
