'use client';
// Heard in the Designer (this Mac only): add a release from a pasted link, rate it, make the lists for
// the top of each year (TopLists), and rate what is there already (ReleaseList). Everything is kept in
// content/listening-log.json.
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import home from '@/components/photobook/designer.module.css';
import { GENRES, KIND_NAME, KINDS, PLACE_NAME, PLACES, ratingOf, whyNot, type Found, type Kind, type Log, type Release } from '@/lib/listeningLog';
import { fillIn, missing, searchAt } from '@/lib/findLinks';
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

// The draft as text, to tell whether anything in the form was changed.
const written = (d: Draft) => JSON.stringify(Object.entries(d).filter(([, v]) => v !== undefined && v !== '' && v !== false).sort(([a], [b]) => a.localeCompare(b)));
const many = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`;

export default function LogDesigner({ start, change }: { start: Log; change?: string }) {
  const [log, setLog] = useState(start);
  const [draft, setDraft] = useState<Draft>(() => { const r = start.releases.find((x) => x.id === change); return r ? toDraft(r) : blank(); });
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState('');
  const [said, setSaid] = useState<{ text: string; bad?: boolean } | null>(null);
  const [edits, setEdits] = useState<Record<string, Edit>>({});     // rows of the list that are changed and not saved
  const [states, setStates] = useState<Record<string, State>>({});
  const [tops, setTops] = useState<Log['tops'] | null>(null);       // the top lists, once changed and not saved
  const [seeking, setSeeking] = useState(false);                    // the form is looking for its other links
  const [finding, setFinding] = useState('');                       // how far the list's looking for links has got
  const stop = useRef(false), seeks = useRef(0);
  const set = (change: Partial<Draft>) => setDraft((d) => ({ ...d, ...change }));
  const waiting = log.releases.filter((r) => r.rating === null).length;
  // The release in the log that this one would repeat: it is said at once, and cannot be saved.
  const repeat = useMemo(() => alreadyThere(draft, log.releases), [draft, log]);

  // ---- What is not saved yet: the form, the top lists and the rows, all saved by the one button ----
  const inLog = log.releases.find((r) => r.id === draft.id);
  const formChanged = written(draft) !== written(inLog ? toDraft(inLog) : { ...blank(), rated: draft.rated });
  const rows = Object.keys(edits).length, changes = rows + Number(formChanged) + Number(Boolean(tops));
  const list = [formChanged && (draft.id ? `the changes to ${draft.title}` : 'the new release'), tops && 'the top lists', rows && many(rows, 'release') + ' in the list'].filter(Boolean).join(', ');

  // What was done is said in the bar. Good news leaves by itself; a problem stays.
  useEffect(() => { if (!said || said.bad) return; const t = setTimeout(() => setSaid(null), 4000); return () => clearTimeout(t); }, [said]);
  const drop = <T,>(all: Record<string, T>, id: string) => { const rest = { ...all }; delete rest[id]; return rest; };
  const undo = useCallback((id: string) => { setEdits((all) => drop(all, id)); setStates((all) => drop(all, id)); }, []);
  const clear = () => { setDraft(blank()); setLink(''); };
  const undoAll = () => { if (!confirm(`Undo ${many(changes, 'change')} that ${changes === 1 ? 'is' : 'are'} not saved?`)) return; setEdits({}); setStates({}); setTops(null); if (formChanged) clear(); setSaid(null); };

  const save = async () => {
    if (busy || !changes) return;
    setBusy('Saving'); setSaid(null);
    const bad: Record<string, State> = {}, good: Partial<Release>[] = [], kept = edits, form = draft;
    let formBad = '';
    if (formChanged) {
      const release = toRelease(form);
      formBad = repeat ? `${repeat.title} is in Heard already` : whyNot(release) ?? '';
      if (!formBad) {
        // A cover typed in by hand has had no colours read from it yet.
        if (release.cover && !release.colors) release.colors = await colorsOfCover(release.cover);
        good.push(release);
      }
    }
    for (const [id, edit] of Object.entries(kept)) {
      const r = log.releases.find((x) => x.id === id);
      if (!r) continue;
      const next = withEdit(r, edit), why = whyNot(next);
      if (why) bad[id] = { bad: `${why}.` }; else good.push(next);
    }
    try {
      if (good.length || tops) setLog(await ask('PUT', { releases: good, ...(tops ? { tops } : {}) }));
      const saved = good.flatMap((r) => (r.id && kept[r.id] ? [r.id] : []));
      // (What was typed while it was being saved is still there, and still to be saved.)
      setEdits((all) => Object.fromEntries(Object.entries(all).filter(([id, e]) => !(saved.includes(id) && e === kept[id]))));
      setStates({ ...Object.fromEntries(saved.map((id) => [id, 'saved' as const])), ...bad });
      setTops((t) => (t === tops ? null : t));
      if (formChanged && !formBad) { setDraft((d) => (d === form ? blank() : d)); setLink(''); }
      const failed = Object.keys(bad).length, n = good.length + Number(Boolean(tops));
      const wrong = [formBad && `The form: ${formBad}.`, failed && `${many(failed, 'row')} in red could not be saved.`].filter(Boolean).join(' ');
      setSaid(wrong ? { text: `${n ? `Saved ${many(n, 'change')}. ` : ''}${wrong}`, bad: true } : { text: `Saved ${many(n, 'change')}.` });
    } catch (error) { setSaid({ text: `Nothing was saved. ${words(error)}`, bad: true }); } finally { setBusy(''); }
  };

  const dirty = changes > 0, latest = useRef(save);
  useEffect(() => { latest.current = save; });
  useEffect(() => {
    const keys = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); latest.current(); } };
    const hold = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    addEventListener('keydown', keys); addEventListener('beforeunload', hold);
    return () => { removeEventListener('keydown', keys); removeEventListener('beforeunload', hold); };
  }, [dirty]);
  // A tab left open is behind what was saved in another one, and could save the old over the new. So the
  // log is read again whenever the tab is come back to, unless something in it is waiting to be saved.
  const idle = !dirty && !busy && !finding, here = useRef({ idle, id: draft.id });
  useEffect(() => { here.current = { idle, id: draft.id }; });
  useEffect(() => {
    const again = async () => {
      if (document.hidden || !here.current.idle) return;
      try {
        const answer = await fetch('/api/listening-log?all=1');
        if (!answer.ok) return;
        const fresh: Log = await answer.json(), { idle: still, id } = here.current;
        if (!still) return;
        const r = fresh.releases.find((x) => x.id === id);
        setLog(fresh);
        if (id) setDraft(r ? toDraft(r) : blank());
      } catch { /* the server is not running: what is there stays */ }
    };
    addEventListener('focus', again); document.addEventListener('visibilitychange', again);
    return () => { removeEventListener('focus', again); document.removeEventListener('visibilitychange', again); };
  }, []);
  const leaving = (e: React.MouseEvent) => {
    if (dirty && !e.metaKey && (e.target as Element).closest('a[href^="/"]') && !confirm('Leave without saving your changes?')) { e.preventDefault(); e.stopPropagation(); }
  };

  // ---- The form ----
  // The other places a release can be heard. They go into the empty boxes only.
  const seek = async (d: Draft) => {
    const mine = ++seeks.current; // only the last one asked for says whether it is still looking
    setSeeking(true);
    try {
      const answer = await fetch('/api/listening-log/links', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ release: toRelease(d) }) });
      if (!answer.ok) throw new Error(await answer.text());
      const { links: found, busy: late } = await answer.json();
      if (late && mine === seeks.current) setSaid({ text: `Not every place answered. ${late}.`, bad: true });
      setDraft((now) => (now.title === d.title && now.artist === d.artist ? { ...now, links: fillIn(now.links ?? {}, found), ...(late ? {} : { looked: today() }) } : now));
    } catch (error) { if (mine === seeks.current) setSaid({ text: `The other links could not be looked for. ${words(error)}`, bad: true }); } finally { if (mine === seeks.current) setSeeking(false); }
  };
  const fill = async (url: string, from: Draft) => {
    setBusy('Reading the link'); setSaid(null);
    try {
      const answer = await fetch(`/api/listening-log?lookup=${encodeURIComponent(url.trim())}`);
      if (!answer.ok) throw new Error(await answer.text());
      const { note, genre, ...found }: Found = await answer.json();
      const colors = found.cover ? await colorsOfCover(found.cover) : undefined;
      const d: Draft = { ...from, ...found, year: found.year ? String(found.year) : from.year, genres: genre && !from.genres?.includes(genre) ? [...(from.genres ?? []), genre] : from.genres, kind: found.kind ?? from.kind, colors, links: { ...from.links, ...found.links } };
      setDraft(d);
      const missed = [!d.year && 'the year', !found.kind && 'the kind', !d.genres?.length && 'the genre'].filter(Boolean).join(', ');
      // (A repeat says so beside the link, and has nothing to be added.)
      if (alreadyThere(d, log.releases)) return setSaid(null);
      setSaid(note ? { text: note, bad: true } : missed ? { text: `Filled in. Still to add by hand: ${missed}.`, bad: true } : { text: 'Filled in.' });
      if (d.artist && d.title) seek(d);
    } catch (error) { setSaid({ text: words(error), bad: true }); } finally { setBusy(''); }
  };
  const rate = (rating: string) => set({ rating, rated: dayFor(inLog, rating, draft.rated ?? '', today()) });

  // ---- The list ----
  // (The rows keep the same functions from one drawing to the next, so that typing in one does not redraw the others.)
  const now = useRef({ edits, formChanged, draft });
  useEffect(() => { now.current = { edits, formChanged, draft }; });
  const onEdit = useCallback((r: Release, change: Partial<Edit>) => {
    setEdits((all) => { const next = edited(r, all[r.id], change, today()); return next ? { ...all, [r.id]: next } : drop(all, r.id); });
    setStates((all) => (all[r.id] ? drop(all, r.id) : all));
  }, []);
  const free = useCallback((r: Release) => !now.current.formChanged || now.current.draft.id === r.id || confirm('The form has changes that are not saved. Leave them?'), []);
  // What was typed in the row goes along into the form.
  const onOpen = useCallback((r: Release) => {
    if (!free(r)) return;
    const edit = now.current.edits[r.id];
    setDraft(toDraft(edit ? withEdit(r, edit) : r)); undo(r.id); setLink(''); setSaid(null); scrollTo({ top: 0, behavior: 'smooth' });
  }, [free, undo]);
  // A single whose album is out becomes that album: the names, year, cover and links are the album's, the rest stays.
  const toAlbum = useRef(fill);
  useEffect(() => { toAlbum.current = fill; });
  const onAlbum = useCallback((r: Release) => {
    if (!r.coming || !free(r)) return;
    const edit = now.current.edits[r.id], url = r.coming.link;
    undo(r.id); setLink(url); scrollTo({ top: 0, behavior: 'smooth' });
    toAlbum.current(url, { ...toDraft(edit ? withEdit(r, edit) : r), coming: undefined, looked: undefined, links: {} });
  }, [free, undo]);
  const onRemove = useCallback(async (r: Release) => {
    if (!confirm(`Take ${r.title} out of the log?`)) return;
    try { setLog(await ask('DELETE', { id: r.id })); undo(r.id); setDraft((d) => (d.id === r.id ? blank() : d)); setSaid({ text: `Took out ${r.title}.` }); } catch (error) { setSaid({ text: words(error), bad: true }); }
  }, [undo]);
  // Looks for the links of every release that has not been looked for. Each is kept as it is found.
  const onFind = async () => {
    if (finding) { stop.current = true; return; }
    stop.current = false;
    const todo = log.releases.filter((r) => !r.looked);
    let late = 0;
    try {
      for (let i = 0; i < todo.length && !stop.current; i++) {
        setFinding(`${i + 1} of ${todo.length}`);
        const answer = await fetch('/api/listening-log/links', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: todo[i].id, today: today() }) });
        if (!answer.ok) throw new Error(await answer.text());
        const { id, links, looked }: Release = await answer.json();
        if (!looked) late++;
        setLog((l) => ({ ...l, releases: l.releases.map((x) => (x.id === id ? { ...x, links, looked } : x)) }));
        setDraft((d) => (d.id === id ? { ...d, links: fillIn(d.links ?? {}, links), looked } : d));
      }
      if (late) setSaid({ text: `MusicBrainz was too busy to answer for ${late}. Press the button again later for those.`, bad: true });
    } catch (error) { setSaid({ text: words(error), bad: true }); } finally { setFinding(''); }
  };

  return (
    <main className={`${home.home} ${styles.page}`} onClickCapture={leaving}>
      <h1>Heard</h1>
      <nav className={home.links}>
        <Link href="/designer">Designer</Link>
        <Link href="/heard">See Heard on this Mac</Link>
        <Link href="/designer/log/playlist">Bring in a playlist</Link>
        {waiting > 0 && <Link href="/designer/log/rate">Rate the {waiting} waiting</Link>}
      </nav>
      <p className={styles.note}>Saved in <code>content/listening-log.json</code>. It goes live with the next push of the site. Covers stay at their source and are never copied here.</p>
      {/* The one save button. It is there whenever something is not saved, and says what was done after. */}
      <div className={styles.savebar} role="status" data-on={said || busy || dirty ? '' : undefined} data-tone={said?.bad ? 'bad' : dirty || busy ? undefined : 'good'}>
        <span>{busy ? `${busy}…` : said ? <>{!said.bad && '✓ '}{said.text}</> : dirty && <>Not saved: {list}</>}</span>
        {said?.bad && <button type="button" onClick={() => setSaid(null)}>Close</button>}
        {dirty && <button type="button" onClick={undoAll} disabled={Boolean(busy)}>Undo {changes === 1 ? 'it' : 'all'}</button>}
        {dirty && <button type="button" className={styles.save} onClick={save} disabled={Boolean(busy)}>{busy === 'Saving' ? 'Saving…' : `Save ${many(changes, 'change')}`}</button>}
      </div>

      <form className={styles.box} onSubmit={(e) => { e.preventDefault(); save(); }}>
        <h2>{draft.id ? `Change ${draft.title}` : 'Add a release'}</h2>
        <div className={styles.form}>
          <fieldset className={styles.group}>
            <legend>Filled in from the link</legend>
            <p className={styles.hint}>Paste a link and these come by themselves. Any of them can still be typed or changed.</p>
            <div className={styles.paste}>
              <label>Album link <input type="url" value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (link.trim() && !busy) fill(link, draft); } }} placeholder="Spotify, Apple Music or Bandcamp" /></label>
              <button type="button" className={styles.main} onClick={() => fill(link, draft)} disabled={!link.trim() || Boolean(busy)}>Fill in from link</button>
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
                  <div key={place} className={styles.place}>
                    <label>{PLACE_NAME[place]} link <input type="url" value={draft.links?.[place] ?? ''} placeholder={seeking ? 'Looking…' : ''} onChange={(e) => set({ links: { ...draft.links, [place]: e.target.value } })} /></label>
                    {draft.title && missing({ links: draft.links ?? {} }).includes(place) && <a href={searchAt(place, draft)} target="_blank" rel="noreferrer">Search there</a>}
                  </div>
                ))}
                {draft.title && draft.artist && missing({ links: draft.links ?? {} }).length > 0 && <button type="button" className={styles.seek} disabled={seeking} onClick={() => seek(draft)}>{seeking ? 'Looking for the other links…' : 'Find the other links'}</button>}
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
            {draft.check && <p className={styles.flag}>⚑ {draft.check}. <button type="button" onClick={() => set({ check: undefined })}>It is right</button></p>}
            {(formChanged || draft.id) && <div className={styles.bar}><button type="button" onClick={() => { clear(); setSaid(null); }}>{draft.id ? 'Leave as it was' : 'Clear the form'}</button></div>}
          </fieldset>
        </div>
      </form>

      <TopLists log={tops ? { ...log, tops } : log} saved={log.tops} keep={setTops} />
      <ReleaseList releases={log.releases} edits={edits} states={states} open={draft.id} finding={finding} onFind={onFind} onEdit={onEdit} onUndo={undo} onOpen={onOpen} onAlbum={onAlbum} onRemove={onRemove} />
    </main>
  );
}
