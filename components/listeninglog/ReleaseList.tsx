'use client';
// Every release in the Designer, each with the boxes that are filled in by hand. A changed row is marked
// until its Save is pressed, and says so when it is saved. The unsaved rows live in LogDesigner, so
// that a filter or a search never loses them.
import Link from 'next/link';
import { memo, useMemo, useState } from 'react';
import { byline, inOrder, KIND_NAME, ratingOf, type Release } from '@/lib/listeningLog';
import { editOf, type Edit } from '@/lib/releaseEdit';
import styles from './designer.module.css';

export type State = 'saving' | 'saved' | { bad: string };
type Acts = { onEdit: (r: Release, change: Partial<Edit>) => void; onSave: (id: string) => void; onUndo: (id: string) => void; onOpen: (r: Release) => void; onRemove: (r: Release) => void };

const Row = memo(function Row({ r, edit, state, onEdit, onSave, onUndo, onOpen, onRemove }: { r: Release; edit?: Edit; state?: State } & Acts) {
  const e = edit ?? editOf(r), bad = typeof state === 'object' ? state.bad : '', saving = state === 'saving', of = `of ${r.title}`;
  return (
    <li data-state={bad ? 'bad' : edit ? 'changed' : state === 'saved' ? 'saved' : undefined}>
      <form className={styles.row} onSubmit={(ev) => { ev.preventDefault(); if (edit) onSave(r.id); }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {r.cover ? <img src={r.cover} alt="" loading="lazy" /> : <span className={styles.noCover} />}
        <span className={styles.name}><b>{r.title}</b><small>{byline(r)}</small><small>{KIND_NAME[r.kind]}, {r.genres.join(' and ')}, {r.year}</small></span>
        <input className={styles.rating} type="number" min={0} max={10} step={0.1} placeholder={ratingOf({ rating: null })} aria-label={`Rating ${of}`} value={e.rating} onChange={(ev) => onEdit(r, { rating: ev.target.value })} />
        <button type="button" className={styles.heart} aria-pressed={e.heart} aria-label={`Loved ${r.title}`} title="Loved it" onClick={() => onEdit(r, { heart: !e.heart })}>{e.heart ? '♥' : '♡'}</button>
        <input className={styles.day} type="date" required aria-label={`Date ${of}`} value={e.rated} onChange={(ev) => onEdit(r, { rated: ev.target.value })} />
        <input className={styles.tags} placeholder="Tags, with commas" aria-label={`Tags ${of}`} value={e.tags} onChange={(ev) => onEdit(r, { tags: ev.target.value })} />
        <textarea className={styles.thoughts} rows={1} placeholder="Thoughts" aria-label={`Thoughts on ${r.title}`} value={e.thoughts} onChange={(ev) => onEdit(r, { thoughts: ev.target.value })} />
        <span className={styles.acts}>
          <button type="submit" className={styles.save} disabled={!edit || saving}>{saving ? 'Saving…' : !edit && state === 'saved' ? '✓ Saved' : 'Save'}</button>
          {edit ? <button type="button" onClick={() => onUndo(r.id)} disabled={saving}>Undo</button> : <button type="button" onClick={() => onOpen(r)}>Details</button>}
          <button type="button" onClick={() => onRemove(r)} aria-label={`Remove ${r.title}`} title="Take it out of Heard">✕</button>
        </span>
        {bad && <small className={styles.bad} role="alert">Not saved. {bad}</small>}
      </form>
    </li>
  );
});

const SHOWN = { all: 'All', rated: 'Rated', waiting: 'Not rated' };
export default function ReleaseList({ releases, edits, states, onSaveAll, ...acts }: { releases: Release[]; edits: Record<string, Edit>; states: Record<string, State>; onSaveAll: () => void } & Acts) {
  const [show, setShow] = useState<keyof typeof SHOWN>('all');
  const [words, setWords] = useState('');
  const waiting = releases.filter((r) => r.rating === null).length, counts = { all: releases.length, rated: releases.length - waiting, waiting };
  // Which rows are shown, and their order, stay as they are while rows are saved: a rated one does not
  // jump away before it has said that it is saved. They are chosen again with the filter or the search.
  const all = releases.map((r) => r.id).join();
  const ids = useMemo(() => inOrder(releases, 'new').filter((r) => (show === 'all' || (r.rating === null) === (show === 'waiting'))
    && `${byline(r)} ${r.title}`.toLowerCase().includes(words.trim().toLowerCase())).map((r) => r.id),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [all, show, words]);
  const byId = new Map(releases.map((r) => [r.id, r])), unsaved = Object.keys(edits).length;

  return (
    <section className={styles.box}>
      <h2>{releases.length} {releases.length === 1 ? 'release' : 'releases'}</h2>
      <div className={`${styles.bar} ${styles.stick}`}>
        {(Object.keys(SHOWN) as (keyof typeof SHOWN)[]).map((k) => <button key={k} type="button" aria-pressed={show === k} onClick={() => setShow(k)}>{SHOWN[k]} ({counts[k]})</button>)}
        <input type="search" value={words} onChange={(e) => setWords(e.target.value)} placeholder="Artist or title" aria-label="Search the releases" />
        {waiting > 0 && <Link href="/designer/log/rate">Rate them one at a time</Link>}
        {unsaved > 0 && <span className={styles.unsaved}>{unsaved} not saved yet <button type="button" className={styles.main} onClick={onSaveAll}>Save {unsaved === 1 ? 'it' : `all ${unsaved}`}</button></span>}
      </div>
      {ids.length === 0 && <p>Nothing here.</p>}
      <ul className={styles.list}>
        {ids.map((id) => byId.get(id)).map((r) => r && <Row key={r.id} r={r} edit={edits[r.id]} state={states[r.id]} {...acts} />)}
      </ul>
    </section>
  );
}
