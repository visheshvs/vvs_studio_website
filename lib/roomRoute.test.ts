import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ROUTE, LEGS, progressOfStop, stopNear, legEase, layoutTrack, yOfProgress, progressOfY, springStep, isJump,
  calmStop, calmNext, through1, ontoQuadMatrix, widenFov, stopForHash, hashForSection, sectionForHash, sectionForKey,
  sectionsAtStop, leanOffset, stopIndex,
} from './roomRoute.ts';
import { hotspots } from './studioHotspots.ts';

const close = (a: number, b: number, by = 1e-9) => Math.abs(a - b) <= by;

test('each stop is a fifth of the way on, and half way between two is no stop', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(progressOfStop), [0, 0.2, 0.4, 0.6, 0.8, 1]);
  for (let i = 0; i <= LEGS; i++) assert.equal(stopNear(progressOfStop(i)), i);
  for (let i = 0; i < LEGS; i++) assert.equal(stopNear((i + 0.5) / LEGS), -1);
});

test('inside a leg the camera rests at both ends and only moves forward between', () => {
  for (let leg = 0; leg < LEGS; leg++) {
    const rest = leg === 0 ? ROUTE.restTop : ROUTE.rest;
    assert.equal(legEase(0, leg), 0);
    assert.equal(legEase(rest, leg), 0);
    assert.equal(legEase(1 - ROUTE.rest, leg), 1);
    assert.equal(legEase(1, leg), 1);
    let last = 0;
    for (let i = 0; i <= 200; i++) {
      const e = legEase(i / 200, leg);
      assert.ok(e >= last - 1e-12 && e >= 0 && e <= 1);
      last = e;
    }
  }
  // The very top rests for less: a small push already starts the walk.
  assert.ok(legEase(0.1, 0) > 0);
  assert.equal(legEase(0.1, 1), 0);
});

test('scroll pixels and places on the route turn into each other', () => {
  for (const screens of [ROUTE.screens.wide, ROUTE.screens.tall]) {
    for (const height of [600, 844, 900, 1317]) {
      const track = layoutTrack(height, screens);
      assert.equal(track.legPx.length, LEGS);
      assert.equal(track.total, track.legPx.reduce((a, b) => a + b, 0));
      for (let i = 0; i <= LEGS; i++) {
        const y = yOfProgress(track, progressOfStop(i));
        assert.ok(close(progressOfY(track, y), progressOfStop(i), 1e-12), 'stop ' + i);
      }
      let seed = 7;
      for (let i = 0; i < 100; i++) {
        seed = (seed * 16807) % 2147483647;
        const p = seed / 2147483647;
        const y = yOfProgress(track, p);
        assert.ok(Math.abs(yOfProgress(track, progressOfY(track, y)) - y) <= 1);
      }
      let last = -1;
      for (let y = 0; y <= track.total; y += 37) {
        const p = progressOfY(track, y);
        assert.ok(p >= last);
        last = p;
      }
      assert.equal(progressOfY(track, -500), 0);
      assert.equal(progressOfY(track, track.total + 500), 1);
      assert.equal(yOfProgress(track, -1), 0);
      assert.equal(yOfProgress(track, 2), track.total);
    }
  }
});

test('the camera follows the scroll softly: no overshoot, a top speed, and it settles exactly', () => {
  for (const [from, goal] of [[0, 0.2], [0.6, 0.4], [0, 1], [0.37, 0.371]]) {
    let state = { p: from, v: 0 };
    const top = ROUTE.topSpeed / LEGS;
    const way = Math.sign(goal - from);
    for (let i = 0; i < 60 * 20; i++) {
      const before = state.p;
      state = springStep(state, goal, 1 / 60);
      assert.ok((goal - state.p) * way >= -1e-9, 'overshoot');
      assert.ok(Math.abs(state.v) <= top + 1e-12);
      assert.ok(Math.abs(state.p - before) <= top / 60 + 1e-9);
    }
    assert.equal(state.p, goal);
    assert.equal(state.v, 0);
  }
});

test('a long frame is walked in small steps and gives the same answer', () => {
  const a = springStep({ p: 0, v: 0 }, 0.2, 0.1);
  let b = { p: 0, v: 0 };
  for (let i = 0; i < 12; i++) b = springStep(b, 0.2, 1 / 120);
  assert.ok(close(a.p, b.p, 1e-9));
});

test('more than a leg and a half is a cross-fade', () => {
  assert.equal(isJump(0, 0.2), false);
  assert.equal(isJump(0.2, 0.5), false);
  assert.equal(isJump(0.2, 0.52), true);
  assert.equal(isJump(1, 0), true);
});

test('less motion: the nearest stop, and steps that stay on the route', () => {
  assert.equal(calmStop(0.07), 0);
  assert.equal(calmStop(0.13), 1);
  assert.equal(calmStop(0.99), 5);
  assert.equal(calmStop(7), 5);
  assert.equal(calmNext(0, -1), 0);
  assert.equal(calmNext(0, 1), 1);
  assert.equal(calmNext(5, 1), 5);
  assert.equal(calmNext(3, -40), 2);
});

test('the smooth line passes through every point it is given', () => {
  const x = [0, 0.3, 0.55, 1], y = [2, -1, 4, 0.5];
  x.forEach((at, i) => assert.ok(close(through1(x, y, at), y[i], 1e-12)));
  assert.equal(through1([0, 1], [10, 20], 0.25), 12.5);
  assert.ok(Number.isFinite(through1(x, y, 0.4)));
});

test('the squeeze matrix sends the four corners of a box to the four points', () => {
  const w = 800, h = 450;
  const quad: [number, number][] = [[100, 80], [920, 120], [880, 560], [140, 600]];
  const m = ontoQuadMatrix(w, h, quad);
  const send = (x: number, y: number) => {
    const X = m[0] * x + m[4] * y + m[12], Y = m[1] * x + m[5] * y + m[13], W = m[3] * x + m[7] * y + m[15];
    return [X / W, Y / W];
  };
  const corners = [[0, 0], [w, 0], [w, h], [0, h]];
  corners.forEach(([x, y], i) => {
    const [px, py] = send(x, y);
    assert.ok(close(px, quad[i][0], 1e-6) && close(py, quad[i][1], 1e-6), 'corner ' + i);
  });
});

test('the lens widens only in windows narrower than 16:10, and never past 80 degrees', () => {
  assert.equal(widenFov(31.5, 1.6), 31.5);
  assert.equal(widenFov(31.5, 2.2), 31.5);
  assert.ok(widenFov(31.5, 1.3) > 31.5);
  assert.ok(widenFov(31.5, 1.3) < widenFov(31.5, 1.0));
  assert.equal(widenFov(57, 0.5), 80);
});

test('addresses and keys find their sections and stops', () => {
  assert.equal(stopForHash('#about'), 1);
  assert.equal(stopForHash('#projects'), 1);
  assert.equal(stopForHash('#journal'), 2);
  assert.equal(stopForHash('#photobooks'), 3);
  assert.equal(stopForHash('#music'), 4);
  assert.equal(stopForHash('#moving-images'), 5);
  assert.equal(stopForHash(''), 0);
  assert.equal(stopForHash('#nowhere'), 0);
  assert.deepEqual(hotspots.map(hashForSection), ['about', 'projects', 'journal', 'photobooks', 'music', 'moving-images']);
  assert.equal(sectionForHash('#projects')?.id, 'projects');
  assert.deepEqual(['1', '2', '3', '4', '5', '6'].map((k) => sectionForKey(k)?.id), hotspots.map((h) => h.id));
  assert.equal(sectionForKey('7'), undefined);
  assert.equal(sectionForKey('a'), undefined);
  assert.equal(stopIndex('projector'), 5);
  assert.deepEqual(sectionsAtStop(1).map((h) => h.id), ['about', 'projects']);
  assert.deepEqual(sectionsAtStop(4).map((h) => h.id), ['music']);
  assert.deepEqual(sectionsAtStop(0), []);
});

test('the lean is nothing at the middle and never past its limit', () => {
  assert.deepEqual(leanOffset({ x: 0, y: 0 }), { turn: 0, tilt: 0 });
  const far = leanOffset({ x: 40, y: -40 }, 3);
  assert.equal(far.turn, 3);
  assert.ok(Math.abs(far.tilt) <= 3);
  assert.deepEqual(leanOffset({ x: NaN, y: NaN }), { turn: 0, tilt: 0 });
  assert.ok(ROUTE.lean <= 3);
});

test('the route table: five legs each way, every number finite', () => {
  for (const name of ['wide', 'tall'] as const) {
    assert.equal(ROUTE[name].length, LEGS);
    assert.equal(ROUTE.screens[name].length, LEGS);
    for (const share of ROUTE.screens[name]) assert.ok(share > 0 && Number.isFinite(share));
    for (const leg of ROUTE[name]) for (const via of leg) {
      for (const n of [...via.position, ...via.target, via.fov]) assert.ok(Number.isFinite(n));
    }
    for (const n of [...ROUTE.close[name].frame, ...ROUTE.close[name].fill, ...ROUTE.close[name].window, ROUTE.close[name].fov]) assert.ok(Number.isFinite(n));
  }
  assert.ok(ROUTE.rest > 0 && ROUTE.rest < 0.5 && ROUTE.restTop >= 0 && ROUTE.restTop < 0.5);
});
