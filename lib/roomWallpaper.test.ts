import assert from 'node:assert/strict';
import { test } from 'node:test';
import { paintWallpaper } from './roomWallpaper.ts';

// A stand-in for a canvas's drawing tools: it writes down every call and every value set.
function recorder() {
  const calls: { name: string; args: unknown[] }[] = [];
  const kept: Record<string, unknown> = {};
  const ctx = new Proxy(kept, {
    get: (_, name: string) => (...args: unknown[]) => {
      calls.push({ name, args });
      return name.startsWith('create') ? { addColorStop: (at: number, colour: string) => calls.push({ name: 'addColorStop', args: [at, colour] }) } : undefined;
    },
    set: (_, name: string, value) => { calls.push({ name: 'set ' + name, args: [value] }); return true; },
  });
  return { calls, ctx: ctx as unknown as CanvasRenderingContext2D };
}

for (const [w, h] of [[1280, 720], [2560, 1080], [390, 844]]) {
  test(`the wallpaper covers a ${w} by ${h} picture and every number in it is finite`, () => {
    const { calls, ctx } = recorder();
    paintWallpaper(ctx, w, h);
    assert.ok(calls.some((c) => c.name === 'fillRect' && c.args.join() === [0, 0, w, h].join()), 'the whole picture is filled first');
    assert.ok(calls.filter((c) => c.name === 'fill').length >= 4, 'several folds are drawn');
    for (const call of calls) for (const value of call.args) if (typeof value === 'number') assert.ok(Number.isFinite(value), call.name);
    const count = (name: string) => calls.filter((c) => c.name === name).length;
    assert.equal(count('save'), count('restore'), 'it leaves the canvas as it found it');
  });
}
