'use client';
// Every release in the Designer, each with the boxes that are filled in by hand. A changed row is marked
// until it is saved, with everything else, from the bar at the foot of the window. The unsaved rows live
// in LogDesigner, so that a filter or a search never loses them.
import Link from 'next/link';
import { memo, useMemo, useState } from 'react';
import { byline, inOrder, KIND_NAME, KINDS, PLACE_NAME, PLACES, ratingOf, toCheck, type Kind, type Release } from '@/lib/listeningLog';
import { editOf, type Edit } from '@/lib/releaseEdit';
import { sortBy, SORT_NAME, type SortBy } from '@/lib/listSort';
import KindChip from './KindChip';
import styles from './designer.module.css';
import { today } from './today';

export type State = 'saved' | { bad: string };
type Acts = { onEdit: (r: Release, change: Partial<Edit>) => void; onUndo: (id: string) => void; onOpen: (r: Release) => void; onAlbum: (r: Release) => void; onRemove: (r: Release) => void };

const Row = memo(function Row({ r, edit, state, open, day, onEdit, onUndo, onOpen, onAlbum, onRemove }: { r: Release; edit?: Edit; state?: State; open: boolean; day: string } & Acts) {
  const e = edit ?? editOf(r), bad = typeof state === 'object' ? state.bad : '', of = `of ${r.title}`;
  const check = toCheck({ check: e.check || undefined, coming: e.coming }, day), out = !e.check && check;
  return (
    <li data-state={bad ? 'bad' : edit ? 'changed' : state === 'saved' ? 'saved' : undefined}>
      <fieldset className={styles.row} disabled={open}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {r.cover ? <img src={r.cover} alt="" loading="lazy" /> : <span className={styles.noCover} />}
        <span className={styles.name}>
          <b>{r.title}</b><small>{byline(r)}</small><small><KindChip kind={r.kind} /> {r.genres.join(' and ')}, {r.year}</small>
          <small className={styles.places}>{PLACES.filter((p) => r.links[p]).map((p) => <a key={p} href={r.links[p]} target="_blank" rel="noreferrer">{PLACE_NAME[p]}</a>)}</small>
        </span>
        <input className={styles.rating} type="number" min={0} max={10} step={0.1} placeholder={ratingOf({ rating: null })} aria-label={`Rating ${of}`} value={e.rating} onChange={(ev) => onEdit(r, { rating: ev.target.value })} />
        <button type="button" className={styles.heart} aria-pressed={e.heart} aria-label={`Loved ${r.title}`} title="Loved it" onClick={() => onEdit(r, { heart: !e.heart })}>{e.heart ? '♥' : '♡'}</button>
        <input className={styles.day} type="date" aria-label={`Date ${of}`} value={e.rated} onChange={(ev) => onEdit(r, { rated: ev.target.value })} />
        <input className={styles.tags} placeholder="Tags, with commas" aria-label={`Tags ${of}`} value={e.tags} onChange={(ev) => onEdit(r, { tags: ev.target.value })} />
        <textarea className={styles.thoughts} rows={1} placeholder="Thoughts" aria-label={`Thoughts on ${r.title}`} value={e.thoughts} onChange={(ev) => onEdit(r, { thoughts: ev.target.value })} />
        <span className={styles.acts}>
          {edit && <button type="button" onClick={() => onUndo(r.id)}>Undo</button>}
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
export default function ReleaseList({ releases, edits, states, open, finding, onFind, ...acts }: {
  releases: Release[]; edits: Record<string, Edit>; states: Record<string, State>; open?: string; finding: string; onFind: () => void;
} & Acts) {
  const [show, setShow] = useState<Show>('all');
  const [kinds, setKinds] = useState<Kind[]>([]); // none is all of them
  const [by, setBy] = useState<SortBy | 'new'>('new');
  const [words, setWords] = useState('');
  const fits = (r: Release, k: Show) => (k === 'all' ? true : k === 'check' ? Boolean(toCheck(r, today())) : (r.rating === null) === (k === 'waiting'));
  const ofKind = (r: Release) => !kinds.length || kinds.includes(r.kind);
  // Each count is of what its button would show beside the other choice.
  const count = (k: Show) => releases.filter((r) => ofKind(r) && fits(r, k)).length;
  // Which rows are shown, and their order, stay as they are while rows are saved: a rated one does not
  // jump away before it has said that it is saved. They are chosen again with the filter, the sorting or the search.
  const all = releases.map((r) => r.id).join();
  const ids = useMemo(() => (by === 'new' ? inOrder(releases, 'new') : sortBy(releases, by)).filter((r) => ofKind(r) && fits(r, show) && `${byline(r)} ${r.title}`.toLowerCase().includes(words.trim().toLowerCase())).map((r) => r.id),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [all, show, kinds, by, words]);
  const byId = new Map(releases.map((r) => [r.id, r])), unlooked = releases.filter((r) => !r.looked).length;

  return (
    <section className={styles.box}>
      <h2>{releases.length} {releases.length === 1 ? 'release' : 'releases'}</h2>
      <div className={`${styles.bar} ${styles.stick}`}>
        {(Object.keys(SHOWN) as Show[]).map((k) => <button key={k} type="button" aria-pressed={show === k} onClick={() => setShow(k)}>{SHOWN[k]} ({count(k)})</button>)}
        <span className={styles.kinds} role="group" aria-label="Kinds, any number">
          {KINDS.map((k) => <button key={k} type="button" data-kind={k} aria-pressed={kinds.includes(k)} onClick={() => setKinds(kinds.includes(k) ? kinds.filter((x) => x !== k) : [...kinds, k])}>{KIND_NAME[k]} ({releases.filter((r) => r.kind === k && fits(r, show)).length})</button>)}
        </span>
        <input type="search" value={words} onChange={(e) => setWords(e.target.value)} placeholder="Artist or title" aria-label="Search the releases" />
        <label className={styles.check}>Sort by
          <select value={by} onChange={(e) => setBy(e.target.value as SortBy | 'new')}>
            <option value="new">Newest</option>{(Object.keys(SORT_NAME) as SortBy[]).map((s) => <option key={s} value={s}>{SORT_NAME[s]}</option>)}
          </select>
        </label>
        {count('waiting') > 0 && <Link href="/designer/log/rate">Rate them one at a time</Link>}
        {(finding || unlooked > 0) && <button type="button" onClick={onFind} title="Looks for each one on Spotify, Bandcamp, Apple Music and YouTube Music">{finding ? `Stop finding links (${finding})` : `Find links for ${unlooked} new`}</button>}
      </div>
      {ids.length === 0 && <p>Nothing here.</p>}
      <ul className={styles.list}>
        {ids.map((id) => byId.get(id)).map((r) => r && <Row key={r.id} r={r} edit={edits[r.id]} state={states[r.id]} open={open === r.id} day={today()} {...acts} />)}
      </ul>
    </section>
  );
}
