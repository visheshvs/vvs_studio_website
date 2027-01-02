'use client';
// The Designer's pictures page (app/designer/pictures): one panel for each place in the 3D room that takes a photo.
// A place can hold several photos, which take turns by the day. For the photo chosen in a panel: click the picture
// to say which part to keep in sight, zoom in on it, and see the place as it will look in the room.
import { useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent, type MouseEvent } from 'react';
import LibraryPicker from '@/components/designer/LibraryPicker';
import RoomPreview from '@/components/designer/RoomPreview';
import { webCopy } from '@/components/photobook/webCopy';
import type { RoomContent } from '@/lib/roomContent';
import { changed, coverCrop, MAX_ZOOM, photosFrom, pickForDay, SEASONS, shotsOf, SLOTS, withShots, type At, type Gone, type Season, type Shot, type Slot } from '@/lib/roomPictures';
import type { Room } from '@/lib/roomPictureStore';
import styles from './room-pictures.module.css';

const URL = '/api/room-pictures';
const fileOf = (file: string) => `${URL}/files/${file}`;
const SEASON_NAME: Record<Season, string> = { spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' };
type Light = 'day' | 'evening';
type Change = { at?: At; zoom?: number; season?: Season | '' };

// A value once it has stopped changing for a moment: the 3D view is not remade for every step of a slider.
function useSettled<T>(value: T, ms = 400): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => { const timer = setTimeout(() => setSettled(value), ms); return () => clearTimeout(timer); }, [value, ms]);
  return settled;
}

// A button that opens the Mac's file chooser.
function Choose({ children, many, main, disabled, onFiles, drops }: { children: React.ReactNode; many?: boolean; main?: boolean; disabled?: boolean; onFiles: (files: File[]) => void; drops?: boolean }) {
  const [over, setOver] = useState(false);
  const drop = drops ? {
    onDragOver: (e: DragEvent) => { e.preventDefault(); setOver(true); },
    onDragLeave: () => setOver(false),
    onDrop: (e: DragEvent) => { e.preventDefault(); setOver(false); onFiles(images(e.dataTransfer.files)); },
  } : {};
  return (
    <label className={styles.choose} data-main={main || undefined} data-off={disabled || undefined} data-over={over || undefined} {...drop}>
      {children}
      <input type="file" accept="image/*" multiple={many} disabled={disabled} onChange={(e) => { const files = images(e.target.files); e.target.value = ''; if (files.length) onFiles(files); }} />
    </label>
  );
}
const images = (files: FileList | null) => [...(files ?? [])].filter((f) => f.type.startsWith('image/') || /\.(heic|heif|jpe?g|png|tiff?|webp|avif)$/i.test(f.name));

type PlaceProps = {
  slot: Slot; shots: Shot[]; shown?: Shot; today?: Shot; gone?: Gone; waiting: boolean; busy: boolean;
  onShow: (file: string) => void; onTune: (file: string, change: Change) => void; onMove: (file: string, by: number) => void;
  onReplace: (files: File[]) => void; onAdd: (files: File[]) => void; onOut: (file: string) => void; onBack: () => void;
  children: React.ReactNode; // the place as it looks in the room
};

function Place({ slot, shots, shown, today, gone, waiting, busy, onShow, onTune, onMove, onReplace, onAdd, onOut, onBack, children }: PlaceProps) {
  const [over, setOver] = useState(false);
  const [size, setSize] = useState<{ file: string; w: number; h: number } | null>(null);
  // (Asked of the picture itself as well as on its arrival: one that was in before the page woke up sends no word.)
  const measure = (img: HTMLImageElement | null) => { if (img?.complete && img.naturalWidth && shown && size?.file !== shown.file) setSize({ file: shown.file, w: img.naturalWidth, h: img.naturalHeight }); };
  const known = shown && size?.file === shown.file ? size : null;
  const crop = known && shown ? coverCrop(known.w, known.h, slot.ratio, 1, shown.at, shown.zoom) : null;
  const index = shown ? shots.indexOf(shown) : -1, several = shots.length > 1;
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); const files = images(e.dataTransfer.files); if (files.length) (shown ? onReplace : onAdd)(files); };
  const point = (e: MouseEvent<HTMLElement>) => {
    if (!shown || e.detail === 0) return; // (a press of Enter has no place on the picture: the arrow keys move the point)
    const box = e.currentTarget.getBoundingClientRect();
    onTune(shown.file, { at: [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height] });
  };
  const nudge = (e: KeyboardEvent) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!shown || !step) return;
    e.preventDefault();
    const by = e.shiftKey ? 0.1 : 0.02;
    onTune(shown.file, { at: [shown.at[0] + step[0] * by, shown.at[1] + step[1] * by] });
  };
  return (
    <section className={styles.spot} id={slot.id} aria-labelledby={`${slot.id}-name`}>
      <header>
        <h2 id={`${slot.id}-name`}>{slot.name}</h2>
        <p>{slot.where}</p>
        {waiting && <p className={styles.badge}>Changed since the last upload</p>}
      </header>
      <div className={styles.cols}>
        <div className={styles.edit}>
          <div className={styles.frame} data-over={over || undefined} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
            {shown ? (
              <button type="button" className={styles.whole} aria-label={`${slot.name}: the part that stays in sight. Click it, or move it with the arrow keys.`} onClick={point} onKeyDown={nudge}>
                <img key={shown.file} src={fileOf(shown.file)} alt="" ref={measure} onLoad={(e) => measure(e.currentTarget)} />
                {crop && known && <i style={{ left: `${crop[0] / known.w * 100}%`, top: `${crop[1] / known.h * 100}%`, width: `${crop[2] / known.w * 100}%`, height: `${crop[3] / known.h * 100}%` }} />}
              </button>
            ) : <span className={styles.empty} style={{ aspectRatio: slot.ratio, width: `min(100%, ${13 * slot.ratio}rem)` }}>Drop a photo here</span>}
          </div>
          {shown && (
            <div className={styles.tune}>
              <p>Click the picture to choose the part that stays in sight. The outline is what the room shows.</p>
              <label>
                <span>Zoom</span>
                <input type="range" min={1} max={MAX_ZOOM} step={0.05} value={shown.zoom ?? 1} onChange={(e) => onTune(shown.file, { zoom: Number(e.target.value) })} />
                <output>{(shown.zoom ?? 1) === 1 ? 'None' : `${(shown.zoom ?? 1).toFixed(2).replace(/\.?0+$/, '')} times`}</output>
              </label>
              {several && (
                <label>
                  <span>Season</span>
                  <select value={shown.season ?? ''} onChange={(e) => onTune(shown.file, { season: e.target.value as Season | '' })}>
                    <option value="">Any time of year</option>
                    {SEASONS.map((s) => <option key={s} value={s}>{SEASON_NAME[s]}</option>)}
                  </select>
                </label>
              )}
            </div>
          )}
        </div>
        <div className={styles.roomCol}>{children}</div>
      </div>

      {several && (
        <div className={styles.turns}>
          <p>{shots.length} photos take turns here, one each day, in this order. A photo with a season is shown only in that season, and while it is that season the others wait.</p>
          <ol>
            {shots.map((s, i) => (
              <li key={s.file}>
                <button type="button" aria-pressed={s === shown} aria-label={`Photo ${i + 1} of ${shots.length}`} onClick={() => onShow(s.file)}><img src={fileOf(s.file)} alt="" /></button>
                <small>{[s.season && SEASON_NAME[s.season], s === today && 'In the room today'].filter(Boolean).join(', ') || `Photo ${i + 1}`}</small>
              </li>
            ))}
          </ol>
        </div>
      )}

      <div className={styles.acts}>
        {shown ? (
          <>
            <Choose main disabled={busy} onFiles={onReplace}>Replace this photo</Choose>
            <LibraryPicker many={false} disabled={busy} label="Replace from your library" onPick={onReplace} />
            <Choose many disabled={busy} onFiles={onAdd} drops>Add another photo</Choose>
            <LibraryPicker many disabled={busy} label="Add from your library" onPick={onAdd} />
            {several && <button type="button" disabled={busy || index === 0} onClick={() => onMove(shown.file, -1)}>Move this photo earlier</button>}
            {several && <button type="button" disabled={busy || index === shots.length - 1} onClick={() => onMove(shown.file, 1)}>Move this photo later</button>}
            <button type="button" disabled={busy} onClick={() => onOut(shown.file)}>{several ? 'Take this photo out' : 'Take the photo out'}</button>
          </>
        ) : (
          <>
            <Choose main disabled={busy} onFiles={onAdd}>Choose a photo</Choose>
            <LibraryPicker many={false} disabled={busy} onPick={onAdd} />
          </>
        )}
        {gone && <button type="button" className={styles.back} disabled={busy} onClick={onBack}><img src={fileOf(gone.file)} alt="" />Put the previous photo back</button>}
      </div>
      {!shown && <p className={styles.quiet}>Without a photo the room shows its own drawing here.</p>}
    </section>
  );
}

export default function RoomPictures({ start, online, content }: { start: Room; online: boolean; content: RoomContent }) {
  const [room, setRoom] = useState(start);
  const [picked, setPicked] = useState<Record<string, string>>({}); // the photo shown in each panel, by place
  const [working, setWorking] = useState<string | null>(() => (SLOTS.find((s) => start.kept[s.id]) ?? SLOTS[0]).id);
  const [light, setLight] = useState<Light>('day');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(0);
  const [today] = useState(() => new Date());
  const { kept, past, live } = room;

  // An address like /designer/pictures#shelfPrint opens on that place.
  useEffect(() => {
    const open = () => { const id = window.location.hash.slice(1); if (SLOTS.some((s) => s.id === id)) setWorking(id); };
    open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, []);

  // One request at a time, in the order they were made, so that two changes cannot cross on the way to the file.
  // Only the answer to the newest one is shown: an older answer would undo what has been done on the page since.
  const line = useRef<Promise<unknown>>(Promise.resolve()), newest = useRef(0);
  function ask(method: string, body: BodyInit | undefined, done: string): Promise<Room | null> {
    const mine = ++newest.current;
    setBusy((n) => n + 1);
    const answer = line.current.then(async () => {
      try {
        const res = await fetch(URL, { method, body });
        if (!res.ok) { setNote(await res.text()); return null; }
        const next: Room = await res.json();
        if (mine === newest.current) setRoom(next);
        setNote(done);
        return next;
      } catch { setNote('Could not reach the site on your Mac'); return null; } finally { setBusy((n) => n - 1); }
    });
    line.current = answer;
    return answer;
  }

  const shotsAt = (slot: string) => shotsOf(kept[slot]);

  // The point, the zoom and the season show on the page at once, and are written down when they have settled.
  const unsent = useRef<{ slot: string; file: string; change: Change; timer: ReturnType<typeof setTimeout> } | null>(null);
  const send = () => {
    const u = unsent.current;
    if (!u) return;
    clearTimeout(u.timer); unsent.current = null;
    ask('PATCH', JSON.stringify({ slot: u.slot, file: u.file, ...u.change }), 'Saved. Reload the room to see it.');
  };
  // A change still waiting when the page is left for another is written down then.
  useEffect(() => () => send(), []); // eslint-disable-line react-hooks/exhaustive-deps
  function tune(slot: Slot, file: string, change: Change) {
    setWorking(slot.id);
    setRoom((r) => ({ ...r, kept: withShots(r.kept, slot.id, shotsOf(r.kept[slot.id]).map((s) => (s.file === file ? changed(s, change) : s))) }));
    const u = unsent.current, same = u?.slot === slot.id && u.file === file;
    if (u && !same) send();
    if (unsent.current) clearTimeout(unsent.current.timer);
    unsent.current = { slot: slot.id, file, change: { ...(same ? u!.change : {}), ...change }, timer: setTimeout(send, 350) };
  }

  // Takes photos in: the first one instead of `instead` when it is named, the others added to the place.
  async function take(slot: Slot, files: File[], instead?: string) {
    setWorking(slot.id);
    send();
    let before = new Set(shotsAt(slot.id).map((s) => s.file));
    for (const [i, file] of files.entries()) {
      setNote('Working on ' + file.name);
      let copy: Blob;
      try { copy = (await webCopy(file)).blob; } catch { setNote(`This browser cannot read ${file.name}. In Photos, use File, Export, and choose JPEG.`); return; }
      const form = new FormData(), replace = i === 0 && instead;
      form.set('slot', slot.id); form.set('original', file); form.set('web', new File([copy], 'web.jpg'));
      if (replace) form.set('instead', instead); else form.set('add', 'yes');
      const next = await ask('POST', form, `${slot.name}: ${replace ? 'replaced' : 'added'}. Reload the room to see it.`);
      if (!next) return;
      const fresh = shotsOf(next.kept[slot.id]).find((s) => !before.has(s.file) && s.file !== instead) ?? shotsOf(next.kept[slot.id]).at(-1);
      if (fresh) setPicked((p) => ({ ...p, [slot.id]: fresh.file }));
      before = new Set(shotsOf(next.kept[slot.id]).map((s) => s.file));
    }
  }
  function move(slot: Slot, file: string, by: number) {
    setWorking(slot.id);
    send();
    const files = shotsAt(slot.id).map((s) => s.file), i = files.indexOf(file);
    if (i < 0 || i + by < 0 || i + by >= files.length) return;
    files.splice(i + by, 0, ...files.splice(i, 1));
    ask('PATCH', JSON.stringify({ slot: slot.id, order: files }), `${slot.name}: moved`);
  }
  async function back(slot: Slot, gone: Gone) {
    setWorking(slot.id);
    send();
    if (await ask('PATCH', JSON.stringify({ slot: slot.id, back: true }), `${slot.name}: the previous photo is back`)) setPicked((p) => ({ ...p, [slot.id]: gone.file }));
  }
  const out = (slot: Slot, file: string) => { setWorking(slot.id); send(); ask('DELETE', JSON.stringify({ slot: slot.id, file }), `${slot.name}: taken out. "Put the previous photo back" brings it back.`); };
  const publish = () => { send(); if (window.confirm('Send the originals to your private Cloudflare bucket, and smaller copies of the photos to the public one?')) ask('PUT', undefined, 'Uploaded. They go live when the site is next pushed.'); };

  // The room for the small view: every place with the photo chosen on this page, read from this Mac.
  const chosen = useMemo(() => photosFrom(Object.fromEntries(SLOTS.flatMap((s) => { const shots = shotsOf(kept[s.id]), shot = shots.find((x) => x.file === picked[s.id]) ?? shots[0]; return shot ? [[s.id, shot]] : []; })), `${URL}/files`), [kept, picked]);
  const roomPhotos = useSettled(chosen);

  return (
    <main className={styles.pics}>
      <header>
        <h1>Pictures for the room</h1>
        <p>Only on this Mac. The originals are kept in the folder room-pictures, as they are. The room uses smaller copies, without the camera&apos;s data or the place.</p>
      </header>
      <div className={`${styles.acts} ${styles.top}`}>
        <button type="button" data-main disabled={busy > 0 || !online} onClick={publish}>Upload to Cloudflare</button>
        <a href="/" target="_blank">Look at the room</a>
        <span role="status">{note || (online ? '' : 'Uploading is off: this copy of the site has no Cloudflare keys.')}</span>
      </div>
      {SLOTS.map((s) => {
        const shots = shotsAt(s.id), shown = shots.find((x) => x.file === picked[s.id]) ?? shots[0], gone = past[s.id]?.[0];
        return (
          <Place
            key={s.id} slot={s} shots={shots} shown={shown} today={pickForDay(shots, today)} gone={gone} busy={busy > 0}
            waiting={JSON.stringify(kept[s.id] ?? null) !== JSON.stringify(live[s.id] ?? null)}
            onShow={(file) => { setWorking(s.id); setPicked((p) => ({ ...p, [s.id]: file })); }}
            onTune={(file, change) => tune(s, file, change)} onMove={(file, by) => move(s, file, by)}
            onReplace={(files) => take(s, files, shown?.file)} onAdd={(files) => take(s, files)}
            onOut={(file) => out(s, file)} onBack={() => gone && back(s, gone)}
          >
            {working !== s.id ? <button type="button" onClick={() => setWorking(s.id)}>Show this place in the room</button>
              : !shown ? <p className={styles.quiet}>No photo here yet, so there is nothing to try in the room.</p>
              : (
                <>
                  <RoomPreview content={content} stop={s.stop} light={light} photos={roomPhotos} className={styles.view} />
                  <div className={styles.acts}>
                    <span>In the room:</span>
                    <button type="button" aria-pressed={light === 'day'} onClick={() => setLight('day')}>Day</button>
                    <button type="button" aria-pressed={light === 'evening'} onClick={() => setLight('evening')}>Evening</button>
                  </div>
                </>
              )}
          </Place>
        );
      })}
    </main>
  );
}
