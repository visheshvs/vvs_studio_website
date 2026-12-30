'use client';
// The Designer's rating page (this Mac only): the releases that are not rated yet, one at a time.
// Type a rating and press Enter: it is saved and the next one comes. A skipped one goes to the back.
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import home from '@/components/photobook/designer.module.css';
import { byline, genresOf, inOrder, KIND_NAME, KINDS, PLACE_NAME, PLACES, ratingOf, type Kind, type Log, type Release } from '@/lib/listeningLog';
import styles from './designer.module.css';
import { today } from './today';

export default function RateQueue({ start }: { start: Log }) {
  const [log, setLog] = useState(start);
  const [kind, setKind] = useState<Kind | 'all'>('all');
  const [genre, setGenre] = useState('');
  const [skipped, setSkipped] = useState<string[]>([]);  // the order they were skipped in
  const [again, setAgain] = useState('');                // one just rated, brought back to be changed
  const [last, setLast] = useState('');
  const [rating, setRating] = useState('');
  const [heart, setHeart] = useState(false);
  const [thoughts, setThoughts] = useState('');
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState('');
  const field = useRef<HTMLInputElement>(null);

  const waiting = useMemo(() => log.releases.filter((r) => r.rating === null), [log]);
  const queue = useMemo(() => {
    const fits = inOrder(waiting.filter((r) => (kind === 'all' || r.kind === kind) && (!genre || r.genres.includes(genre))), 'new');
    return [...fits.filter((r) => !skipped.includes(r.id)), ...skipped.flatMap((id) => fits.filter((r) => r.id === id))];
  }, [waiting, kind, genre, skipped]);
  const now: Release | undefined = log.releases.find((r) => r.id === again) ?? queue[0];
  const before = log.releases.find((r) => r.id === last);

  // Another release on the page: its own words and rating, ready to type.
  useEffect(() => {
    setRating(now?.rating == null ? '' : now.rating.toFixed(1)); setHeart(Boolean(now?.heart)); setThoughts(now?.thoughts ?? '');
    field.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now?.id]);

  // As in the Designer (LogDesigner): come back to, it reads the log again, unless something is typed here.
  const idle = !busy && !again && !rating && heart === Boolean(now?.heart) && thoughts === (now?.thoughts ?? ''), here = useRef(idle);
  useEffect(() => { here.current = idle; });
  useEffect(() => {
    const reread = async () => {
      if (document.hidden || !here.current) return;
      const answer = await fetch('/api/listening-log?all=1').catch(() => null); // (null: the server is not running)
      if (!answer?.ok) return;
      const fresh: Log = await answer.json();
      if (here.current) setLog(fresh);
    };
    addEventListener('focus', reread); document.addEventListener('visibilitychange', reread);
    return () => { removeEventListener('focus', reread); document.removeEventListener('visibilitychange', reread); };
  }, []);

  const number = Number(rating), good = rating.trim() !== '' && number >= 0 && number <= 10;
  const save = async () => {
    if (!now || busy) return;
    if (!good) return setSaid('Type a rating from 0 to 10, or skip it.');
    setBusy(true); setSaid('');
    try {
      const answer = await fetch('/api/listening-log', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...now, rating: number, heart, thoughts, rated: today() } satisfies Release) });
      if (!answer.ok) throw new Error(await answer.text());
      const kept: Log = await answer.json(), saved = kept.releases.find((r) => r.id === now.id)!;
      setLog(kept); setLast(now.id); setAgain(''); setSkipped((s) => s.filter((id) => id !== now.id));
      setSaid(`${saved.title}: ${ratingOf(saved)}, saved.`);
    } catch (error) { setSaid(error instanceof Error ? error.message : 'Something went wrong'); } finally { setBusy(false); }
  };
  const skip = () => {
    if (!now) return;
    if (again) setAgain(''); else setSkipped((s) => [...s.filter((id) => id !== now.id), now.id]);
    setSaid('');
  };

  const total = log.releases.length, done = total - waiting.length;
  return (
    <main className={`${home.home} ${styles.page}`}>
      <h1>Rate what is waiting</h1>
      <nav className={home.links}>
        <Link href="/designer/log">Heard in the Designer</Link>
        <Link href="/heard">See Heard on this Mac</Link>
      </nav>
      <p className={styles.progress}>
        <progress max={total || 1} value={done} aria-label="Releases rated" />
        <span>{done} of {total} rated, {waiting.length} waiting.</span>
      </p>
      <p className={styles.said} role="status">
        {said}{before && !again && <> <button type="button" onClick={() => setAgain(before.id)}>Change {before.title}</button></>}
      </p>

      <section className={styles.box}>
        <div className={styles.bar}>
          <label>Kind <select value={kind} onChange={(e) => { setKind(e.target.value as Kind | 'all'); setAgain(''); }}><option value="all">Every kind</option>{KINDS.map((k) => <option key={k} value={k}>{KIND_NAME[k]}</option>)}</select></label>
          <label>Genre <select value={genre} onChange={(e) => { setGenre(e.target.value); setAgain(''); }}><option value="">Every genre</option>{genresOf(waiting).map((g) => <option key={g}>{g}</option>)}</select></label>
          <small>{queue.length} in this pile</small>
        </div>
        {!now ? <p>{waiting.length ? 'Nothing waiting with this kind and genre.' : 'Everything is rated.'}</p> : (
          <form className={styles.rate} onSubmit={(e) => { e.preventDefault(); save(); }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {now.cover ? <img key={now.id} src={now.cover} alt="" /> : <span />}
            <div>
              <h2>{now.title}</h2>
              <p>{byline(now)}<br /><small>{KIND_NAME[now.kind]}, {now.genres.join(' and ')}, {now.year}</small></p>
              <p className={home.links}>{PLACES.filter((p) => now.links[p]).map((p) => <a key={p} href={now.links[p]} target="_blank" rel="noreferrer">Listen on {PLACE_NAME[p]}</a>)}</p>
              <div className={styles.score}>
                <label>Rating, 0 to 10 <input ref={field} type="number" min={0} max={10} step={0.1} value={rating} onChange={(e) => setRating(e.target.value)} /></label>
                <input type="range" min={0} max={10} step={0.1} value={good ? number : 5} data-empty={!good || undefined} aria-label="Rating" onChange={(e) => setRating(Number(e.target.value).toFixed(1))} />
              </div>
              <label className={styles.check}><input type="checkbox" checked={heart} onChange={(e) => setHeart(e.target.checked)} /> Loved it (heart)</label>
              <label>Thoughts <textarea rows={3} value={thoughts} onChange={(e) => setThoughts(e.target.value)} /></label>
              <div className={styles.bar}>
                <button type="submit" className={styles.main} disabled={busy}>{again ? 'Save and go back' : 'Save and next'}</button>
                <button type="button" onClick={skip} disabled={busy}>{again ? 'Leave as it was' : 'Skip for now'}</button>
                <Link href={`/designer/log?change=${now.id}`}>Change its details</Link>
              </div>
            </div>
          </form>
        )}
      </section>
      <p className={styles.note}>Press Enter in the rating to save it and go on. A skipped release goes to the back of the pile and stays not rated.</p>
    </main>
  );
}
