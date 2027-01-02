'use client';
// The still pictures of the 3D room (lib/roomStills.ts): how a run is going, and a button to start one.
// A run starts by itself after a photobook is published or unpublished and after the wall's or the room's
// photos are uploaded, so the button is only for the times something else changed the room.
import { useEffect, useRef, useState } from 'react';
import type { StillsState } from '@/lib/roomStills';
import home from './home.module.css';

const time = (iso: string) => new Date(iso).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });

export default function RoomStills() {
  const [state, setState] = useState<StillsState | null>(null);
  const [wrong, setWrong] = useState('');
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    let gone = false;
    const read = async () => {
      try {
        const answer = await fetch('/api/room-stills');
        if (!answer.ok) throw new Error(await answer.text());
        const now: StillsState = await answer.json();
        if (gone) return;
        setState(now); setWrong('');
        // While a run goes on, look often; otherwise now and then, since Publish elsewhere can start one.
        timer.current = window.setTimeout(read, now.running ? 2000 : 15000);
      } catch { if (!gone) { setWrong('The pictures’ state could not be read'); timer.current = window.setTimeout(read, 15000); } }
    };
    read();
    return () => { gone = true; window.clearTimeout(timer.current); };
  }, []);

  const start = async () => {
    setWrong('');
    try {
      const answer = await fetch('/api/room-stills', { method: 'POST' });
      if (!answer.ok) throw new Error(await answer.text());
      setState(await answer.json());
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(async () => setState(await (await fetch('/api/room-stills')).json()), 2000);
    } catch { setWrong('The pictures could not be started'); }
  };

  const running = state?.running ?? false;
  return (
    <>
      <p className={home.now} role="status">
        {wrong || (!state ? 'Reading…'
          : running ? `Taking them again: ${state.done} of ${state.of} done. It takes about a minute.`
          : state.error ? `Not retaken: ${state.error}.`
          : state.finished ? `Retaken ${time(state.finished)}. They go live with the next push.`
          : 'They are retaken by themselves after a book is published or photos are uploaded.')}
      </p>
      <div className={home.acts}><button type="button" onClick={start} disabled={running}>{running ? 'Taking the pictures…' : 'Retake the room’s pictures'}</button></div>
    </>
  );
}
