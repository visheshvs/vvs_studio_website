'use client';
// Every release in the Designer, each with the boxes that are filled in by hand. A changed row is marked
// until it is saved, with everything else, from the bar at the foot of the window. The unsaved rows live
// in LogDesigner, so that a filter or a search never loses them. Several rows can be ticked and given
// a genre, a tag or a kind together: those changes wait for the same save button.
import Link from 'next/link';
import { memo, useCallback, useMemo, useState } from 'react';
import { byline, GENRES, inOrder, KIND_NAME, KINDS, matches, PLACE_NAME, PLACES, ratingOf, toCheck, type Kind, type Release, type Shift } from '@/lib/listeningLog';
import { editOf, type Edit } from '@/lib/releaseEdit';
import { sortBy, SORT_NAME, type SortBy } from '@/lib/listSort';
import KindChip from './KindChip';
import styles from './designer.module.css';
import { today } from './today';

export type State = 'saved' | { bad: string };
// What is done to every ticked release at once.
export type Bulk = { act: 'addGenre' | 'dropGenre' | 'addTag' | 'dropTag' | 'kind'; value: string };
type Acts = { onEdit: (r: Release, change: Partial<Edit>) => void; onUndo: (id: string) => void; onOpen: (r: Release) => void; onAlbum: (r: Release) => void; onRemove: (r: Release) => void };

const Row = memo(function Row({ r, edit, shift, state, open, day, ticked, onTick, onEdit, onUndo, onOpen, onAlbum, onRemove }: { r: Release; edit?: Edit; shift?: Shift; state?: State; open: boolean; day: string; ticked: boolean; onTick: (id: string, on: boolean) => void } & Acts) {
  const e = edit ?? editOf(r), bad = typeof state === 'object' ? state.bad : '', of = `of ${r.title}`;
  const check = toCheck({ check: e.check || undefined, coming: e.coming }, day), out = !e.check && check;
  return (
    <li data-state={bad ? 'bad' : edit || shift ? 'changed' : state === 'saved' ? 'saved' : undefined} data-ticked={ticked || undefined}>
      <input type="checkbox" className={styles.tick} checked={ticked} disabled={open} aria-label={`Choose ${r.title} by ${r.artist}`} onChange={(ev) => onTick(r.id, ev.target.checked)} />
      <fieldset className={styles.row} disabled={open}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {r.cover ? <img src={r.cover} alt="" loading="lazy" /> : <span className={styles.noCover} />}
        <span className={styles.name}>
          <b>{r.title}</b><small>{byline(r)}</small><small><KindChip kind={shift?.kind ?? r.kind} /> {(shift?.genres ?? r.genres).join(' and ')}, {r.year}</small>
          <small className={styles.places}>{PLACES.filter((p) => r.links[p]).map((p) => <a key={p} href={r.links[p]} target="_blank" rel="noreferrer">{PLACE_NAME[p]}</a>)}</small>
        </span>
        <input className={styles.rating} type="number" min={0} max={10} step={0.1} placeholder={ratingOf({ rating: null })} aria-label={`Rating ${of}`} value={e.rating} onChange={(ev) => onEdit(r, { rating: ev.target.value })} />
        <button type="button" className={styles.heart} aria-pressed={e.heart} aria-label={`Loved ${r.title}`} title="Loved it" onClick={() => onEdit(r, { heart: !e.heart })}>{e.heart ? '♥' : '♡'}</button>
        <input className={styles.day} type="date" aria-label={`Date ${of}`} value={e.rated} onChange={(ev) => onEdit(r, { rated: ev.target.value })} />
        <input className={styles.tags} placeholder="Tags, with commas" aria-label={`Tags ${of}`} value={e.tags} onChange={(ev) => onEdit(r, { tags: ev.target.value })} />
        <textarea className={styles.thoughts} rows={1} placeholder="Thoughts" aria-label={`Thoughts on ${r.title}`} value={e.thoughts} onChange={(ev) => onEdit(r, { thoughts: ev.target.value })} />
        <span className={styles.acts}>
          {(edit || shift) && <button type="button" onClick={() => onUndo(r.id)}>Undo</button>}
          <button type="button" onClick={() => onOpen(r)}>Details</button>
          <button type="button" onClick={() => onRemove(r)} aria-label={`Remove ${r.title}`} title="Take it out of Heard">✕</button>
        </span>
        {open ? <small className={styles.under}>Open in the form at the top.</small> : bad ? <small className={`${styles.under} ${styles.bad}`} role="alert">Not saved. {bad}</small>
          : check ? (
            <small className={`${styles.under} ${styles.flag}`}>
              ⚑ {check}. {out
                ? <><button type="button" onClick={() => onAlbum(r)}>Make it the album</button><button type="button" onClick={() => onEdit(r, { coming: undefined })}>Keep the single</button></>
                : <button type="button" onClick={() => onEdit(r, { check: '' })}>It is right</button>}
            </small>
          ) : r.check ? <small className={styles.under}>Checked. Save to keep it.</small>
            : e.coming && <small className={styles.under}>On {e.coming.title}, out {e.coming.date}. It stays a single until then.</small>}
      </fieldset>
    </li>
  );
});

const SHOWN = { all: 'All', rated: 'Rated', waiting: 'Not rated', check: 'To check' };
type Show = keyof typeof SHOWN;
export default function ReleaseList({ releases, edits, shifts, states, open, finding, onFind, onBulk, ...acts }: {
  releases: Release[]; edits: Record<string, Edit>; shifts: Record<string, Shift>; states: Record<string, State>; open?: string; finding: string; onFind: () => void;
  onBulk: (ids: string[], what: Bulk) => void;
} & Acts) {
  const [show, setShow] = useState<Show>('all');
  const [kinds, setKinds] = useState<Kind[]>([]); // none is all of them
  const [by, setBy] = useState<SortBy | 'new'>('new');
  const [words, setWords] = useState('');
  const [ticks, setTicks] = useState<Record<string, true>>({});  // the releases chosen to be changed together
  const [genre, setGenre] = useState(GENRES[0]), [tag, setTag] = useState(''), [kind, setKind] = useState<Kind>('album');
  const fits = (r: Release, k: Show) => (k === 'all' ? true : k === 'check' ? Boolean(toCheck(r, today())) : (r.rating === null) === (k === 'waiting'));
  const ofKind = (r: Release) => !kinds.length || kinds.includes(r.kind);
  // Each count is of what its button would show beside the other choice.
  const count = (k: Show) => releases.filter((r) => ofKind(r) && fits(r, k)).length;
  // Which rows are shown, and their order, stay as they are while rows are saved: a rated one does not
  // jump away before it has said that it is saved. They are chosen again with the filter, the sorting or the search.
  const all = releases.map((r) => r.id).join();
  const ids = useMemo(() => (by === 'new' ? inOrder(releases, 'new') : sortBy(releases, by)).filter((r) => ofKind(r) && fits(r, show) && matches(r, words)).map((r) => r.id),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [all, show, kinds, by, words]);
  const byId = new Map(releases.map((r) => [r.id, r])), unlooked = releases.filter((r) => !r.looked).length;

  // ---- The ticked ones ----
  const onTick = useCallback((id: string, on: boolean) => setTicks((t) => { const next = { ...t }; if (on) next[id] = true; else delete next[id]; return next; }), []);
  // (A release that has left the log, or is open in the form, is not counted.)
  const chosen = Object.keys(ticks).filter((id) => byId.has(id) && id !== open);
  const hidden = chosen.filter((id) => !ids.includes(id)).length, canTick = ids.filter((id) => id !== open);
  const allTicked = canTick.length > 0 && canTick.every((id) => ticks[id]);
  const tickShown = () => setTicks((t) => (allTicked ? Object.fromEntries(Object.keys(t).filter((id) => !canTick.includes(id)).map((id) => [id, true as const])) : { ...t, ...Object.fromEntries(canTick.map((id) => [id, true as const])) }));
  const bulk = (what: Bulk) => onBulk(chosen, what);

  return (
    <section className={styles.box}>
      <h2>{releases.length} {releases.length === 1 ? 'release' : 'releases'}</h2>
      <div className={styles.stick}>
        <div className={styles.bar}>
          {(Object.keys(SHOWN) as Show[]).map((k) => <button key={k} type="button" aria-pressed={show === k} onClick={() => setShow(k)}>{SHOWN[k]} ({count(k)})</button>)}
          <span className={styles.kinds} role="group" aria-label="Kinds, any number">
            {KINDS.map((k) => <button key={k} type="button" data-kind={k} aria-pressed={kinds.includes(k)} onClick={() => setKinds(kinds.includes(k) ? kinds.filter((x) => x !== k) : [...kinds, k])}>{KIND_NAME[k]} ({releases.filter((r) => r.kind === k && fits(r, show)).length})</button>)}
          </span>
          <input type="search" value={words} onChange={(e) => setWords(e.target.value)} placeholder="Artist, title, tag, genre, year or kind" aria-label="Search the releases" title="Every word you type must be in the release: for example, jazz 2024 ep" />
          <label className={styles.check}>Sort by
            <select value={by} onChange={(e) => setBy(e.target.value as SortBy | 'new')}>
              <option value="new">Newest</option>{(Object.keys(SORT_NAME) as SortBy[]).map((s) => <option key={s} value={s}>{SORT_NAME[s]}</option>)}
            </select>
          </label>
          {count('waiting') > 0 && <Link href="/designer/log/rate">Rate them one at a time</Link>}
          {(finding || unlooked > 0) && <button type="button" onClick={onFind} title="Looks for each one on Spotify, Bandcamp, Apple Music and YouTube Music">{finding ? `Stop finding links (${finding})` : `Find links for ${unlooked} new`}</button>}
        </div>
        <div className={styles.bar}>
          <label className={styles.check}><input type="checkbox" checked={allTicked} disabled={!canTick.length} onChange={tickShown} /> Choose all {ids.length} that are shown</label>
          <small role="status">{ids.length} of {releases.length} shown{chosen.length > 0 && `, ${chosen.length} chosen`}{hidden > 0 && ` (${hidden} of them not shown now)`}.</small>
          {chosen.length > 0 && <button type="button" onClick={() => setTicks({})}>Choose none</button>}
        </div>
        {chosen.length > 0 && (
          <div className={`${styles.bar} ${styles.bulk}`} role="group" aria-label={`Change the ${chosen.length} chosen`}>
            <b>Change the {chosen.length} chosen:</b>
            <span>
              <select value={genre} aria-label="Genre" onChange={(e) => setGenre(e.target.value)}>{GENRES.map((g) => <option key={g}>{g}</option>)}</select>
              <button type="button" onClick={() => bulk({ act: 'addGenre', value: genre })}>Add this genre</button>
              <button type="button" onClick={() => bulk({ act: 'dropGenre', value: genre })}>Take this genre away</button>
            </span>
            <span>
              <input value={tag} placeholder="One tag" aria-label="Tag" onChange={(e) => setTag(e.target.value)} />
              <button type="button" disabled={!tag.trim()} onClick={() => bulk({ act: 'addTag', value: tag })}>Add this tag</button>
              <button type="button" disabled={!tag.trim()} onClick={() => bulk({ act: 'dropTag', value: tag })}>Take this tag away</button>
            </span>
            <span>
              <select value={kind} aria-label="Kind" onChange={(e) => setKind(e.target.value as Kind)}>{KINDS.map((k) => <option key={k} value={k}>{KIND_NAME[k]}</option>)}</select>
              <button type="button" onClick={() => bulk({ act: 'kind', value: kind })}>Make them this kind</button>
            </span>
          </div>
        )}
      </div>
      {ids.length === 0 && <p className={styles.none}>Nothing here.{words.trim() && ' Try fewer words.'}</p>}
      <ul className={styles.list}>
        {ids.map((id) => byId.get(id)).map((r) => r && <Row key={r.id} r={r} edit={edits[r.id]} shift={shifts[r.id]} state={states[r.id]} open={open === r.id} day={today()} ticked={Boolean(ticks[r.id]) && open !== r.id} onTick={onTick} {...acts} />)}
      </ul>
    </section>
  );
}
