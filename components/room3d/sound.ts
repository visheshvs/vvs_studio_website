// The studio computer's sounds: the mouse button going down and up, and soft key taps. Made here
// from noise and a short low tone; there are no sound files. The numbers are in lib/roomSound.ts.
// The browser's sound machinery is only started by the first press, never before.
import { keyVariant, SOUND, type Click } from '@/lib/roomSound';

export type Sounds = { press: () => void; release: () => void; key: () => void; dispose: () => void };

export function createSounds(): Sounds {
  let context: AudioContext | null = null, noise: AudioBuffer | null = null, broken = false;

  function start(): AudioContext | null {
    if (broken) return null;
    if (!context) {
      try {
        context = new AudioContext();
        noise = context.createBuffer(1, Math.ceil(context.sampleRate * 0.06), context.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      } catch { broken = true; return null; } // no sound on this device: the page works without
    }
    if (context.state === 'suspended') void context.resume().catch(() => {});
    return context;
  }

  // A level that jumps up and dies away, so nothing clicks at its end.
  function fading(at: AudioContext, level: number, seconds: number) {
    const gain = at.createGain(), now = at.currentTime;
    gain.gain.setValueAtTime(level * SOUND.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    gain.connect(at.destination);
    return gain;
  }

  function play({ noise: breath, knock }: Click) {
    const at = start();
    if (!at || !noise) return;
    const now = at.currentTime;
    const source = at.createBufferSource(), filter = at.createBiquadFilter();
    source.buffer = noise;
    filter.type = 'bandpass'; filter.frequency.value = breath.hz; filter.Q.value = breath.width;
    source.connect(filter).connect(fading(at, breath.level, breath.seconds));
    source.start(now, Math.random() * 0.03, breath.seconds);
    if (knock) {
      const tone = at.createOscillator();
      tone.type = 'sine'; tone.frequency.setValueAtTime(knock.hz, now);
      tone.connect(fading(at, knock.level, knock.seconds));
      tone.start(now); tone.stop(now + knock.seconds);
    }
  }

  return {
    press: () => play(SOUND.press),
    release: () => play(SOUND.release),
    key: () => play(keyVariant(Math.random)),
    dispose: () => { void context?.close().catch(() => {}); context = null; broken = true; },
  };
}
