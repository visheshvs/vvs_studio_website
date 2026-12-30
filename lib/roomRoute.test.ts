import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ROUTE, LEGS, SCROLL, stopNear, legEase, legOf, layoutTrack, yOfProgress, progressOfY, springStep, isJump,
  wrap01, lapOf, legsFrom, nearestCopy, recentreBy, loopHeight, yOfLoop, progressOfLoopY, calmStop, stepFrom,
  wheelAt, wheelArrive, wheelPush, wheelIdle, wheelPixels, type Wheel, through1, ontoQuadMatrix, widenFov, hashForSection, sectionForHash, sectionForKey,
  sectionsAtStop, leanOffset, stopIndex, coverHeight, fitHeight,
} from './roomRoute.ts';
import { hotspots } from './studioHotspots.ts';

const progressOfStop = (index: number) => index / LEGS;

const close = (a: number, b: number, by = 1e-9) => Math.abs(a - b) <= by;

test('each stop is a seventh of a lap on, and half way between two is no stop', () => {
  for (let lap = -3; lap <= 3; lap++) {
    for (let i = 0; i < LEGS; i++) {
      assert.equal(stopNear(lap + progressOfStop(i)), i);
      assert.equal(stopNear(lap + (i + 0.5) / LEGS), -1);
    }
  }
  // The end of a lap is the wide view again.
  assert.equal(stopNear(0.999), 0);
  assert.equal(stopNear(-0.001), 0);
});

test('places run on without end: laps, legs and the way round', () => {
  assert.equal(wrap01(1), 0);
  assert.equal(wrap01(-1e-18), 0);
  assert.ok(close(wrap01(-0.25), 0.75));
  assert.equal(lapOf(-0.25), -1);
  assert.deepEqual(legOf(5.5 / LEGS), { leg: 5, local: legOf(5.5 / LEGS).local });
  assert.ok(close(legOf(5.5 / LEGS).local, 0.5, 1e-9));
  assert.ok(close(legsFrom(0.99, 0), 0.07, 1e-9));
  assert.ok(close(legsFrom(3 + 2 / LEGS, 2), 0, 1e-9));
  // From the projector the nearest wide view is ahead; from the computer it is behind.
  assert.equal(nearestCopy(6 / LEGS, 0), 1);
  assert.equal(nearestCopy(1 / LEGS, 0), 0);
  assert.ok(close(nearestCopy(0, 6), -1 / LEGS));
  assert.equal(nearestCopy(0, 3.5), 0.5); // a tie goes forward
  for (let lap = -9; lap < 9; lap++) for (let i = 0; i < LEGS; i++) assert.ok(close(nearestCopy(lap + i / LEGS, i), lap + i / LEGS, 1e-12));
  // The page only ever moves by whole laps, and only when it is far from the middle.
  assert.equal(recentreBy(7.9, 8), 0);
  assert.equal(recentreBy(-7, 8), 0);
  assert.equal(recentreBy(8.5, 8), 8);
  assert.equal(recentreBy(-20.5, 8), -21);
});

test('the tall page is many copies of one lap, there and back', () => {
  for (const height of [600, 844, 900, 2160]) {
    const track = layoutTrack(height, ROUTE.screens.wide);
    assert.equal(loopHeight(track), track.total * ROUTE.laps);
    assert.ok(loopHeight(track) < 8e6, 'well inside what browsers allow');
    for (let p = -3.4; p <= 3.4; p += 0.0137) {
      const y = yOfLoop(track, p);
      assert.ok(close(progressOfLoopY(track, y), p, 1 / Math.min(...track.legPx)));
      assert.ok(Math.abs(yOfLoop(track, progressOfLoopY(track, y)) - y) <= 1);
      // The same place a lap later is exactly one lap further down.
      assert.equal(yOfLoop(track, p + 1) - y, track.total);
    }
    assert.equal(yOfLoop(track, 1), yOfLoop(track, 0) + track.total);
    assert.equal(progressOfLoopY(track, -50), -100);
    assert.equal(progressOfLoopY(track, 1e9), 101);
  }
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

test('the camera never passes its goal, however the goal moves', () => {
  let seed = 11;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const top = ROUTE.topSpeed / LEGS;
  for (let run = 0; run < 2000; run++) {
    const start = random() * 2 - 1;
    let goal = start + (random() - 0.5) * 0.4;
    let state = { p: start, v: (random() * 2 - 1) * top };
    for (let i = 0; i < 60; i++) {
      // Now and then the goal is put somewhere else, often close in front of the camera.
      if (random() < 0.15) goal = random() < 0.5 ? state.p + Math.sign(state.v || 1) * random() * 0.01 : state.p + (random() - 0.5) * 0.4;
      const side = Math.sign(goal - state.p);
      state = springStep(state, goal, 0.004 + random() * 0.096);
      assert.ok((goal - state.p) * side >= 0, 'run ' + run + ' passed its goal');
    }
  }
});

test('more than a leg and a half is a cross-fade', () => {
  assert.equal(isJump(0, 1 / LEGS), false);
  assert.equal(isJump(1 / LEGS, 2.4 / LEGS), false);
  assert.equal(isJump(1 / LEGS, 2.7 / LEGS), true);
  assert.equal(isJump(1, 0), true);
});

test('less motion and the scroll keys: the nearest stop, and one stop on, without end', () => {
  assert.equal(calmStop(0.4 / LEGS), 0);
  assert.equal(calmStop(0.6 / LEGS), 1);
  assert.equal(calmStop(6.9 / LEGS), 7);
  assert.equal(calmStop(-0.9 / LEGS), -1);
  assert.equal(stepFrom(0, 1), 1);
  assert.equal(stepFrom(0, -1), -1);
  assert.equal(stepFrom(6 / LEGS, 1), 7);
  assert.equal(stepFrom(2.4 / LEGS, 1), 3);
  assert.equal(stepFrom(2.4 / LEGS, -1), 2);
  assert.equal(stepFrom(-7 / LEGS, 1), -6);
});

// ---- the wheel ----

// A made-up trackpad flick: a short rise, then events each a little smaller than the last, one
// every 8 ms, as macOS sends them after the fingers have lifted.
function flick(peak: number, way = 1, dying = 0.95): number[] {
  const events: number[] = [];
  for (let size = peak / 4; size < peak; size += peak / 4) events.push(way * size);
  for (let size = peak; size > 0.5; size *= dying) events.push(way * size);
  return events;
}
// Plays events and calls `each` after every one. The clock is handed on, so gestures can follow each other.
function play(state: Wheel, events: number[], clock: { at: number }, each?: (s: Wheel) => void, every = 8): Wheel {
  for (const d of events) { clock.at += every; state = wheelIdle(wheelPush(state, d, clock.at), clock.at); each?.(state); }
  return state;
}
const quiet = (state: Wheel, clock: { at: number }, ms: number) => { for (const end = clock.at + ms; clock.at < end;) { clock.at += 16; state = wheelIdle(state, clock.at); } return state; };

test('one hard flick from a stop ends exactly at the next stop and never leaves it', () => {
  for (const way of [1, -1]) for (const stop of [-7, 0, 1, 3, 5, 6]) for (const [peak, dying] of [[60, 0.95], [120, 0.96], [300, 0.985]]) {
    const clock = { at: 1000 };
    let arrived = false;
    let state = play(wheelAt(stop / LEGS, 0), flick(peak, way, dying), clock, (s) => {
      if (s.held === stop + way) arrived = true;
      if (arrived) assert.equal(s.held, stop + way, 'left it again');
      assert.ok((s.p * LEGS - stop) * way <= 1 + 1e-9, 'went past the next stop');
    });
    state = quiet(state, clock, 1000);
    assert.ok(arrived);
    assert.equal(state.held, stop + way);
    assert.equal(state.p, (stop + way) / LEGS);
  }
});

test('leaving a stop takes a clear push', () => {
  const clock = { at: 1000 };
  let state = play(wheelAt(2 / LEGS, 0), [25, 25, 25, 25], clock);
  assert.equal(state.p, 2 / LEGS);
  clock.at += SCROLL.forgetMs + 1; // half-hearted pushes far apart do not add up
  state = play(state, [25, 25, 25, 25], clock);
  assert.equal(state.held, 2);
  clock.at += SCROLL.forgetMs + 1;
  state = play(state, [50, 50, -50, 50, 50], clock); // nor do pushes in two directions
  assert.equal(state.held, 2);
  clock.at += SCROLL.forgetMs + 1;
  state = play(state, [50, 50, 50, 50], clock);
  assert.equal(state.held, null);
  assert.equal(state.from, 2);
  // Letting go puts the place at the edge of the rest, where the camera has not moved yet.
  const first = wheelPush(wheelPush(wheelAt(2 / LEGS, 0), 120, 1000), 120, 1008);
  assert.ok(close(legEase(legOf(first.p).local, 2), 0));
});

test('what is left of a push does nothing at the stop it reached; a new push does', () => {
  const clock = { at: 1000 };
  const events = flick(100, 1, 0.97);
  let state = wheelAt(1 / LEGS, 0), n = 0;
  while (state.held !== 2) state = play(state, [events[n++]], clock);
  const rest = events.slice(n);
  assert.ok(rest.reduce((a, b) => a + b, 0) > SCROLL.leavePx * 3, 'the made-up tail is long enough to matter');
  state = play(state, rest.slice(0, 60), clock);
  assert.equal(state.held, 2);
  assert.equal(state.armed, false);
  state = play(state, flick(80), clock); // fingers down again while the tail still runs
  assert.equal(state.held, 3);
});

test('a push that is still growing when it arrives is the same push', () => {
  // Less motion cuts to the next stop as soon as the old one lets go, early in the push.
  let state = wheelAt(2 / LEGS, 992);
  for (let i = 0, d = 10; i < 30; i++, d = Math.min(120, d * 1.3)) state = wheelPush(state, d, 1000 + i * 8);
  assert.equal(state.held, 2);
  assert.equal(state.armed, false);
});

test('a new push made before the camera is there waits for the camera', () => {
  const clock = { at: 1000 };
  let state = wheelAt(2 / LEGS, 0);
  for (let i = 0; i < 20; i++) state = wheelPush(state, 100, clock.at += 8, SCROLL, false);
  assert.equal(state.held, 2);
  assert.equal(state.push, 0);
  state = wheelPush(wheelPush(state, 100, clock.at += 8), 100, clock.at += 8);
  assert.equal(state.held, null);
});

test('turning round goes back to the stop it came from, and the end of a lap holds like any other', () => {
  const clock = { at: 1000 };
  let state = play(wheelAt(3 / LEGS, 0), [70, 70, ...Array(8).fill(60)], clock);
  assert.equal(state.held, null);
  state = play(state, Array(20).fill(-60), clock, (s) => assert.ok(s.p * LEGS >= 3 - 1e-9));
  assert.equal(state.held, 3);
  state = quiet(state, clock, 500);
  state = play(wheelAt(6 / LEGS, 0), flick(90), clock);
  assert.equal(state.held, 7);
  assert.equal(stopNear(state.p), 0);
  assert.equal(state.p, 1);
});

test('left standing: close to a stop it is pulled in, further out it goes on, never half way', () => {
  const clock = { at: 1000 };
  let state = play(wheelAt(2 / LEGS, 0), [75, 75], clock);
  assert.equal(state.held, null);
  state = quiet(state, clock, 400);
  assert.equal(state.held, 2);
  for (const way of [1, -1]) {
    state = play(wheelAt(2 / LEGS, 0), Array(9).fill(way * 40), clock);
    assert.equal(state.held, null);
    state = quiet(state, clock, 400);
    assert.equal(state.held, 2 + way);
    // The same for a finger that lets go half way.
    assert.equal(quiet(wheelAt(2.5 / LEGS, clock.at, way), clock, 400).held, way > 0 ? 3 : 2);
  }
  // Put there by an address, with no direction, it stays.
  assert.equal(quiet(wheelAt(2.5 / LEGS, clock.at), clock, 2000).p, 2.5 / LEGS);
});

test('a mouse wheel turned slowly, one notch at a time, walks from stop to stop', () => {
  for (const [size, every, most] of [[120, 450, 3], [100, 700, 3], [120, 60, 6], [40, 250, 7]]) for (const way of [1, -1]) {
    const clock = { at: 5000 };
    let state = wheelAt(2 / LEGS, 0), used = 0;
    while (state.held !== 2 + way && used < 30) {
      clock.at += every; used++;
      state = quiet(wheelPush(state, way * size, clock.at), { at: clock.at }, every - 16);
      assert.ok(Math.abs(state.p * LEGS - 2) <= 1 + 1e-9);
    }
    assert.ok(used <= most, size + ' px every ' + every + ' ms took ' + used);
    if (size >= 100) assert.ok(used >= 2, 'one notch alone does not leave');
  }
});

test('a push made while the page glides to a stop by itself does not carry on past it', () => {
  // An arrow key, then one flick that begins before the camera is there and ends well after.
  for (const seen of [0, 5, 20, 40]) for (const peak of [60, 90, 200]) {
    const clock = { at: 1000 }, events = flick(peak, 1, 0.975);
    let during: Wheel | null = null;
    for (const d of events.slice(0, seen)) {
      during = wheelPush(during ?? wheelAt(2 / LEGS, clock.at - 1700), d, clock.at += 8);
      if (during.held === null) during = null; // the same way the glide goes: nothing to do
    }
    let state = wheelArrive(2 / LEGS, during, clock.at);
    if (!seen) state = wheelArrive(2 / LEGS, null, clock.at);
    state = play(state, events.slice(seen), clock);
    assert.equal(quiet(state, clock, 600).held, 2, 'peak ' + peak + ', ' + seen + ' events before arriving');
  }
});

test('travelPx is how sensitive the wheel is', () => {
  const travelled = (travelPx: number) => {
    let state = wheelAt(2.3 / LEGS, 0);
    for (let i = 0; i < 6; i++) state = wheelPush(state, 40, 1000 + i * 8, { ...SCROLL, travelPx });
    return state.p * LEGS - 2.3;
  };
  assert.ok(close(travelled(1500), 0.16, 1e-9));
  assert.ok(close(travelled(3000), 0.08, 1e-9));
  assert.equal(wheelPixels({ deltaY: 3, deltaMode: 1 }), 3 * SCROLL.linePx);
  assert.equal(wheelPixels({ deltaY: -7, deltaMode: 0 }), -7);
});

test('the whole chain: once caught, the camera only gets closer to the stop, and never passes it', () => {
  for (const way of [1, -1]) for (const stop of [0, 2, 5]) for (const ms of [8, 16, 33]) {
    const events = flick(110, way, 0.975), goalStop = stop + way;
    let wheel = wheelAt(stop / LEGS, 0), camera = { p: stop / LEGS, v: 0 }, clock = 1000, last = Infinity, sent = 0;
    // Where the camera is seen to be: the place on the route after each leg's own easing.
    const seen = (p: number) => { const x = p * LEGS, leg = Math.floor(x); return leg + legEase(x - leg, ((leg % LEGS) + LEGS) % LEGS); };
    for (let i = 0; i < 400; i++) {
      for (const end = clock + ms; clock < end; clock += 8) if (sent < events.length) wheel = wheelPush(wheel, events[sent++], clock);
      wheel = wheelIdle(wheel, clock);
      camera = springStep(camera, wheel.p, ms / 1000);
      const left = (goalStop - seen(camera.p)) * way;
      assert.ok(left >= -1e-9, 'passed the stop');
      if (wheel.held === goalStop) { assert.ok(left <= last + 1e-9, 'moved away from the stop'); last = left; }
    }
    assert.equal(camera.p, goalStop / LEGS);
  }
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
  assert.deepEqual(hotspots.map((h) => stopIndex(h.stop)), [1, 1, 2, 3, 4, 5, 6]);
  assert.equal(sectionForHash('#nowhere'), undefined);
  assert.equal(sectionForHash(''), undefined);
  assert.deepEqual(hotspots.map(hashForSection), ['about', 'projects', 'journal', 'photobooks', 'music', 'photos', 'moving-images']);
  assert.equal(sectionForHash('#projects')?.id, 'projects');
  assert.deepEqual(['1', '2', '3', '4', '5', '6', '7'].map((k) => sectionForKey(k)?.id), hotspots.map((h) => h.id));
  assert.equal(sectionForKey('8'), undefined);
  assert.equal(sectionForKey('a'), undefined);
  assert.equal(stopIndex('projector'), 6);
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

test('the route table: seven legs each way, every number finite', () => {
  for (const name of ['wide', 'tall'] as const) {
    assert.equal(ROUTE[name].length, LEGS);
    assert.equal(ROUTE.screens[name].length, LEGS);
    for (const share of ROUTE.screens[name]) assert.ok(share > 0 && Number.isFinite(share));
    for (const leg of ROUTE[name]) for (const via of leg) {
      for (const n of [...via.position, ...via.target, via.fov]) assert.ok(Number.isFinite(n));
    }
    for (const n of [ROUTE.close[name].fov, ROUTE.journal[name].fov, ...ROUTE.journal[name].fill, ROUTE.shelf[name].fov, ...ROUTE.shelf[name].fill]) assert.ok(Number.isFinite(n) && n > 0);
  }
  assert.ok(ROUTE.rest > 0 && ROUTE.rest < 0.5 && ROUTE.restTop >= 0 && ROUTE.restTop < 0.5);
});

test('a close look that covers the window leaves nothing beside it, one that fits shows it all', () => {
  for (const aspect of [0.46, 1, 1.6, 2.4]) {
    const shown = coverHeight(16, 9, aspect);
    assert.ok(shown <= 9 + 1e-9 && shown * aspect <= 16 + 1e-9);
    assert.ok(Math.abs(shown - 9) < 1e-9 || Math.abs(shown * aspect - 16) < 1e-9);
    const all = fitHeight(16, 9, aspect, [0.8, 0.8]);
    assert.ok(all * 0.8 >= 9 - 1e-9 && all * aspect * 0.8 >= 16 - 1e-9);
  }
});
