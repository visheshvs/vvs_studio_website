'use client';
// The sound switch: kept on this device, the same in the room and in the phone's menu on every page.
// While whoever uses it is on the screen (`here`), it also mutes the music; where there is no
// switch to put it back on (the pages on a wide window), the music always has its sound.
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { mute } from './nowPlaying';
import { soundChoice, SOUND_KEY } from './roomSound';

let unkept: boolean | null = null; // the choice, where the browser keeps nothing
const listeners = new Set<() => void>();
const subscribe = (tell: () => void) => { listeners.add(tell); return () => { listeners.delete(tell); }; };
const read = () => { if (unkept !== null) return unkept; try { return soundChoice(localStorage.getItem(SOUND_KEY)); } catch { return true; } };

export const soundIsOn = read; // for sounds made outside a component

export function useSoundSwitch(here = true): [boolean, () => void] {
  const sound = useSyncExternalStore(subscribe, read, () => true);
  useEffect(() => { if (!here) return; mute(!sound); return () => mute(false); }, [sound, here]);
  const toggle = useCallback(() => {
    const next = !read();
    try { localStorage.setItem(SOUND_KEY, next ? 'on' : 'off'); } catch { unkept = next; }
    listeners.forEach((tell) => tell());
  }, []);
  return [sound, toggle];
}
