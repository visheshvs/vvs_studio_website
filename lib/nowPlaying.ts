'use client';
// The studio's one record player: what is on it, and whether it plays. It lives outside any page,
// so the record goes on turning while the visitor walks through the room. The first record starts
// when a visitor arrives (`arrive`); no sound file is fetched until something is played.
import { useSyncExternalStore } from 'react';
import { track as count } from './analytics.ts';
import { isOtherPlayer, volumeFor, type Playable } from './musicTracks';
import { soundChoice, SOUND_KEY } from './roomSound';

type State = { track: Playable | null; playing: boolean; at: number; length: number; failed: boolean };
const nothing: State = { track: null, playing: false, at: 0, length: 0, failed: false };
let state = nothing, records: Playable[] = [], audio: HTMLAudioElement | null = null, quiet = false;
let counted = '', byItself = false; // the last record told to the statistics, and whether it started on arrival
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
  made.muted = quiet;
  const read = () => change({ playing: !made.paused && !made.ended, at: made.currentTime, length: Number.isFinite(made.duration) ? made.duration : 0 });
  for (const name of ['play', 'pause', 'timeupdate', 'durationchange', 'seeked']) made.addEventListener(name, read);
  made.addEventListener('error', () => { if (state.track) change({ playing: false, failed: true }); });
  // (Counted once it really plays: a browser may refuse the start.)
  made.addEventListener('playing', () => {
    if (!state.track || counted === state.track.file) return;
    counted = state.track.file;
    count('music_started', { title: state.track.title, on_arrival: byItself });
  });
  // The end of a side: the next one on the list goes on by itself, and after the last the first.
  made.addEventListener('ended', () => {
    const next = records[(records.findIndex((t) => t.file === state.track?.file) + 1) % records.length];
    if (next) play(next, records); else read();
  });
  // Another player on the page (a DJ set's) starts: this one stops. (A silent picture, the Camera's, does not count.)
  document.addEventListener('play', (e) => { if (e.target instanceof HTMLMediaElement && e.target !== made && !e.target.muted) made.pause(); }, true);
  // Nor does it play over a film, or over a player from another site: those live in frames, and a
  // click into one is all that this page gets to know.
  window.addEventListener('blur', () => { if (inOtherPlayer()) made.pause(); });
  if (typeof BroadcastChannel !== 'undefined') new BroadcastChannel(TABS).onmessage = () => { settle(); made.pause(); };
  return made;
}

const inOtherPlayer = () => document.activeElement instanceof HTMLIFrameElement && isOtherPlayer(document.activeElement.src);

export function play(track: Playable, all: Playable[]) {
  start(track, all, false).catch(() => {});
}
// (Refused, or stopped again before it began: the button simply still says Play.)
function start(track: Playable, all: Playable[], arriving: boolean): Promise<void> {
  const it = player();
  if (!arriving) { settle(); keepPaused(false); }
  byItself = arriving;
  records = all;
  if (state.track?.file !== track.file || state.failed || !it.getAttribute('src')) {
    it.src = track.src;
    change({ track, at: 0, length: 0, failed: false });
  }
  // A record that was measured as louder than the rest is turned down to them (the room's sound
  // switch is `muted`, which this leaves alone).
  it.volume = volumeFor(track.down);
  document.querySelectorAll('audio').forEach((other) => other.pause());
  return it.play();
}

// A visitor arrives: the first record is put on and starts. Most browsers let a site make a sound
// only after the first click, tap or key on it, so where the start is refused it is tried again
// then. Not for a visitor who paused the music earlier in this visit, or has the sound switched off.
let settle = () => {}; // ends the waiting: the visitor did something with a player themselves
export function arrive(all: Playable[]) {
  if (state.track || !all[0]) return;
  records = all;
  change({ track: all[0] });
  if (pausedBefore() || !soundIsOn()) return;
  const off = new AbortController(), listen = { capture: true, signal: off.signal };
  settle = () => off.abort();
  const attempt = () => { if (state.track && !off.signal.aborted) start(state.track, records, true).then(settle, () => {}); };
  const first = (e: Event) => { if (startsMusic(e.target)) attempt(); };
  window.addEventListener('click', first, listen);
  window.addEventListener('keydown', first, listen);
  window.addEventListener('blur', () => { if (inOtherPlayer()) settle(); }, listen);
  attempt();
}
// Not a click on a player's own buttons, which say themselves what they want, nor on a link that
// leaves for another tab.
const startsMusic = (at: EventTarget | null) => !(at instanceof Element && at.closest('[data-player], audio, video, a[target="_blank"]'));

// Paused by the visitor: kept until the tab is closed, so that loading a page again stays quiet.
const PAUSED_KEY = 'music-paused';
const pausedBefore = () => { try { return sessionStorage.getItem(PAUSED_KEY) === 'yes'; } catch { return false; } };
const keepPaused = (on: boolean) => { try { if (on) sessionStorage.setItem(PAUSED_KEY, 'yes'); else sessionStorage.removeItem(PAUSED_KEY); } catch { /* it starts again next time */ } };
const soundIsOn = () => { try { return soundChoice(localStorage.getItem(SOUND_KEY)); } catch { return true; } };
// The room's sound switch: the music goes silent, and goes on turning.
export const mute = (on: boolean) => { quiet = on; if (audio) audio.muted = on; };
// Play or pause what is on the player, from anywhere on the site.
export const toggle = () => { if (state.playing) pause(); else if (state.track) play(state.track, records); };
export const pause = () => { settle(); keepPaused(true); audio?.pause(); };
// A film on the page begins: the music stops for it, and may start by itself on the next visit's page.
export const makeWay = () => { settle(); audio?.pause(); };
// A photobook's own music begins: the record stops, also where the site is open in another tab.
const TABS = 'studio-music-stops';
export const pauseEverywhere = () => {
  pause();
  if (typeof BroadcastChannel === 'undefined') return;
  const tabs = new BroadcastChannel(TABS);
  tabs.postMessage('stop');
  tabs.close();
};
export const seek = (to: number) => { if (audio && state.length) audio.currentTime = to; };
// A line of a set's tracklist was chosen: the recording plays from that second, as soon as it can be found in it.
export function playFrom(track: Playable, all: Playable[], to: number) {
  play(track, all);
  const it = player(), jump = () => { if (state.track?.file === track.file) it.currentTime = to; };
  if (it.readyState > 0) jump(); else it.addEventListener('loadedmetadata', jump, { once: true });
}
