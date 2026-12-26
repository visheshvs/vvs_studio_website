'use client';
// The studio's one record player: what is on it, and whether it plays. It lives outside any page,
// so the record goes on turning while the visitor walks through the room. Nothing is loaded until
// something is played.
import { useSyncExternalStore } from 'react';
import type { Playable } from './musicTracks';

type State = { track: Playable | null; playing: boolean; at: number; length: number; failed: boolean };
const nothing: State = { track: null, playing: false, at: 0, length: 0, failed: false };
let state = nothing, records: Playable[] = [], audio: HTMLAudioElement | null = null;
const listeners = new Set<() => void>();
const change = (next: Partial<State>) => { state = { ...state, ...next }; listeners.forEach((tell) => tell()); };
const subscribe = (tell: () => void) => { listeners.add(tell); return () => { listeners.delete(tell); }; };

// One thing about it at a time, so that only what shows the time follows the time.
export function useNowPlaying<T extends string | number | boolean | Playable | null>(pick: (state: State) => T): T {
  return useSyncExternalStore(subscribe, () => pick(state), () => pick(nothing));
}

function player(): HTMLAudioElement {
  if (audio) return audio;
  const made = audio = new Audio();
  made.preload = 'none';
  const read = () => change({ playing: !made.paused && !made.ended, at: made.currentTime, length: Number.isFinite(made.duration) ? made.duration : 0 });
  for (const name of ['play', 'pause', 'timeupdate', 'durationchange', 'seeked']) made.addEventListener(name, read);
  made.addEventListener('error', () => { if (state.track) change({ playing: false, failed: true }); });
  // The end of a side: the next one on the list goes on by itself, and after the last the first.
  made.addEventListener('ended', () => {
    const next = records[(records.findIndex((t) => t.file === state.track?.file) + 1) % records.length];
    if (next) play(next, records); else read();
  });
  // Another player on the page (a DJ set's) starts: this one stops.
  document.addEventListener('play', (e) => { if (e.target instanceof HTMLMediaElement && e.target !== made) made.pause(); }, true);
  return made;
}

export function play(track: Playable, all: Playable[]) {
  const it = player();
  records = all;
  if (state.track?.file !== track.file || state.failed) {
    it.src = track.src;
    change({ track, at: 0, length: 0, failed: false });
  }
  document.querySelectorAll('audio').forEach((other) => other.pause());
  // (Refused, or stopped again before it began: the button simply still says Play.)
  it.play().catch(() => {});
}
export const pause = () => audio?.pause();
export const seek = (to: number) => { if (audio && state.length) audio.currentTime = to; };
