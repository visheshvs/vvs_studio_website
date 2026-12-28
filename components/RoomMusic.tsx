'use client';
// The Designer's music page: records for the turntable and Vishesh's DJ sets. Drop files on it (an
// MP3 brings its own title, artist and artwork), complete what is missing, upload them.
import { useState } from 'react';
import { inOrder, isWav, LOCAL_MUSIC, PUBLIC_MUSIC, whyNot, type Track } from '@/lib/musicTracks';
import styles from './room-pictures.module.css';

const URL = '/api/music';

export default function RoomMusic({ start, online }: { start: Track[]; online: boolean }) {
  const [tracks, setTracks] = useState(start);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [held, setHeld] = useState<string | null>(null); // the record being dragged to another place

  async function ask(method: string, body: BodyInit | undefined, done: string) {
    setBusy(true);
    try {
      const res = await fetch(URL, { method, body });
      if (!res.ok) { setNote(await res.text()); return false; }
      if (method !== 'PUT') setTracks(await res.json());
      setNote(done);
      return true;
    } catch { setNote('Could not reach the site on your Mac'); return false; } finally { setBusy(false); }
  }
  async function take(files: File[]) {
    for (const file of files) {
      const problem = whyNot(file.name, file.size);
      if (problem) return setNote(`${file.name}: ${problem}`);
      setNote((isWav(file.name) ? 'Converting ' : 'Taking in ') + file.name);
      const form = new FormData();
      form.set('file', file);
      if (!(await ask('POST', form, `${file.name}: in. Its place is in the order below, on this Mac.`))) return;
    }
  }
  // Moves one to another place, here at once and then in the list on this Mac.
  async function move(file: string, to: number) {
    const files = tracks.map((t) => t.file), from = files.indexOf(file);
    if (from < 0 || to < 0 || to >= files.length || to === from) return;
    files.splice(to, 0, ...files.splice(from, 1));
    const before = tracks;
    setTracks(inOrder(tracks, files));
    if (!(await ask('PATCH', JSON.stringify({ order: files }), `${tracks[from].title}: now number ${to + 1}`))) setTracks(before);
  }
  // Any picture, made into a square web copy first.
  async function takeArt(track: string, file: File | undefined) {
    if (!file) return;
    try {
      const image = await createImageBitmap(file), side = Math.min(image.width, image.height), S = Math.min(1200, side), canvas = document.createElement('canvas');
      canvas.width = canvas.height = S;
      canvas.getContext('2d')!.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, S, S);
      const web = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.88));
      if (!web) throw new Error();
      const form = new FormData();
      form.set('file', web, 'art.jpg');
      form.set('track', track);
      await ask('POST', form, 'The artwork is in');
    } catch { setNote(`${file.name}: this picture could not be read. Try a JPEG or a PNG.`); }
  }
  const publish = () => { if (window.confirm('Send these recordings to your public Cloudflare bucket? Anyone can then play and download them.')) ask('PUT', undefined, 'Uploaded. They go live when the site is next pushed.'); };

  return (
    <main className={styles.page}>
      <header>
        <h1>Music for the studio</h1>
        <p>Records for the turntable, and your own DJ sets. MP3, M4A or WAV (a WAV is turned into an M4A here, because it is ten times the size). The first on the list is on the turntable when the room opens, and they play in this order, round and round. They stay on this Mac, in the folder studio-music, until you upload them.</p>
        <p>Upload only what you made or have permission to share. A mix of other people&apos;s songs needs their permission too; SoundCloud and Spotify players have that settled already.</p>
        <div className={styles.row}>
          <a href="/designer">Designer</a>
          <a href="/music/now-playing" target="_blank">Look at Now Playing</a>
          <a href="/music/dj-sets" target="_blank">Look at DJ Sets</a>
          <button type="button" disabled={busy || !online} onClick={publish}>Upload to Cloudflare</button>
          <span role="status">{note || (online ? '' : 'Uploading is off: this copy of the site has no Cloudflare keys.')}</span>
        </div>
      </header>
      <label className={styles.dropMusic} data-over={over} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); take([...e.dataTransfer.files]); }}>
        Drop recordings here, or choose them
        <input type="file" multiple accept=".mp3,.m4a,.wav,audio/mpeg,audio/mp4,audio/wav" onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; take(files); }} />
      </label>
      {tracks.length > 1 && <section>
        <h2>The order</h2>
        <p>Drag a record to its place, or use the buttons. The first is on the turntable when the room opens, and they play from the top down. A new recording goes to the end. The live site follows after an upload and a push.</p>
        <ol className={styles.order}>
          {tracks.map((t, i) => (
            <li key={t.file} draggable={!busy} data-held={held === t.file || undefined}
              onDragStart={(e) => { setHeld(t.file); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', t.title); }}
              onDragEnd={() => setHeld(null)} onDragOver={(e) => { if (held) e.preventDefault(); }}
              onDrop={(e) => { e.preventDefault(); if (held) move(held, i); setHeld(null); }}>
              <span className={styles.place}>{i + 1}</span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {t.art ? <img src={`${LOCAL_MUSIC}/${t.art}`} alt="" draggable={false} onError={(e) => { const at = `${PUBLIC_MUSIC}/${t.art}`; if (e.currentTarget.src !== at) e.currentTarget.src = at; }} /> : <span className={styles.noArt} />}
              <span className={styles.what}><b>{t.title}</b>{t.artist && <small>{t.artist}</small>}</span>
              <span className={styles.row}>
                {i > 0 && <button type="button" disabled={busy} aria-label={`${t.title}: to the top`} onClick={() => move(t.file, 0)}>To the top</button>}
                <button type="button" disabled={busy || i === 0} aria-label={`${t.title}: up`} onClick={() => move(t.file, i - 1)}>Up</button>
                <button type="button" disabled={busy || i === tracks.length - 1} aria-label={`${t.title}: down`} onClick={() => move(t.file, i + 1)}>Down</button>
              </span>
            </li>
          ))}
        </ol>
        <h2>About each one</h2>
      </section>}
      <ul className={styles.tracks}>
        {tracks.map((t) => (
          <li key={t.file}>
            <form onSubmit={(e) => { e.preventDefault(); const form = new FormData(e.currentTarget); ask('PATCH', JSON.stringify({ file: t.file, title: form.get('title'), artist: form.get('artist'), link: form.get('link'), note: form.get('note'), set: form.get('set') === 'on' }), 'Saved'); }}>
              <label>Title<input name="title" defaultValue={t.title} required /></label>
              <label>Artist<input name="artist" defaultValue={t.artist} /></label>
              <label>Link to the music<input name="link" type="url" placeholder="https://" defaultValue={t.link} key={t.link} /></label>
              <label>One line about it<input name="note" defaultValue={t.note} /></label>
              <label className={styles.tick}><input name="set" type="checkbox" defaultChecked={t.set} />One of my DJ sets: show it on the DJ Sets page too</label>
              <div className={styles.row}>
                <button type="submit" disabled={busy}>Save</button>
                <button type="button" disabled={busy} onClick={() => ask('DELETE', JSON.stringify({ file: t.file }), `${t.title}: off the list`)}>Take it off the list</button>
                <span>{Math.max(1, Math.round(t.size / 1024 / 1024))} MB</span>
              </div>
            </form>
            <div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {t.art && <img key={t.art} className={styles.artwork} src={`${LOCAL_MUSIC}/${t.art}`} alt="" onError={(e) => { const at = `${PUBLIC_MUSIC}/${t.art}`; if (e.currentTarget.src !== at) e.currentTarget.src = at; }} />}
              <div className={styles.row}><label>{t.art ? 'Change the artwork' : 'Add the artwork'}<input type="file" accept="image/*" disabled={busy} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; takeArt(t.file, file); }} /></label></div>
              <audio controls preload="none"><source src={`${LOCAL_MUSIC}/${t.file}`} /><source src={`${PUBLIC_MUSIC}/${t.file}`} /></audio>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
