'use client';
// The top of a year in the Designer: two lists made by hand. Any number of releases are ticked at once,
// and join the list in the order they were ticked.
import { useState } from 'react';
import { byline, inOrder, KIND_NAME, ratingOf, startTop, whichOf, WHICH_NAME, yearsOf, type Log, type Release, type Which } from '@/lib/listeningLog';
import styles from './designer.module.css';

type Keep = (tops: Log['tops'], done: string) => Promise<boolean>;

function TopList({ which, year, log, busy, keep }: { which: Which; year: number; log: Log; busy: boolean; keep: Keep }) {
  const [ticked, setTicked] = useState<string[]>([]);
  const [words, setWords] = useState('');
  const top = log.tops[String(year)] ?? { albums: [], singles: [] }, list = top[which];
  const save = (ids: string[], done = `Saved the top ${WHICH_NAME[which]} of ${year}.`) => keep({ ...log.tops, [String(year)]: { ...top, [which]: ids } }, done);
  const move = (at: number, by: number) => { const ids = [...list]; [ids[at], ids[at + by]] = [ids[at + by], ids[at]]; save(ids); };
  const rest = inOrder(log.releases.filter((r) => r.year === year && whichOf(r.kind) === which && !list.includes(r.id)), 'rating');
  const shown = rest.filter((r) => `${byline(r)} ${r.title}`.toLowerCase().includes(words.trim().toLowerCase()));
  const chosen = ticked.filter((id) => rest.some((r) => r.id === id));
  const flip = (r: Release) => setTicked(chosen.includes(r.id) ? chosen.filter((id) => id !== r.id) : [...chosen, r.id]);
  const add = async () => { if (await save([...list, ...chosen], `Added ${chosen.length} to the top ${WHICH_NAME[which]} of ${year}.`)) setTicked([]); };
  const rated = startTop(log.releases, year, which);

  return (
    <div>
      <h3>Top {WHICH_NAME[which]} of {year}</h3>
      {list.length === 0 ? <p className={styles.hint}>Nothing on this list yet.</p> : (
        <ol className={styles.top}>
          {list.map((id, at) => {
            const r = log.releases.find((x) => x.id === id);
            return (
              <li key={id}>
                <b>{at + 1}</b>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {r?.cover ? <img src={r.cover} alt="" loading="lazy" /> : <span className={styles.noCover} />}
                <span className={styles.name}><b>{r?.title ?? id}</b><small>{r && `${byline(r)}, ${ratingOf(r)}`}</small></span>
                <button type="button" aria-label={`Move ${r?.title} up`} disabled={busy || at === 0} onClick={() => move(at, -1)}>↑</button>
                <button type="button" aria-label={`Move ${r?.title} down`} disabled={busy || at === list.length - 1} onClick={() => move(at, 1)}>↓</button>
                <button type="button" aria-label={`Take ${r?.title} off the list`} disabled={busy} onClick={() => save(list.filter((x) => x !== id))}>✕</button>
              </li>
            );
          })}
        </ol>
      )}
      {rest.length > 0 && (
        <>
          <div className={styles.bar}>
            <button type="button" className={styles.main} disabled={!chosen.length || busy} onClick={add}>{chosen.length ? `Add ${chosen.length} to the list` : 'Tick releases to add'}</button>
            {chosen.length > 0 && <button type="button" onClick={() => setTicked([])}>Untick</button>}
            <input type="search" value={words} onChange={(e) => setWords(e.target.value)} placeholder="Artist or title" aria-label={`Search what can join the top ${WHICH_NAME[which]}`} />
            <button type="button" disabled={busy || !rated.length} title={rated.length ? undefined : `No ${WHICH_NAME[which]} of ${year} are rated yet`} onClick={() => (list.length === 0 || confirm('Replace this list with the year\'s releases in order of rating?')) && save(rated)}>Start from the ratings</button>
          </div>
          <ul className={styles.picker}>
            {shown.map((r) => {
              const at = chosen.indexOf(r.id);
              return (
                <li key={r.id}>
                  <button type="button" aria-pressed={at >= 0} onClick={() => flip(r)}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {r.cover ? <img src={r.cover} alt="" loading="lazy" /> : <span className={styles.noCover} />}
                    <span className={styles.name}><b>{r.title}</b><small>{byline(r)}</small><small>{KIND_NAME[r.kind]}, {r.rating === null ? 'not rated' : ratingOf(r)}{r.heart && ' ♥'}</small></span>
                    <i aria-hidden="true">{at >= 0 && list.length + at + 1}</i>
                  </button>
                </li>
              );
            })}
          </ul>
          {shown.length === 0 && <p className={styles.hint}>Nothing matches.</p>}
        </>
      )}
      {rest.length === 0 && list.length === 0 && <p className={styles.hint}>There are no {WHICH_NAME[which]} from {year} in Heard.</p>}
    </div>
  );
}

export default function TopLists({ log, busy, keep }: { log: Log; busy: boolean; keep: Keep }) {
  const years = yearsOf(log.releases), now = new Date().getFullYear();
  const [picked, setYear] = useState(0);
  const year = years.includes(picked) ? picked : years.find((y) => y <= now) ?? years[0];
  return (
    <section className={styles.box}>
      <h2>Top of the year</h2>
      {year === undefined ? <p className={styles.hint}>Add a release first.</p> : (
        <>
          <div className={styles.bar} role="group" aria-label="Year">{years.map((y) => <button key={y} type="button" aria-pressed={y === year} onClick={() => setYear(y)}>{y}</button>)}</div>
          <p className={styles.hint}>Tick as many as you like. They join the list in the order you tick them, and can be moved after.</p>
          <div className={styles.tops}>
            {(['albums', 'singles'] as Which[]).map((which) => <TopList key={`${which}${year}`} which={which} year={year} log={log} busy={busy} keep={keep} />)}
          </div>
        </>
      )}
    </section>
  );
}
