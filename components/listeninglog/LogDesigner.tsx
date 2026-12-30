'use client';
// The Designer's Listening Log page (this Mac only): add a release from a pasted link, rate it, and
// make the lists for the top of each year. Everything is kept in content/listening-log.json.
import Link from 'next/link';
import { useMemo, useState } from 'react';
import home from '@/components/photobook/designer.module.css';
import { GENRES, inOrder, KIND_NAME, KINDS, PLACE_NAME, PLACES, startTop, whichOf, WHICH_NAME, whyNot, yearsOf, type Found, type Kind, type Log, type Release, type Which, ratingOf, byline } from '@/lib/listeningLog';
import { alreadyThere } from '@/lib/sameRelease';
import { colorsOfCover } from './coverColors';
import styles from './designer.module.css';
import { today } from './today';

type Draft = Omit<Partial<Release>, 'rating' | 'year' | 'tags' | 'others'> & { rating: string; year: string; tags: string; others: string };
const blank = (): Draft => ({ artist: '', others: '', title: '', kind: 'album', year: '', genres: [], tags: '', rating: '', heart: false, rated: today(), thoughts: '', cover: '', links: {} });
const toDraft = (r: Release): Draft => ({ ...r, rating: r.rating === null ? '' : r.rating.toFixed(1), year: String(r.year), tags: (r.tags ?? []).join(', '), others: (r.others ?? []).join(', '), thoughts: r.thoughts ?? '', cover: r.cover ?? '' });
const toRelease = (d: Draft): Partial<Release> => ({ ...d, rating: d.rating.trim() === '' ? null : Number(d.rating), year: Number(d.year), tags: d.tags.split(',').map((t) => t.trim()).filter(Boolean), others: d.others.split(',').map((t) => t.trim()).filter(Boolean) });

const SHOWN = { all: 'All', rated: 'Rated', waiting: 'Not rated' };

export default function LogDesigner({ start, change }: { start: Log; change?: string }) {
  const [log, setLog] = useState(start);
  const [draft, setDraft] = useState<Draft>(() => { const r = start.releases.find((x) => x.id === change); return r ? toDraft(r) : blank(); });
  const [show, setShow] = useState<keyof typeof SHOWN>('all');
  const [words, setWords] = useState('');
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState('');
  const [said, setSaid] = useState('');
  const set = (change: Partial<Draft>) => setDraft((d) => ({ ...d, ...change }));
  const releases = useMemo(() => inOrder(log.releases, 'new'), [log]);
  const waiting = releases.filter((r) => r.rating === null).length;
  const counts = { all: releases.length, rated: releases.length - waiting, waiting };
  const listed = releases.filter((r) => (show === 'all' || (r.rating === null) === (show === 'waiting')) && `${byline(r)} ${r.title}`.toLowerCase().includes(words.trim().toLowerCase()));
  // The release in the log that this one would repeat: it is said at once, and cannot be saved.
  const repeat = useMemo(() => alreadyThere(draft, log.releases), [draft, log]);
  const open = (r: Release) => { setDraft(toDraft(r)); setLink(''); setSaid(''); scrollTo({ top: 0 }); };

  const send = async (method: string, body: unknown, done: string) => {
    setBusy(done); setSaid('');
    try {
      const answer = await fetch('/api/listening-log', { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      if (!answer.ok) throw new Error(await answer.text());
      setLog(await answer.json()); setSaid(done);
      return true;
    } catch (error) { setSaid(error instanceof Error ? error.message : 'Something went wrong'); return false; } finally { setBusy(''); }
  };

  const fill = async () => {
    setBusy('Reading the link'); setSaid('');
    try {
      const answer = await fetch(`/api/listening-log?lookup=${encodeURIComponent(link.trim())}`);
      if (!answer.ok) throw new Error(await answer.text());
      const { note, genre, ...found }: Found = await answer.json();
      const colors = found.cover ? await colorsOfCover(found.cover) : undefined;
      setDraft((d) => ({ ...d, ...found, year: found.year ? String(found.year) : d.year, genres: genre && !d.genres?.includes(genre) ? [...(d.genres ?? []), genre] : d.genres, kind: found.kind ?? d.kind, colors, links: { ...d.links, ...found.links } }));
      const missing = [!found.year && 'the year', !found.kind && 'the kind', !genre && 'the genre'].filter(Boolean).join(', ');
      setSaid(note ?? (missing ? `Filled in. Still to add by hand: ${missing}.` : 'Filled in. Add your rating and save.'));
    } catch (error) { setSaid(error instanceof Error ? error.message : 'The link could not be read'); } finally { setBusy(''); }
  };

  const save = async () => {
    const release = toRelease(draft), why = whyNot(release);
    if (why) return setSaid(why + '.');
    // Rated for the first time: today is the day, unless another was chosen.
    const was = log.releases.find((r) => r.id === release.id);
    if (was?.rating === null && release.rating !== null && release.rated === was.rated) release.rated = today();
    // A cover typed in by hand has had no colours read from it yet.
    if (release.cover && !release.colors) release.colors = await colorsOfCover(release.cover);
    if (await send('POST', release, `Saved ${draft.title}.`)) { setDraft(blank()); setLink(''); }
  };
  const coverChanged = (cover: string) => set({ cover, colors: undefined });

  // ---- The top of a year ----
  const years = yearsOf(log.releases);
  const [year, setYear] = useState(() => { const now = new Date().getFullYear(); return years.find((y) => y <= now) ?? years[0] ?? now; });
  const top = log.tops[String(year)] ?? { albums: [], singles: [] };
  const keep = (which: Which, ids: string[]) => send('PUT', { tops: { ...log.tops, [String(year)]: { ...top, [which]: ids } } }, `Saved the top ${WHICH_NAME[which]} of ${year}.`);
  const move = (which: Which, at: number, by: number) => { const ids = [...top[which]]; [ids[at], ids[at + by]] = [ids[at + by], ids[at]]; keep(which, ids); };
  const byId = (id: string) => log.releases.find((r) => r.id === id);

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
      <p className={styles.said} role="status">{busy ? `${busy}…` : said}</p>

      <section className={styles.box}>
        <h2>{draft.id ? `Change ${draft.title}` : 'Add a release'}</h2>
        <div className={styles.paste}>
          <label>Album link <input type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="Spotify, Apple Music or Bandcamp" /></label>
          <button type="button" onClick={fill} disabled={!link.trim() || Boolean(busy)}>Fill in from link</button>
        </div>
        {repeat && <p className={styles.repeat} role="alert">{repeat.title} by {repeat.artist} is in Heard already ({repeat.rating === null ? 'not rated' : `rated ${ratingOf(repeat)}`}). <button type="button" onClick={() => open(repeat)}>Open that one</button></p>}
        <div className={styles.form}>
          {draft.cover ? <img className={styles.cover} src={draft.cover} alt="" /> : <span className={styles.cover} />}
          <div className={styles.fields}>
            <label>Artist (the first one) <input value={draft.artist} onChange={(e) => set({ artist: e.target.value })} /></label>
            <label>Other artists, with commas <input value={draft.others} onChange={(e) => set({ others: e.target.value })} /></label>
            <label>Title <input value={draft.title} onChange={(e) => set({ title: e.target.value })} /></label>
            <label>Kind <select value={draft.kind} onChange={(e) => set({ kind: e.target.value as Kind })}>{KINDS.map((k) => <option key={k} value={k}>{KIND_NAME[k]}</option>)}</select></label>
            <label>Year it came out <input inputMode="numeric" value={draft.year} onChange={(e) => set({ year: e.target.value })} /></label>
            <fieldset className={styles.genres}>
              <legend>Genres (one or more)</legend>
              {GENRES.map((g) => {
                const on = draft.genres?.includes(g) ?? false;
                return <button key={g} type="button" aria-pressed={on} onClick={() => set({ genres: on ? draft.genres!.filter((x) => x !== g) : [...(draft.genres ?? []), g] })}>{g}</button>;
              })}
            </fieldset>
            <label>Tags, with commas <input value={draft.tags} onChange={(e) => set({ tags: e.target.value })} /></label>
            <label>Rating, 0 to 10 (empty: not rated yet) <input type="number" min={0} max={10} step={0.1} value={draft.rating} onChange={(e) => set({ rating: e.target.value })} /></label>
            <label>Rated on <input type="date" value={draft.rated} onChange={(e) => set({ rated: e.target.value })} /></label>
            <label className={styles.check}><input type="checkbox" checked={Boolean(draft.heart)} onChange={(e) => set({ heart: e.target.checked })} /> Loved it (heart)</label>
            <label className={styles.wide}>Thoughts <textarea rows={4} value={draft.thoughts} onChange={(e) => set({ thoughts: e.target.value })} /></label>
            <label className={styles.wide}>Cover address <input type="url" value={draft.cover} onChange={(e) => coverChanged(e.target.value)} /></label>
            {PLACES.map((place) => (
              <label key={place} className={styles.wide}>{PLACE_NAME[place]} link <input type="url" value={draft.links?.[place] ?? ''} onChange={(e) => set({ links: { ...draft.links, [place]: e.target.value } })} /></label>
            ))}
          </div>
        </div>
        <div className={home.links}>
          <button type="button" className={styles.main} onClick={save} disabled={Boolean(busy) || Boolean(repeat)}>{draft.id ? 'Save changes' : 'Save release'}</button>
          <button type="button" onClick={() => { setDraft(blank()); setLink(''); setSaid(''); }}>Clear</button>
        </div>
      </section>

      <section className={styles.box}>
        <h2>Top of the year</h2>
        {years.length === 0 ? <p>Add a release first.</p> : (
          <>
            <label>Year <select value={year} onChange={(e) => setYear(Number(e.target.value))}>{years.map((y) => <option key={y}>{y}</option>)}</select></label>
            <div className={styles.tops}>
              {(['albums', 'singles'] as Which[]).map((which) => {
                const rest = releases.filter((r) => r.year === year && whichOf(r.kind) === which && !top[which].includes(r.id));
                return (
                  <div key={which}>
                    <h3>Top {WHICH_NAME[which]} of {year}</h3>
                    <ol>
                      {top[which].map((id, at) => (
                        <li key={id}>
                          <span>{byId(id)?.title ?? id} <small>{byId(id)?.artist}, {byId(id) && ratingOf(byId(id)!)}</small></span>
                          <button type="button" aria-label="Move up" disabled={at === 0} onClick={() => move(which, at, -1)}>↑</button>
                          <button type="button" aria-label="Move down" disabled={at === top[which].length - 1} onClick={() => move(which, at, 1)}>↓</button>
                          <button type="button" aria-label="Take off the list" onClick={() => keep(which, top[which].filter((x) => x !== id))}>✕</button>
                        </li>
                      ))}
                    </ol>
                    {top[which].length === 0 && <p>Nothing on this list yet.</p>}
                    <div className={home.links}>
                      {rest.length > 0 && (
                        <select value="" onChange={(e) => e.target.value && keep(which, [...top[which], e.target.value])} aria-label={`Add to the top ${WHICH_NAME[which]}`}>
                          <option value="">Add a release…</option>
                          {rest.map((r) => <option key={r.id} value={r.id}>{r.title}, {r.artist} ({ratingOf(r)})</option>)}
                        </select>
                      )}
                      <button type="button" onClick={() => (top[which].length === 0 || confirm('Replace this list with the year\'s releases in order of rating?')) && keep(which, startTop(log.releases, year, which))}>Start from the ratings</button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      <section className={styles.box}>
        <h2>{releases.length} {releases.length === 1 ? 'release' : 'releases'}</h2>
        <div className={styles.bar}>
          {(Object.keys(SHOWN) as (keyof typeof SHOWN)[]).map((k) => <button key={k} type="button" aria-pressed={show === k} onClick={() => setShow(k)}>{SHOWN[k]} ({counts[k]})</button>)}
          <input type="search" value={words} onChange={(e) => setWords(e.target.value)} placeholder="Artist or title" aria-label="Search the releases" />
          {waiting > 0 && <Link href="/designer/log/rate">Rate them one at a time</Link>}
        </div>
        {releases.length > 0 && listed.length === 0 && <p>Nothing here.</p>}
        <ul className={styles.list}>
          {listed.map((r) => (
            <li key={r.id}>
              {r.cover ? <img src={r.cover} alt="" loading="lazy" /> : <span />}
              <span><b>{r.title}</b> {r.heart && '♥'}<br /><small>{byline(r)}. {KIND_NAME[r.kind]}, {r.genres.join(' and ')}, {r.year}. {r.rating === null ? 'Added' : 'Rated'} {r.rated}.</small></span>
              <strong>{ratingOf(r)}</strong>
              <button type="button" onClick={() => open(r)}>Change</button>
              <button type="button" onClick={() => confirm(`Take ${r.title} out of the log?`) && send('DELETE', { id: r.id }, `Took out ${r.title}.`)}>Remove</button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
