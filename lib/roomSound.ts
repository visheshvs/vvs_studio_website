// The computer's sounds as numbers: the mouse button going down, coming up, and a key. They are
// made in the browser from noise and a short low tone (components/room3d/sound.ts); there are no
// sound files. Times in seconds, pitches in Hz, levels 0 to 1.

export type Click = {
  noise: { seconds: number; hz: number; width: number; level: number }; // a breath of noise through one filter
  knock: { seconds: number; hz: number; level: number } | null;         // the body of the click
};

export const SOUND = {
  volume: 0.22,
  press: { noise: { seconds: 0.007, hz: 2600, width: 1.1, level: 1 }, knock: { seconds: 0.016, hz: 190, level: 0.7 } } as Click,
  release: { noise: { seconds: 0.005, hz: 3800, width: 1.6, level: 0.6 }, knock: { seconds: 0.009, hz: 320, level: 0.22 } } as Click,
  key: { noise: { seconds: 0.012, hz: 1400, width: 0.8, level: 0.4 }, knock: { seconds: 0.018, hz: 130, level: 0.3 } } as Click,
  keyVary: { level: 0.25, pitch: 0.12 }, // no two key taps are quite the same
};

export const SOUND_KEY = 'room-sound'; // where the visitor's choice is kept

// One key tap, a little different each time. `random` gives numbers from 0 to 1.
export function keyVariant(random: () => number): Click {
  const { noise, knock } = SOUND.key, by = (amount: number) => 1 + (random() * 2 - 1) * amount;
  const pitch = by(SOUND.keyVary.pitch), level = by(SOUND.keyVary.level);
  return { noise: { ...noise, hz: noise.hz * pitch, level: noise.level * level }, knock: knock && { ...knock, hz: knock.hz * pitch, level: knock.level * level } };
}

// On, unless the visitor has turned them off.
export const soundChoice = (stored: string | null): boolean => stored !== 'off';
