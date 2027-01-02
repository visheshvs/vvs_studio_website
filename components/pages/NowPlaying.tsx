'use client';
// Now Playing, as a catalogue: the sleeve of the record that is on, which can be turned round by
// hand, its name and the player, and under them every record, numbered. The 3D is CSS only, so it
// also runs in the computer's window and over the room. The sleeve leans to the pointer with a light
// moving over it, and a flick turns it on, after the idea of Discography by Dmytro Barylo
// (github.com/dmtrbrl/discography), with none of its code.
import { useRef, useState, type PointerEvent } from 'react';
import { clock, FIRST_RECORD, lineAt, linkWords, type Playable } from '@/lib/musicTracks';
import { pause, play, playFrom, seek, useNowPlaying } from '@/lib/nowPlaying';
import Tracklist from './Tracklist';
import styles from './now-playing.module.css';

const catalogue = (i: number) => 'SM ' + String(i + 1).padStart(3, '0');

function Time() {
  const at = useNowPlaying((s) => s.at), length = useNowPlaying((s) => s.length);
  return (
    <div className={styles.time}>
      <input type="range" min={0} max={Math.max(1, Math.floor(length))} step={1} value={Math.min(at, length)} disabled={!length} aria-label="Place in the recording" aria-valuetext={`${clock(at)} of ${clock(length)}`} onChange={(e) => seek(Number(e.target.value))} />
      <span>{length ? `${clock(at)} / ${clock(length)}` : clock(0)}</span>
    </div>
  );
}

const REST = -24; // degrees: how the sleeve stands when nobody holds it
function Sleeve({ record, number, out }: { record: Partial<Playable> & { title: string }; number: string; out: boolean }) {
  const [turn, setTurn] = useState(REST), [held, setHeld] = useState(false), grip = useRef({ x: 0, y: 0, turn: 0, moved: false, last: 0, when: 0, speed: 0 }), sleeve = useRef<HTMLDivElement>(null);
  const { title, artist, album, note, number: place, artSrc: art } = record;
  const over = () => setTurn((t) => (Math.round((t - REST) / 180) + 1) * 180 + REST);
  // It leans to the pointer, up to these degrees, and the light on the cover follows it.
  const lean = (e: PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect(), x = (e.clientX - box.left) / box.width - 0.5, y = (e.clientY - box.top) / box.height - 0.5;
    const set = (name: string, value: string) => sleeve.current?.style.setProperty(name, value);
    set('--ry', `${(x * 26).toFixed(1)}deg`); set('--rx', `${(-y * 20).toFixed(1)}deg`); set('--gx', `${((x + 0.5) * 100).toFixed(0)}%`); set('--gy', `${((y + 0.5) * 100).toFixed(0)}%`); set('--glare', '1');
  };
  const straighten = () => ['--ry', '--rx', '--glare'].forEach((name) => sleeve.current?.style.removeProperty(name));
  // Let go, it turns on as fast as it was moved and comes to rest on its front or its back.
  const letGo = () => {
    const g = grip.current;
    setHeld(false);
    sleeve.current?.style.removeProperty('--tip');
    if (!g.moved) over(); else setTurn(Math.round((turn + g.speed * 130 - REST) / 180) * 180 + REST);
  };
  // The disc comes out on one side, so sleeve and disc move over to stay in the middle together.
  const aside = out ? -20 * Math.cos((turn * Math.PI) / 180) : 0;
  return (
    <div className={styles.show}>
      <div className={styles.stage} role="img" aria-label={art ? `Artwork: ${album || title}` : `The sleeve of ${title}`}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); grip.current = { x: e.clientX, y: e.clientY, turn, moved: false, last: e.clientX, when: e.timeStamp, speed: 0 }; straighten(); setHeld(true); }}
        onPointerMove={(e) => {
          if (!held) { if (e.pointerType === 'mouse') lean(e); return; }
          const g = grip.current, by = e.clientX - g.x;
          if (Math.abs(by) > 4) g.moved = true;
          if (!g.moved) return;
          g.speed = g.speed * 0.5 + ((e.clientX - g.last) / Math.max(1, e.timeStamp - g.when)) * 0.3;
          g.last = e.clientX; g.when = e.timeStamp;
          sleeve.current?.style.setProperty('--tip', `${Math.max(-24, Math.min(24, (g.y - e.clientY) * 0.15)).toFixed(1)}deg`);
          setTurn(g.turn + by * 0.6);
        }}
        onPointerUp={letGo} onPointerCancel={() => { grip.current.moved = true; letGo(); }} onPointerLeave={straighten}>
        <div ref={sleeve} className={styles.sleeve} data-held={held || undefined} data-out={out || undefined} style={{ transform: `translateX(${aside.toFixed(2)}%) rotateX(calc(4deg + var(--rx, 0deg) + var(--tip, 0deg))) rotateY(calc(${turn.toFixed(1)}deg + var(--ry, 0deg)))` }}>
          <span className={styles.front}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {art ? <img src={art} alt="" draggable={false} /> : <svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="38" /><circle cx="50" cy="50" r="29" /><circle cx="50" cy="50" r="13" /><circle cx="50" cy="50" r="1.2" /></svg>}
            <i className={styles.glare} />
          </span>
          <span className={styles.edge} /><span className={styles.edge} data-right />
          <span className={styles.back}>
            <b>{title}</b>
            {artist && <i>{artist}</i>}
            {album && album !== title && <i>{album}{place ? `, track ${place}` : ''}</i>}
            {note && <i>{note}</i>}
            <small>{number}<br />Studia Medio</small>
          </span>
          <span className={styles.disc}><i style={art ? { backgroundImage: `url("${art}")` } : undefined} /></span>
        </div>
      </div>
      <p className={styles.turn}><button type="button" onClick={over}>Turn it over</button>, or drag it round</p>
    </div>
  );
}

// A set's tracklist under the player: a line jumps to its place, and the one that plays is marked.
// (Only the number of the line is followed, so the list is not drawn again every second.)
function Lines({ track, tracks }: { track: Playable; tracks: Playable[] }) {
  const line = useNowPlaying((s) => (s.track?.file === track.file && (s.playing || s.at > 0) ? lineAt(track.tracklist, s.at) : -1));
  return <Tracklist lines={track.tracklist!} playing={line} onChoose={(at) => playFrom(track, tracks, at)} />;
}

// The music goes on when this is put away or left: every page has the way to pause it.
export default function NowPlaying({ tracks }: { tracks: Playable[] }) {
  const loaded = useNowPlaying((s) => s.track), playing = useNowPlaying((s) => s.playing), failed = useNowPlaying((s) => s.failed);
  const at = Math.max(0, tracks.findIndex((t) => t.file === loaded?.file)), track = tracks[at];
  const record = track ?? FIRST_RECORD, { title, artist, album, note, link } = record;
  return (
    <div className={styles.now}>
      <Sleeve key={track?.file} record={record} number={catalogue(at)} out={playing} />
      <div className={styles.about}>
        <p>{catalogue(at)}</p>
        <h2>{title}</h2>
        <p>{[artist, album !== title && album].filter(Boolean).join(', ')}</p>
        {note && <p>{note}</p>}
        {track && <div className={styles.player} data-player>
          <button type="button" className={styles.play} onClick={() => (playing ? pause() : play(track, tracks))}>{playing ? 'Pause' : 'Play'}</button>
          <Time />
        </div>}
        <p role="status">{failed ? 'This recording could not be loaded. Press Play to try again.' : ''}</p>
        {track?.tracklist?.length ? <Lines track={track} tracks={tracks} /> : null}
        {link && <p><a href={link} target="_blank" rel="noopener noreferrer">{linkWords(link)}</a></p>}
        {tracks.length > 1 && (
          <ol className={styles.list} aria-label="Every record: choose one to play it" data-player>
            {tracks.map((t, i) => (
              <li key={t.file}>
                <button type="button" aria-current={i === at || undefined} onClick={() => { if (i !== at || !playing) play(t, tracks); }}>
                  <small>{catalogue(i)}</small><span>{t.title}</span><small>{[t.artist, t.set && 'DJ set'].filter(Boolean).join(', ')}</small>
                </button>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
