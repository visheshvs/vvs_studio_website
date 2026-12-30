'use client';
// The top of a year in the Designer: two lists made by hand. Any number of releases are ticked at once,
// and join the list in the order they were ticked. The lists are saved from the bar with everything else.
import { useState } from 'react';
import { byline, ratingOf, startTop, topName, whichOf, WHICH_NAME, yearsOf, type Log, type Release, type Which } from '@/lib/listeningLog';
import { sortBy, SORT_NAME, type SortBy } from '@/lib/listSort';
import KindChip from './KindChip';
import styles from './designer.module.css';

const SORTS = Object.keys(SORT_NAME) as SortBy[];
type Keep = (tops: Log['tops']) => void;

function TopList({ which, year, log, saved, keep }: { which: Which; year: number; log: Log; saved: Log['tops']; keep: Keep }) {
  const [ticked, setTicked] = useState<string[]>([]);
  const [words, setWords] = useState('');
  const [by, setBy] = useState<SortBy>('rating');
  const [others, setOthers] = useState(false); // releases of other years too
  const top = log.tops[String(year)] ?? { albums: [], singles: [] }, list = top[which];
  const save = (ids: string[]) => keep({ ...log.tops, [String(year)]: { ...top, [which]: ids } });
  // On the site or not, as it will be and as it was last saved.
  const out = Boolean(list.length && top.published?.includes(which)), was = Boolean(saved[String(year)]?.published?.includes(which));
  const publish = () => keep({ ...log.tops, [String(year)]: { ...top, published: out ? top.published?.filter((w) => w !== which) : [...(top.published ?? []), which] } });
  const sortList = (how: SortBy) => save(sortBy(list.flatMap((id) => log.releases.find((r) => r.id === id) ?? []), how).map((r) => r.id));
  const move = (at: number, by: number) => { const ids = [...list]; [ids[at], ids[at + by]] = [ids[at + by], ids[at]]; save(ids); };
  const free = sortBy(log.releases.filter((r) => whichOf(r.kind) === which && !list.includes(r.id)), by);
  const rest = free.filter((r) => others || r.year === year);
  const shown = rest.filter((r) => `${byline(r)} ${r.title}`.toLowerCase().includes(words.trim().toLowerCase()));
  const chosen = ticked.filter((id) => rest.some((r) => r.id === id));
  const flip = (r: Release) => setTicked((all) => (all.includes(r.id) ? all.filter((id) => id !== r.id) : [...all, r.id]));
  // The year itself first, then the others, newest first.
  const groups = [year, ...yearsOf(shown).filter((y) => y !== year)].map((y) => ({ y, of: shown.filter((r) => r.year === y) })).filter((g) => g.of.length);
  const inTurn = groups.flatMap((g) => g.of), scored = inTurn.filter((r) => r.rating !== null);
  const tick = (more: Release[]) => setTicked([...new Set([...chosen, ...more.map((r) => r.id)])]);
  const add = () => { save([...list, ...chosen]); setTicked([]); };
  const rated = startTop(log.releases, year, which);

  return (
    <div>
      <h3>{topName(year, which, list.length)}</h3>
      {(list.length > 0 || was) && (
        <div className={styles.bar}>
          <span className={styles.status} data-out={out || undefined}>{out ? 'Published' : 'Draft'}</span>
          <button type="button" disabled={!list.length} onClick={publish}>{out ? 'Unpublish' : 'Publish'}</button>
          {out && was && <a href={`/heard?top=${year}-${which}`} target="_blank" rel="noreferrer">See it in Heard</a>}
          <small>{out !== was ? 'Save to keep this.' : out ? 'It is in the filters of Heard. Saved changes to it show there too.' : 'Kept here only. Visitors do not see it.'}</small>
        </div>
      )}
      {list.length > 1 && (
        <div className={styles.bar} role="group" aria-label="Put this list in order of">
          <small>Sort this list by</small>
          {SORTS.map((s) => <button key={s} type="button" onClick={() => sortList(s)}>{SORT_NAME[s]}</button>)}
        </div>
      )}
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
                <button type="button" aria-label={`Move ${r?.title} up`} disabled={at === 0} onClick={() => move(at, -1)}>↑</button>
                <button type="button" aria-label={`Move ${r?.title} down`} disabled={at === list.length - 1} onClick={() => move(at, 1)}>↓</button>
                <button type="button" aria-label={`Take ${r?.title} off the list`} onClick={() => save(list.filter((x) => x !== id))}>✕</button>
              </li>
            );
          })}
        </ol>
      )}
      {free.length > 0 && (
        <>
          <div className={styles.bar}>
            <button type="button" className={styles.main} disabled={!chosen.length} onClick={add}>{chosen.length ? `Add ${chosen.length} to the list` : 'Tick releases to add'}</button>
            <button type="button" disabled={!shown.length} onClick={() => tick(inTurn)}>Select all ({shown.length})</button>
            <button type="button" disabled={!scored.length} onClick={() => tick(scored)}>Select rated ({scored.length})</button>
            <button type="button" disabled={!chosen.length} onClick={() => setTicked([])}>Clear selection</button>
            <input type="search" value={words} onChange={(e) => setWords(e.target.value)} placeholder="Artist or title" aria-label={`Search what can join the top ${WHICH_NAME[which]}`} />
            <button type="button" disabled={!rated.length} title={rated.length ? undefined : `No ${WHICH_NAME[which]} of ${year} are rated yet`} onClick={() => (list.length === 0 || confirm('Replace this list with the year\'s releases in order of rating?')) && save(rated)}>Start from the ratings</button>
            <label className={styles.check}>Sort by
              <select value={by} onChange={(e) => setBy(e.target.value as SortBy)}>{SORTS.map((s) => <option key={s} value={s}>{SORT_NAME[s]}</option>)}</select>
            </label>
            <label className={styles.check}><input type="checkbox" checked={others} onChange={(e) => setOthers(e.target.checked)} /> Show other years</label>
          </div>
          {groups.length > 0 && <div className={styles.picker}>{groups.map((g) => (
          <div key={g.y}>
          {others && <h4>{g.y}</h4>}
          <ul>
            {g.of.map((r) => {
              const at = chosen.indexOf(r.id);
              return (
                <li key={r.id}>
                  <button type="button" aria-pressed={at >= 0} onClick={() => flip(r)}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {r.cover ? <img src={r.cover} alt="" loading="lazy" /> : <span className={styles.noCover} />}
                    <span className={styles.name}><b>{r.title}</b><small>{byline(r)}</small><small><KindChip kind={r.kind} /> {r.rating === null ? 'not rated' : ratingOf(r)}{r.heart && ' ♥'}</small></span>
                    <i aria-hidden="true">{at >= 0 && list.length + at + 1}</i>
                  </button>
                </li>
              );
            })}
          </ul>
          </div>
          ))}</div>}
          {shown.length === 0 && <p className={styles.hint}>{words.trim() ? 'Nothing matches.' : `Nothing else from ${year}.`}</p>}
        </>
      )}
      {free.length === 0 && list.length === 0 && <p className={styles.hint}>There are no {WHICH_NAME[which]} in Heard.</p>}
    </div>
  );
}

export default function TopLists({ log, saved, keep }: { log: Log; saved: Log['tops']; keep: Keep }) {
  const years = yearsOf(log.releases), now = new Date().getFullYear();
  const [picked, setYear] = useState(0);
  const year = years.includes(picked) ? picked : years.find((y) => y <= now) ?? years[0];
  return (
    <section className={styles.box}>
      <h2>Top of the year</h2>
      {year === undefined ? <p className={styles.hint}>Add a release first.</p> : (
        <>
          <div className={styles.bar} role="group" aria-label="Year">{years.map((y) => <button key={y} type="button" aria-pressed={y === year} onClick={() => setYear(y)}>{y}</button>)}</div>
          <p className={styles.hint}>Tick as many as you like. They join the list in the order you tick them, and can be moved after. A list is a draft until you publish it.</p>
          <div className={styles.tops}>
            {(['albums', 'singles'] as Which[]).map((which) => <TopList key={`${which}${year}`} which={which} year={year} log={log} saved={saved} keep={keep} />)}
          </div>
        </>
      )}
    </section>
  );
}
