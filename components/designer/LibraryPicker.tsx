'use client';
// "From your library": choose photos that are already on this Mac, and get them as files, as if they had
// been dropped on the page. The photos are the photobooks', the gallery wall's and the room's
// (lib/designerLibrary.ts); nothing is changed where they are, the editor that asks gets a copy.
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { fileNameFor, filterLibrary, SOURCES, titleOf, whereOf, type LibraryEntry, type Source } from '@/lib/designerLibraryView';
import styles from './library.module.css';

// The field and the chips that narrow the library down, and the photos that are left. Shared with the
// Photo library page.
export function useLibraryFilter(photos: LibraryEntry[]) {
  const [text, setText] = useState('');
  const [only, setOnly] = useState<Source[]>([]);
  const shown = useMemo(() => filterLibrary(photos, text, only), [photos, text, only]);
  return { text, setText, only, setOnly, shown };
}
type Filter = ReturnType<typeof useLibraryFilter>;

export function LibraryFilter({ photos, filter, children }: { photos: LibraryEntry[]; filter: Filter; children?: React.ReactNode }) {
  const { text, setText, only, setOnly } = filter;
  return (
    <div className={styles.filter}>
      <label>
        <span>Find</span>
        <input type="search" value={text} placeholder="A name, a book, a place" autoFocus onChange={(e) => setText(e.target.value)} />
      </label>
      <div className={styles.chips} role="group" aria-label="Show only">
        <span>Show only</span>
        {SOURCES.map(({ id, name }) => (
          <button key={id} type="button" className={styles.chip} aria-pressed={only.includes(id)}
            onClick={() => setOnly(only.includes(id) ? only.filter((s) => s !== id) : [...only, id])}>
            {name}<i>{photos.filter((p) => p.uses.some((u) => u.source === id)).length}</i>
          </button>
        ))}
      </div>
      {children}
    </div>
  );
}

export default function LibraryPicker({ onPick, label = 'From your library', many = true, disabled = false }: {
  onPick: (files: File[]) => void;
  label?: string;
  many?: boolean;      // one photo or several
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={styles.open} disabled={disabled} aria-haspopup="dialog" onClick={() => setOpen(true)}>{label}</button>
      {open && createPortal(<Chooser many={many} onPick={onPick} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

function Chooser({ many, onPick, onClose }: { many: boolean; onPick: (files: File[]) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [photos, setPhotos] = useState<LibraryEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [again, setAgain] = useState(0);
  const [chosen, setChosen] = useState<string[]>([]); // ids, in the order they were chosen
  const [busy, setBusy] = useState('');
  const [wrong, setWrong] = useState('');
  const fetching = useRef<AbortController | null>(null);
  const filter = useLibraryFilter(photos ?? []);

  // A modal dialog: the page behind it is out of reach, Escape closes it, and the button that opened it
  // gets the keyboard back.
  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
    // The editors listen for keys on the whole window (Delete takes out what is chosen on the page, Command-Z
    // undoes). A key pressed in here is for the dialog alone, so it goes no further.
    const quiet = (e: KeyboardEvent) => e.stopPropagation();
    el?.addEventListener('keydown', quiet);
    return () => { el?.removeEventListener('keydown', quiet); fetching.current?.abort(); };
  }, []);

  useEffect(() => {
    let live = true;
    fetch('/api/designer-library')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('The list did not come'))))
      .then((data: { photos: LibraryEntry[] }) => { if (live) setPhotos(data.photos); })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [again]);

  const toggle = (id: string) => {
    setWrong('');
    setChosen((now) => (now.includes(id) ? now.filter((c) => c !== id) : many ? [...now, id] : [id]));
  };

  // The originals come one after the other, so that a dozen large files never load at once.
  async function use() {
    const picked = chosen.map((id) => photos?.find((p) => p.id === id)).filter((p): p is LibraryEntry => Boolean(p));
    if (!picked.length || busy) return;
    const stop = new AbortController(), files: File[] = [];
    fetching.current = stop;
    setWrong('');
    for (const [i, photo] of picked.entries()) {
      setBusy(picked.length > 1 ? `Fetching photo ${i + 1} of ${picked.length}` : 'Fetching the photo');
      try {
        const response = await fetch(photo.full, { signal: stop.signal });
        if (!response.ok) throw new Error('Not there');
        const data = await response.blob(), type = data.type || 'image/jpeg';
        files.push(new File([data], fileNameFor(photo.name, type), { type }));
      } catch {
        if (stop.signal.aborted) return;
        setBusy('');
        setWrong(`“${titleOf(photo)}” could not be read from this Mac, so nothing was added. Take it out of your choice, or try again.`);
        return;
      }
    }
    setBusy('');
    onPick(files);
    dialog.current?.close();
  }

  const none = photos && !photos.length;
  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="library-title" onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
      <header>
        <h2 id="library-title">Photos on this Mac</h2>
        {photos && !none && <p>{photos.length} photo{photos.length === 1 ? '' : 's'} from your photobooks, the gallery wall and the room</p>}
        <button type="button" className={styles.button} onClick={() => dialog.current?.close()}>Close</button>
      </header>
      {photos && !none && <LibraryFilter photos={photos} filter={filter} />}
      <div className={styles.body}>
        {failed ? (
          <>
            <p>The photos on this Mac could not be listed.</p>
            <button type="button" className={styles.button} onClick={() => { setFailed(false); setAgain(again + 1); }}>Try again</button>
          </>
        ) : !photos ? <p>Looking for the photos on this Mac</p>
          : none ? <p>There are no photos on this Mac yet. A photo shows up here once it has been added to a photobook, the gallery wall or the room.</p>
          : !filter.shown.length ? <p>No photo matches. Clear the field, or switch a chip off.</p>
          : (
            <ul className={styles.grid}>
              {filter.shown.map((photo) => {
                const place = chosen.indexOf(photo.id);
                return (
                  <li key={photo.id}>
                    <button type="button" className={styles.pick} aria-pressed={place >= 0} disabled={Boolean(busy)} title={`${titleOf(photo)} (${photo.name}), ${whereOf(photo)}`}
                      onClick={() => toggle(photo.id)}>
                      <img src={photo.thumb} alt="" loading="lazy" decoding="async" />
                      <b>{titleOf(photo)}</b>
                      <span>{whereOf(photo)}</span>
                      {place >= 0 && <em aria-hidden="true">{many ? place + 1 : '✓'}</em>}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
      </div>
      <footer>
        <p role="status" data-wrong={wrong ? '' : undefined}>
          {wrong || busy || (chosen.length ? `${chosen.length} chosen` : many ? 'Click the photos you want.' : 'Click the photo you want.')}
        </p>
        {many && chosen.length > 0 && !busy && <button type="button" className={styles.button} onClick={() => { setChosen([]); setWrong(''); }}>Choose none</button>}
        <button type="button" className={styles.button} onClick={() => dialog.current?.close()}>Cancel</button>
        <button type="button" className={`${styles.button} ${styles.main}`} disabled={!chosen.length || Boolean(busy)} onClick={use}>
          {many ? 'Use these photos' : 'Use this photo'}
        </button>
      </footer>
    </dialog>
  );
}
