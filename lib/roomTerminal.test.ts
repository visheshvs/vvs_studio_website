import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answer, type TermWorld } from './roomTerminal.ts';

const world: TermWorld = { places: [{ id: 'about', label: 'About' }, { id: 'moving-images', label: 'Moving Images' }], projects: ['One', 'Two'], track: 'A side', playing: false };

test('the terminal lists, opens and says what it does not know', () => {
  assert.deepEqual(answer('ls', world).lines, ['about   moving-images']);
  assert.deepEqual(answer('  open  Moving Images ', world).act, { open: 'moving-images' });
  assert.deepEqual(answer('cd about', world).act, { open: 'about' });
  assert.equal(answer('open cellar', world).act, undefined);
  assert.match(answer('open', world).lines[0], /open what/);
  assert.match(answer('frobnicate', world).lines[0], /^frobnicate: /);
  assert.deepEqual(answer('', world), { lines: [] });
  assert.deepEqual(answer('projects', world).lines, ['One', 'Two']);
});

test('the terminal works the player, the light and the window', () => {
  assert.deepEqual(answer('play', world).act, { music: 'play' });
  assert.equal(answer('play', { ...world, track: null }).act, undefined);
  assert.equal(answer('pause', world).act, undefined);
  assert.deepEqual(answer('pause', { ...world, playing: true }).act, { music: 'pause' });
  assert.deepEqual(answer('EVENING', world).act, { light: 'evening' });
  assert.deepEqual(answer('clear', world), { lines: [], act: { clear: true } });
  assert.deepEqual(answer('exit', world).act, { leave: true });
  assert.deepEqual(answer('echo hello  there', world).lines, ['hello there']);
  assert.ok(answer('help', world).lines.length > 8);
});
