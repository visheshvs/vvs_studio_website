'use client';
// The Designer's pictures page (app/designer/pictures): one card for each place in the 3D room that takes a photo.
// Drop a photo on it or choose one; click the picture to say which part to keep in sight.
import { useState, type DragEvent, type MouseEvent } from 'react';
import { webCopy } from '@/components/photobook/webCopy';
import { coverCrop, SLOTS, type Kept, type KeptPhoto, type Slot } from '@/lib/roomPictures';
import styles from './room-pictures.module.css';

const URL = '/api/room-pictures';

function Card({ slot, photo, onFile, onPoint, onEmpty }: { slot: Slot; photo?: KeptPhoto; onFile: (file: File) => void; onPoint: (at: [number, number]) => void; onEmpty: () => void }) {
  const [over, setOver] = useState(false);
  const [size, setSize] = useState<[number, number] | null>(null);
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); const file = e.dataTransfer.files[0]; if (file) onFile(file); };
  const point = (e: MouseEvent<HTMLElement>) => { const box = e.currentTarget.getBoundingClientRect(); onPoint([(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height]); };
  const crop = size && photo ? coverCrop(size[0], size[1], slot.ratio, 1, photo.at) : null;
  return (
    <li className={styles.card} data-over={over} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
      <h3>{slot.name}</h3>
      <p>{slot.where}</p>
      <div className={styles.space}>
        {photo ? (
          <button type="button" className={styles.whole} title={slot.kind === 'photo' ? 'Click the part that must stay in sight' : undefined} onClick={slot.kind === 'photo' ? point : undefined}>
            <img src={`${URL}/files/${photo.file}`} alt={slot.name} onLoad={(e) => setSize([e.currentTarget.naturalWidth, e.currentTarget.naturalHeight])} />
            {crop && size && slot.kind === 'photo' && <i style={{ left: `${crop[0] / size[0] * 100}%`, top: `${crop[1] / size[1] * 100}%`, width: `${crop[2] / size[0] * 100}%`, height: `${crop[3] / size[1] * 100}%` }} />}
          </button>
        ) : <span className={styles.empty} style={{ aspectRatio: slot.ratio, width: `min(100%, ${15 * slot.ratio}rem)` }}>Drop a photo here</span>}
      </div>
      <div className={styles.row}>
        <label>{photo ? 'Choose another' : 'Choose a photo'}<input type="file" accept="image/*" onChange={(e) => { const file = e.target.files?.[0]; if (file) onFile(file); e.target.value = ''; }} /></label>
        {photo && <button type="button" onClick={onEmpty}>{slot.kind === 'photo' ? 'Back to the drawing' : 'Take it out'}</button>}
      </div>
    </li>
  );
}

export default function RoomPictures({ start, online }: { start: Kept; online: boolean }) {
  const [kept, setKept] = useState(start);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  async function ask(method: string, body: BodyInit | undefined, done: string) {
    setBusy(true);
    try {
      const res = await fetch(URL, { method, body });
      if (!res.ok) return setNote(await res.text());
      if (method !== 'PUT') setKept(await res.json());
      setNote(done);
    } catch { setNote('Could not reach the site on your Mac'); } finally { setBusy(false); }
  }
  async function take(slot: Slot, file: File) {
    setNote('Working on ' + file.name);
    let copy: Blob;
    try { copy = (await webCopy(file)).blob; } catch { return setNote(`This browser cannot read ${file.name}. In Photos, use File, Export, and choose JPEG.`); }
    const form = new FormData();
    form.set('slot', slot.id); form.set('original', file); form.set('web', new File([copy], 'web.jpg'));
    await ask('POST', form, slot.kind === 'photo' ? `${slot.name}: in. Reload the room to see it.` : `${slot.name}: kept. Tell Claude when they are all here.`);
  }
  const cards = (kind: Slot['kind']) => (
    <ul className={styles.cards}>
      {SLOTS.filter((s) => s.kind === kind).map((s) => (
        <Card key={s.id} slot={s} photo={kept[s.id]} onFile={(file) => take(s, file)} onPoint={(at) => ask('PATCH', JSON.stringify({ slot: s.id, at }), 'Moved')} onEmpty={() => ask('DELETE', JSON.stringify({ slot: s.id }), `${s.name}: empty`)} />
      ))}
    </ul>
  );
  const publish = () => { if (window.confirm('Send the originals to your private Cloudflare bucket, and smaller copies of the four photos to the public one?')) ask('PUT', undefined, 'Uploaded. They go live when the site is next pushed.'); };

  return (
    <main className={styles.page}>
      <header>
        <h1>Pictures for the room</h1>
        <p>Only on this Mac. The originals are kept in the folder room-pictures, as they are. The room uses smaller copies, without the camera&apos;s data or the place.</p>
        <div className={styles.row}>
          <a href="/designer">Designer</a>
          <a href="/" target="_blank">Look at the room</a>
          <button type="button" disabled={busy || !online} onClick={publish}>Upload to Cloudflare</button>
          <span role="status">{note || (online ? '' : 'Uploading is off: this copy of the site has no Cloudflare keys.')}</span>
        </div>
      </header>
      <h2>Shown as they are</h2>
      <p>Click a picture to choose the part that stays in sight. The outline is what the frame shows.</p>
      {cards('photo')}
      <h2>Artwork to redraw</h2>
      <p>Photos of the real artwork for the six frames on the wall. They are never published; a simple abstract version is drawn from each.</p>
      {cards('reference')}
    </main>
  );
}
