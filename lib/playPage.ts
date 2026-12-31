// Plays the sounds of paper (lib/pageSound.ts), unless the visitor has turned the sound off.
// The browser's sound machinery is only started by the first page turned, never before.
import { pageSound, turnSounds, type PageSound, type Turning } from './pageSound';
import { soundIsOn } from './useSoundSwitch';

const VOLUME = 0.4, KINDS = 4; // so many different pages are made, and never the same one twice running
let context: AudioContext | null = null, broken = false;
const made = new Map<string, AudioBuffer>(), last: Partial<Record<PageSound, number>> = {};

function pick(at: AudioContext, kind: PageSound): AudioBuffer {
  const which = ((last[kind] ?? -1) + 1 + Math.floor(Math.random() * (KINDS - 1))) % KINDS, key = kind + which;
  last[kind] = which;
  let buffer = made.get(key);
  if (!buffer) {
    const data = pageSound(kind, Math.random, at.sampleRate);
    buffer = at.createBuffer(1, data.length, at.sampleRate);
    buffer.copyToChannel(data, 0);
    made.set(key, buffer);
  }
  return buffer;
}

export function playTurn(turning: Turning) {
  if (broken || !soundIsOn()) return;
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume().catch(() => {});
    for (const { kind, level, after } of turnSounds(turning)) {
      const source = context.createBufferSource(), gain = context.createGain();
      source.buffer = pick(context, kind);
      source.playbackRate.value = 0.94 + Math.random() * 0.12;
      gain.gain.value = level * VOLUME;
      source.connect(gain).connect(context.destination);
      source.start(context.currentTime + after);
    }
  } catch { broken = true; } // no sound on this device: the pages turn without
}
