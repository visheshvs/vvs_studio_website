'use client';
// The Terminal on the studio computer: a line is typed, the computer answers (lib/roomTerminal.ts).
// A few of its commands do something: open a window, change the light, work the record player.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { pause, toggle, useNowPlaying } from '@/lib/nowPlaying';
import { answer, TERM_HELLO, TERM_PROMPT, type TermWorld } from '@/lib/roomTerminal';
import styles from './apps.module.css';

type Props = {
  places: TermWorld['places']; projects: string[];
  onOpen: (id: string) => void; onLight: (light: 'day' | 'evening') => void; onLeave: () => void;
};
type Row = { said?: string; lines: string[] };

export default function Terminal({ places, projects, onOpen, onLight, onLeave }: Props) {
  const [rows, setRows] = useState<Row[]>([{ lines: TERM_HELLO }]);
  const [typed, setTyped] = useState('');
  const past = useRef<string[]>([]), at = useRef(0);
  const input = useRef<HTMLInputElement>(null), end = useRef<HTMLDivElement>(null);
  const track = useNowPlaying((s) => s.track), playing = useNowPlaying((s) => s.playing);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [rows]);

  const run = () => {
    const said = typed, { lines, act } = answer(said, { places, projects, track: track?.title ?? null, playing });
    setTyped('');
    if (said.trim()) { past.current.push(said); at.current = past.current.length; }
    setRows(act?.clear ? [] : [...rows, { said, lines }]);
    if (act?.open) onOpen(act.open);
    if (act?.light) onLight(act.light);
    if (act?.music === 'pause') pause();
    if (act?.music === 'play' && !playing) toggle();
    if (act?.leave) onLeave();
  };
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Enter') { e.preventDefault(); run(); }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      // The lines typed before, as in any terminal.
      e.preventDefault();
      at.current = Math.max(0, Math.min(past.current.length, at.current + (e.key === 'ArrowUp' ? -1 : 1)));
      setTyped(past.current[at.current] ?? '');
    }
  };
  return (
    // A click anywhere in it puts the keyboard on the line, unless words are being selected.
    <div className={styles.terminal} data-scrolls onClick={() => { if (!window.getSelection()?.toString()) input.current?.focus({ preventScroll: true }); }}>
      <div role="log" aria-live="polite" aria-label="What the computer answered">
        {rows.map((row, i) => (
          <div key={i}>
            {row.said !== undefined && <p><span aria-hidden="true">{TERM_PROMPT} </span>{row.said}</p>}
            {row.lines.map((line, k) => <p key={k} className={styles.said}>{line || '\u00a0'}</p>)}
          </div>
        ))}
      </div>
      <label className={styles.line}>
        <span aria-hidden="true">{TERM_PROMPT}</span>
        <input ref={input} value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={keys} aria-label="Type a command, then press Return" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} enterKeyHint="go" />
      </label>
      <div ref={end} />
    </div>
  );
}
