// How loud a recording sounds, so that the records can be played at a similar volume. Measured as
// ITU-R BS.1770 describes it (the "LUFS" of streaming services): the sound is filtered the way ears
// weigh it (K-weighting), cut into blocks of 0.4 seconds that overlap, and the silent and the very
// quiet blocks are left out of the average. Plain arithmetic, no page code, so `npm test` checks it
// on made-up sounds. Two things are simpler than the standard: every channel counts the same
// (there are no surround recordings here), and a mono recording counts twice, because it plays
// from both speakers.

type Filter = { b0: number; b1: number; b2: number; a1: number; a2: number };

// The two filters of K-weighting for any sample rate: a shelf that lifts the high notes by 4 dB,
// and a high-pass that takes the rumble out. At 48000 they are the numbers printed in the standard.
export function kWeights(rate: number): [Filter, Filter] {
  const shelf = (() => {
    const K = Math.tan((Math.PI * 1681.974450955533) / rate), Q = 0.7071752369554196;
    const Vh = 10 ** (3.999843853973347 / 20), Vb = Vh ** 0.4996667741545416, a0 = 1 + K / Q + K * K;
    return { b0: (Vh + (Vb * K) / Q + K * K) / a0, b1: (2 * (K * K - Vh)) / a0, b2: (Vh - (Vb * K) / Q + K * K) / a0, a1: (2 * (K * K - 1)) / a0, a2: (1 - K / Q + K * K) / a0 };
  })();
  const pass = (() => {
    const K = Math.tan((Math.PI * 38.13547087602444) / rate), Q = 0.5003270373238773, a0 = 1 + K / Q + K * K;
    return { b0: 1, b1: -2, b2: 1, a1: (2 * (K * K - 1)) / a0, a2: (1 - K / Q + K * K) / a0 };
  })();
  return [shelf, pass];
}

const toLufs = (power: number) => -0.691 + 10 * Math.log10(power);
const SILENCE = -70; // blocks below this are not music at all
const QUIET = 10;    // and blocks this far below the average of the rest are left out too

// Takes the sound in, a piece at a time (one array per channel, all of one length), so that an
// hour-long set never has to be gone through in one breath. `result` is its loudness in LUFS, or
// null when there is nothing to hear in it.
export function loudnessMeter(rate: number, channels: number) {
  const weights = kWeights(rate), step = Math.round(rate / 10), twice = channels === 1 ? 2 : 1;
  // Each channel remembers the last two samples that went in and came out of each filter.
  const memory = Array.from({ length: channels }, () => new Float64Array(8));
  const tenths: number[] = []; // the power of each tenth of a second, all channels together
  let power = 0, filled = 0;
  return {
    add(parts: Float32Array[]) {
      const length = parts[0]?.length ?? 0, [s, p] = weights;
      for (let i = 0; i < length; i++) {
        for (let c = 0; c < channels; c++) {
          const m = memory[c], x = parts[c][i];
          const y = s.b0 * x + s.b1 * m[0] + s.b2 * m[1] - s.a1 * m[2] - s.a2 * m[3];
          m[1] = m[0]; m[0] = x; m[3] = m[2]; m[2] = y;
          const z = p.b0 * y + p.b1 * m[4] + p.b2 * m[5] - p.a1 * m[6] - p.a2 * m[7];
          m[5] = m[4]; m[4] = y; m[7] = m[6]; m[6] = z;
          power += z * z * twice;
        }
        if (++filled === step) { tenths.push(power / step); power = 0; filled = 0; }
      }
    },
    result(): number | null {
      const blocks: number[] = [];
      for (let i = 0; i + 4 <= tenths.length; i++) blocks.push((tenths[i] + tenths[i + 1] + tenths[i + 2] + tenths[i + 3]) / 4);
      const mean = (of: number[]) => of.reduce((sum, b) => sum + b, 0) / of.length;
      const heard = blocks.filter((b) => toLufs(b) > SILENCE);
      if (!heard.length) return null;
      const floor = toLufs(mean(heard)) - QUIET;
      return toLufs(mean(heard.filter((b) => toLufs(b) > floor)));
    },
  };
}

// In the browser, on the Designer's music page: the file is opened up into plain sound once, then
// measured ten seconds at a time with a breath between, so the page stays alive and can say how
// far it is. The sound is opened at a lower rate than a CD's, which keeps an hour-long set within
// the browser's memory and changes the answer by a fraction of a dB; if even that does not fit,
// it is tried once more at half the rate.
const RATES = [24000, 12000];
export async function measureFile(file: Blob, tell: (words: string) => void): Promise<number | null> {
  let sound: AudioBuffer | null = null;
  for (const rate of RATES) {
    tell('Opening the recording. A long set takes a minute.');
    try { sound = await new OfflineAudioContext(2, 1, rate).decodeAudioData(await file.arrayBuffer()); break; } catch { /* the next rate needs less room */ }
  }
  if (!sound) throw new Error('The browser could not open this recording to measure it');
  const channels = Math.min(2, sound.numberOfChannels), meter = loudnessMeter(sound.sampleRate, channels), piece = sound.sampleRate * 10;
  const all = Array.from({ length: channels }, (_, c) => sound.getChannelData(c));
  for (let from = 0; from < sound.length; from += piece) {
    meter.add(all.map((channel) => channel.subarray(from, from + piece)));
    tell(`Measuring: ${Math.min(99, Math.round(((from + piece) / sound.length) * 100))}%`);
    await new Promise((next) => setTimeout(next, 0));
  }
  const loudness = meter.result();
  return loudness === null ? null : Math.round(loudness * 10) / 10;
}
