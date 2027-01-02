'use client';
// The Designer's "Bring in a playlist" page (this Mac only). A playlist exported with Exportify is
// read here, the release behind each song is looked up (lib/playlistImport.ts), and the ones that
// are ticked are added to Heard as not rated. Nothing is added without a tick, and a release that is
// in Heard already says which one it matches and is only added again when it is ticked on purpose.
import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import home from '@/components/photobook/designer.module.css';
import { byline, KIND_NAME, KINDS, matchOf, matchWords, type Kind, type Log, type Release } from '@/lib/listeningLog';
import { byArtist, groupsOf, joined, songsOf, toRelease, type Asked, type Piece } from '@/lib/playlistImport';
import { colorsOfCover } from './coverColors';
import styles from './designer.module.css';
import { today } from './today';

const minutes = (artists: number) => { const n = Math.max(1, Math.round((artists * 8) / 60)); return n === 1 ? 'a minute' : `${n} minutes`; };

export default function PlaylistImport({ start }: { start: Log }) {
  const [log, setLog] = useState(start);
  const [file, setFile] = useState('');
  const [songs, setSongs] = useState(0);
  const [asked, setAsked] = useState<Asked[]>([]);
  const [at, setAt] = useState(0);            // how many artists have been looked up
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [off, setOff] = useState<Record<string, boolean>>({});   // a tick taken away, or put on one that starts without it
  const [kinds, setKinds] = useState<Record<string, Kind>>({});
  const [busy, setBusy] = useState<'' | 'looking' | 'adding'>('');
  const [said, setSaid] = useState('');
  const stop = useRef(false);

  const choose = async (chosen: File | undefined) => {
    if (!chosen) return;
    try {
      const all = songsOf(await chosen.text()), artists = byArtist(groupsOf(all));
      setFile(chosen.name); setSongs(all.length); setAsked(artists); setAt(0); setPieces([]); setOff({}); setKinds({});
      setSaid(`${all.length} songs by ${artists.length} artists. Looking them up takes about ${minutes(artists.length)}.`);
    } catch (error) { setSaid(error instanceof Error ? error.message : 'That file could not be read'); }
  };

  const look = async () => {
    stop.current = false; setBusy('looking'); setSaid('');
    let i = at;
    try {
      for (; i < asked.length && !stop.current; i++) {
        const answer = await fetch('/api/listening-log/playlist', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(asked[i]) });
        if (!answer.ok) throw new Error(await answer.text());
        const found: Piece[] = await answer.json();
        setPieces((had) => joined([...had, ...found])); setAt(i + 1);
      }
      setSaid(i >= asked.length ? 'All looked up. Untick what you do not want, then add the rest.' : 'Stopped. Carry on when you like.');
    } catch (error) { setSaid(`${error instanceof Error ? error.message : 'Something went wrong'}. Stopped at ${asked[i]?.artist}.`); } finally { setBusy(''); }
  };

  const shown = useMemo(() => pieces.map((p) => {
    const piece = kinds[p.key] ? { ...p, kind: kinds[p.key] } : p, had = matchOf(piece, log.releases);
    // Ticked from the start, unless it is in Heard already or was not found in Apple Music: those are ticked by hand.
    return { piece, had, release: toRelease(piece, today()), ticked: had || p.unsure ? off[p.key] === false : off[p.key] !== true };
  }), [pieces, kinds, off, log]);
  const ticked = shown.filter((s) => s.ticked);

  const add = async () => {
    setBusy('adding'); setSaid('');
    let done = 0, repeats = 0;
    try {
      for (const { release, had } of ticked) {
        const colors = release.cover ? await colorsOfCover(release.cover).catch(() => undefined) : undefined;
        // (One that is in Heard already was ticked on purpose, and says so.)
        const answer = await fetch(`/api/listening-log${had ? '?twice=1' : ''}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...release, colors } satisfies Partial<Release>) });
        if (answer.status === 409) { repeats++; continue; } // in Heard already: left as it is
        if (!answer.ok) throw new Error(`${release.title}: ${await answer.text()}`);
        setLog(await answer.json()); done++;
      }
      setSaid(`Added ${done} to Heard as not rated.${repeats ? ` ${repeats} left out: in Heard already.` : ''}`);
    } catch (error) { setSaid(`${error instanceof Error ? error.message : 'Something went wrong'}. Added ${done} before that.`); } finally { setBusy(''); }
  };

  return (
    <main className={`${home.home} ${styles.page}`}>
      <h1>Bring in a playlist</h1>
      <nav className={home.links}>
        <Link href="/designer/log">Heard in the Designer</Link>
        <Link href="/heard">See Heard on this Mac</Link>
      </nav>
      <p className={styles.note}>Export a Spotify playlist as a CSV file with Exportify and choose the file here. Each song&rsquo;s release is looked up in Apple Music: a deluxe edition gives way to the regular one, and a single goes under its album or EP when there is one. Nothing is added to Heard until you say so.</p>
      <p className={styles.said} role="status">{said}</p>

      <section className={styles.box}>
        <h2>The playlist</h2>
        <div className={styles.paste}>
          <label>CSV file from Exportify <input type="file" accept=".csv,text/csv" disabled={Boolean(busy)} onChange={(e) => choose(e.target.files?.[0])} /></label>
          {busy === 'looking'
            ? <button type="button" onClick={() => { stop.current = true; }}>Stop</button>
            : <button type="button" className={styles.main} onClick={look} disabled={!asked.length || at >= asked.length || Boolean(busy)}>{at ? 'Carry on' : 'Look up the releases'}</button>}
        </div>
        {asked.length > 0 && (
          <p className={styles.progress}>
            <progress max={asked.length} value={at} aria-label="Artists looked up" />
            <span>{file}: {songs} songs. {at} of {asked.length} artists looked up{busy === 'looking' && asked[at] ? `, now ${asked[at].artist}` : ''}.</span>
          </p>
        )}
      </section>

      {shown.length > 0 && (
        <section className={styles.box}>
          <h2>{shown.length} releases found</h2>
          <p className={styles.bar}>
            <button type="button" className={styles.main} onClick={add} disabled={!ticked.length || Boolean(busy)}>{busy === 'adding' ? 'Adding…' : `Add ${ticked.length} to Heard as not rated`}</button>
            <button type="button" onClick={() => setOff(Object.fromEntries(shown.filter((s) => !s.had).map((s) => [s.piece.key, false])))} disabled={Boolean(busy)} title="Not the ones that are in Heard already">Tick all that are new</button>
            <button type="button" onClick={() => setOff(Object.fromEntries(pieces.map((p) => [p.key, true])))} disabled={Boolean(busy)}>Untick all</button>
            <small>{shown.filter((s) => s.had).length} in Heard already, {shown.filter((s) => s.piece.unsure).length} to check by hand.</small>
          </p>
          <ul className={styles.found}>
            {shown.map(({ piece, had, release, ticked: on }) => (
              <li key={piece.key} data-had={(had && !on) || undefined}>
                <input type="checkbox" checked={on} disabled={Boolean(busy)} aria-label={`Add ${piece.title} by ${piece.artist}`} onChange={(e) => setOff((o) => ({ ...o, [piece.key]: !e.target.checked }))} />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {piece.cover ? <img src={piece.cover} alt="" loading="lazy" /> : <span />}
                <span>
                  <b>{piece.title}</b><br />
                  <small>{byline({ artist: piece.artist, others: release.others })}. {release.genres?.join(' and ')}, {piece.year}.</small><br />
                  <small>{piece.songs.length === 1 ? 'Song' : `${piece.songs.length} songs`}: {piece.songs.map((s) => s.title).join(', ')}</small>
                  {piece.notes.length > 0 && <><br /><small className={styles.flag}>{piece.notes.join('. ')}.</small></>}
                  {had && <><br /><small className={styles.flag}>{matchWords(had)}. <Link href={`/designer/log?change=${had.release.id}`} target="_blank">Change that one</Link>. {on ? 'It will be added again, as a release of its own.' : 'Tick it to add it again anyway.'}</small></>}
                </span>
                <select value={piece.kind} disabled={Boolean(busy)} aria-label={`Kind of ${piece.title}`} onChange={(e) => setKinds((k) => ({ ...k, [piece.key]: e.target.value as Kind }))}>
                  {KINDS.map((k) => <option key={k} value={k}>{KIND_NAME[k]}</option>)}
                </select>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
