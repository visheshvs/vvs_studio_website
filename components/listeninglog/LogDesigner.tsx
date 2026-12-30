'use client';
// Heard in the Designer (this Mac only): add a release from a pasted link, rate it, make the lists for
// the top of each year (TopLists), and rate what is there already (ReleaseList). Everything is kept in
// content/listening-log.json.
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import home from '@/components/photobook/designer.module.css';
import { GENRES, KIND_NAME, KINDS, PLACE_NAME, PLACES, ratingOf, whyNot, type Found, type Kind, type Log, type Release } from '@/lib/listeningLog';
import { dayFor, edited, listOf, withEdit, type Edit } from '@/lib/releaseEdit';
import { alreadyThere } from '@/lib/sameRelease';
import { colorsOfCover } from './coverColors';
import styles from './designer.module.css';
import ReleaseList, { type State } from './ReleaseList';
import { today } from './today';
import TopLists from './TopLists';

type Draft = Omit<Partial<Release>, 'rating' | 'year' | 'tags' | 'others'> & { rating: string; year: string; tags: string; others: string };
const blank = (): Draft => ({ artist: '', others: '', title: '', kind: 'album', year: '', genres: [], tags: '', rating: '', heart: false, rated: today(), thoughts: '', cover: '', links: {} });
const toDraft = (r: Release): Draft => ({ ...r, rating: r.rating === null ? '' : r.rating.toFixed(1), year: String(r.year), tags: (r.tags ?? []).join(', '), others: (r.others ?? []).join(', '), thoughts: r.thoughts ?? '', cover: r.cover ?? '' });
const toRelease = (d: Draft): Partial<Release> => ({ ...d, rating: d.rating.trim() === '' ? null : Number(d.rating), year: Number(d.year), tags: listOf(d.tags), others: listOf(d.others) });
const words = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong');

async function ask(method: string, body: unknown): Promise<Log> {
  const answer = await fetch('/api/listening-log', { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  if (!answer.ok) throw new Error(await answer.text());
  return answer.json();
}

export default function LogDesigner({ start, change }: { start: Log; change?: string }) {
  const [log, setLog] = useState(start);
  const [draft, setDraft] = useState<Draft>(() => { const r = start.releases.find((x) => x.id === change); return r ? toDraft(r) : blank(); });
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState('');
  const [said, setSaid] = useState<{ text: string; bad?: boolean } | null>(null);
  const [edits, setEdits] = useState<Record<string, Edit>>({});     // rows of the list that are changed and not saved
  const [states, setStates] = useState<Record<string, State>>({});
  const set = (change: Partial<Draft>) => setDraft((d) => ({ ...d, ...change }));
  const waiting = log.releases.filter((r) => r.rating === null).length;
  // The release in the log that this one would repeat: it is said at once, and cannot be saved.
  const repeat = useMemo(() => alreadyThere(draft, log.releases), [draft, log]);

  // What was done is said at the foot of the window. Good news leaves by itself; a problem stays.
  useEffect(() => { if (!said || said.bad) return; const t = setTimeout(() => setSaid(null), 4000); return () => clearTimeout(t); }, [said]);
  const unsaved = Object.keys(edits).length > 0;
  useEffect(() => {
    if (!unsaved) return;
    const hold = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', hold);
    return () => removeEventListener('beforeunload', hold);
  }, [unsaved]);

  const send = async (method: string, body: unknown, done: string) => {
    setBusy('Saving'); setSaid(null);
    try { setLog(await ask(method, body)); setSaid({ text: done }); return true; } catch (error) { setSaid({ text: words(error), bad: true }); return false; } finally { setBusy(''); }
  };

  // ---- The form ----
  const fill = async () => {
    setBusy('Reading the link'); setSaid(null);
    try {
      const answer = await fetch(`/api/listening-log?lookup=${encodeURIComponent(link.trim())}`);
      if (!answer.ok) throw new Error(await answer.text());
      const { note, genre, ...found }: Found = await answer.json();
      const colors = found.cover ? await colorsOfCover(found.cover) : undefined;
      setDraft((d) => ({ ...d, ...found, year: found.year ? String(found.year) : d.year, genres: genre && !d.genres?.includes(genre) ? [...(d.genres ?? []), genre] : d.genres, kind: found.kind ?? d.kind, colors, links: { ...d.links, ...found.links } }));
      const missing = [!found.year && 'the year', !found.kind && 'the kind', !genre && 'the genre'].filter(Boolean).join(', ');
      // (A repeat says so beside the link, and has nothing to be added.)
      setSaid(alreadyThere({ ...draft, ...found, links: { ...draft.links, ...found.links } }, log.releases) ? null : note ? { text: note, bad: true } : missing ? { text: `Filled in. Still to add by hand: ${missing}.`, bad: true } : { text: 'Filled in. Add your rating and save.' });
    } catch (error) { setSaid({ text: words(error), bad: true }); } finally { setBusy(''); }
  };
  const clear = () => { setDraft(blank()); setLink(''); };
  const save = async () => {
    const release = toRelease(draft), why = whyNot(release);
    if (why) return setSaid({ text: `${why}.`, bad: true });
    // A cover typed in by hand has had no colours read from it yet.
    if (release.cover && !release.colors) release.colors = await colorsOfCover(release.cover);
    if (!(await send('POST', release, `Saved ${draft.title}.`))) return;
    if (draft.id) undo(draft.id);
    clear();
  };
  const rate = (rating: string) => set({ rating, rated: dayFor(log.releases.find((r) => r.id === draft.id), rating, draft.rated ?? '', today()) });

  // ---- The list ----
  // (The rows keep the same functions from one drawing to the next, so that typing in one does not redraw the others.)
  const now = useRef({ log, edits });
  useEffect(() => { now.current = { log, edits }; });
  const drop = <T,>(all: Record<string, T>, id: string) => { const rest = { ...all }; delete rest[id]; return rest; };
  const undo = useCallback((id: string) => { setEdits((all) => drop(all, id)); setStates((all) => drop(all, id)); }, []);
  const onEdit = useCallback((r: Release, change: Partial<Edit>) => {
    setEdits((all) => { const next = edited(r, all[r.id], change, today()); return next ? { ...all, [r.id]: next } : drop(all, r.id); });
    setStates((all) => (all[r.id] ? drop(all, r.id) : all));
  }, []);
  const onSave = useCallback(async (id: string) => {
    const r = now.current.log.releases.find((x) => x.id === id), edit = now.current.edits[id];
    if (!r || !edit) return;
    const next = withEdit(r, edit), why = whyNot(next);
    if (why) return setStates((all) => ({ ...all, [id]: { bad: `${why}.` } }));
    setStates((all) => ({ ...all, [id]: 'saving' }));
    try {
      const kept = (await ask('POST', next)).releases.find((x) => x.id === id)!;
      setLog((l) => ({ ...l, releases: l.releases.map((x) => (x.id === id ? kept : x)) }));
      // (What was typed while it was being saved is still there, and still to be saved.)
      setEdits((all) => (all[id] === edit ? drop(all, id) : all));
      setStates((all) => ({ ...all, [id]: 'saved' }));
    } catch (error) { setStates((all) => ({ ...all, [id]: { bad: words(error) } })); }
  }, []);
  const saveAll = async () => { for (const id of Object.keys(edits)) await onSave(id); };
  const onOpen = useCallback((r: Release) => { setDraft(toDraft(r)); setLink(''); setSaid(null); scrollTo({ top: 0, behavior: 'smooth' }); }, []);
  const onRemove = useCallback(async (r: Release) => {
    if (!confirm(`Take ${r.title} out of the log?`)) return;
    try { setLog(await ask('DELETE', { id: r.id })); undo(r.id); setDraft((d) => (d.id === r.id ? blank() : d)); setSaid({ text: `Took out ${r.title}.` }); } catch (error) { setSaid({ text: words(error), bad: true }); }
  }, [undo]);

  return (
    <main className={`${home.home} ${styles.page}`}>
      <h1>Heard</h1>
      <nav className={home.links}>
        <Link href="/designer">Designer</Link>
        <Link href="/heard">See Heard on this Mac</Link>
        <Link href="/designer/log/playlist">Bring in a playlist</Link>
        {waiting > 0 && <Link href="/designer/log/rate">Rate the {waiting} waiting</Link>}
      </nav>
      <p className={styles.note}>Saved in <code>content/listening-log.json</code>. It goes live with the next push of the site. Covers stay at their source and are never copied here.</p>
      <p className={styles.toast} role="status" data-on={said || busy ? '' : undefined} data-bad={said?.bad || undefined}>
        {busy ? `${busy}…` : said && <>{!said.bad && '✓ '}{said.text}{said.bad && <button type="button" onClick={() => setSaid(null)}>Close</button>}</>}
      </p>

      <form className={styles.box} onSubmit={(e) => { e.preventDefault(); if (!busy && !repeat) save(); }}>
        <h2>{draft.id ? `Change ${draft.title}` : 'Add a release'}</h2>
        <div className={styles.form}>
          <fieldset className={styles.group}>
            <legend>Filled in from the link</legend>
            <p className={styles.hint}>Paste a link and these come by themselves. Any of them can still be typed or changed.</p>
            <div className={styles.paste}>
              <label>Album link <input type="url" value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (link.trim() && !busy) fill(); } }} placeholder="Spotify, Apple Music or Bandcamp" /></label>
              <button type="button" className={styles.main} onClick={fill} disabled={!link.trim() || Boolean(busy)}>Fill in from link</button>
            </div>
            {repeat && <p className={styles.repeat} role="alert">{repeat.title} by {repeat.artist} is in Heard already ({repeat.rating === null ? 'not rated' : `rated ${ratingOf(repeat)}`}). <button type="button" onClick={() => onOpen(repeat)}>Open that one</button></p>}
            <div className={styles.details}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {draft.cover ? <img className={styles.cover} src={draft.cover} alt="" /> : <span className={styles.cover} />}
              <div className={styles.fields}>
                <label>Title <input value={draft.title} onChange={(e) => set({ title: e.target.value })} /></label>
                <label>First artist <input value={draft.artist} onChange={(e) => set({ artist: e.target.value })} /></label>
                <label>Other artists, with commas <input value={draft.others} onChange={(e) => set({ others: e.target.value })} /></label>
                <label>Kind <select value={draft.kind} onChange={(e) => set({ kind: e.target.value as Kind })}>{KINDS.map((k) => <option key={k} value={k}>{KIND_NAME[k]}</option>)}</select></label>
                <label>Year it came out <input inputMode="numeric" value={draft.year} onChange={(e) => set({ year: e.target.value })} /></label>
                <label>Cover address <input type="url" value={draft.cover} onChange={(e) => set({ cover: e.target.value, colors: undefined })} /></label>
                <fieldset className={styles.genres}>
                  <legend>Genres, one or more</legend>
                  {GENRES.map((g) => {
                    const on = draft.genres?.includes(g) ?? false;
                    return <button key={g} type="button" aria-pressed={on} onClick={() => set({ genres: on ? draft.genres!.filter((x) => x !== g) : [...(draft.genres ?? []), g] })}>{g}</button>;
                  })}
                </fieldset>
                {PLACES.map((place) => (
                  <label key={place}>{PLACE_NAME[place]} link <input type="url" value={draft.links?.[place] ?? ''} onChange={(e) => set({ links: { ...draft.links, [place]: e.target.value } })} /></label>
                ))}
              </div>
            </div>
          </fieldset>
          <fieldset className={`${styles.group} ${styles.yours}`}>
            <legend>Yours to add</legend>
            <p className={styles.hint}>Leave the rating empty while it is not rated yet.</p>
            <div className={styles.score}>
              <label>Rating, 0 to 10 <input type="number" min={0} max={10} step={0.1} value={draft.rating} onChange={(e) => rate(e.target.value)} /></label>
              <button type="button" className={styles.love} aria-pressed={Boolean(draft.heart)} onClick={() => set({ heart: !draft.heart })}>{draft.heart ? '♥ Loved it' : '♡ Loved it'}</button>
            </div>
            <label>{draft.rating.trim() ? 'Rated on' : 'Added on'} <input type="date" value={draft.rated} onChange={(e) => set({ rated: e.target.value })} /></label>
            <label>Tags, with commas <input value={draft.tags} onChange={(e) => set({ tags: e.target.value })} /></label>
            <label className={styles.grow}>Thoughts <textarea rows={5} value={draft.thoughts} onChange={(e) => set({ thoughts: e.target.value })} /></label>
            <div className={styles.bar}>
              <button type="submit" className={styles.main} disabled={Boolean(busy) || Boolean(repeat)}>{busy === 'Saving' ? 'Saving…' : draft.id ? 'Save changes' : 'Save release'}</button>
              <button type="button" onClick={() => { clear(); setSaid(null); }}>{draft.id ? 'Leave as it was' : 'Clear'}</button>
            </div>
          </fieldset>
        </div>
      </form>

      <TopLists log={log} busy={Boolean(busy)} keep={(tops, done) => send('PUT', { tops }, done)} />
      <ReleaseList releases={log.releases} edits={edits} states={states} onSaveAll={saveAll} onEdit={onEdit} onSave={onSave} onUndo={undo} onOpen={onOpen} onRemove={onRemove} />
    </main>
  );
}
