'use client';
// The Designer's music page: Vishesh's own mixes and tracks, for the DJ Sets page and the room's
// record player. Drop files on it, name them, upload them.
import { useState } from 'react';
import { LOCAL_MUSIC, PUBLIC_MUSIC, whyNot, type Track } from '@/lib/musicTracks';
import styles from './room-pictures.module.css';

const URL = '/api/music';

export default function RoomMusic({ start, online }: { start: Track[]; online: boolean }) {
  const [tracks, setTracks] = useState(start);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);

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
      setNote('Taking in ' + file.name);
      const form = new FormData();
      form.set('file', file);
      if (!(await ask('POST', form, `${file.name}: in. It plays on the DJ Sets page on this Mac.`))) return;
    }
  }
  const publish = () => { if (window.confirm('Send these recordings to your public Cloudflare bucket? Anyone can then play and download them.')) ask('PUT', undefined, 'Uploaded. They go live when the site is next pushed.'); };

  return (
    <main className={styles.page}>
      <header>
        <h1>Music for the studio</h1>
        <p>Your own recordings, for the DJ Sets page and the record player in the room. MP3 or M4A. They stay on this Mac, in the folder studio-music, until you upload them.</p>
        <p>Upload only what you made or have permission to share. A mix of other people&apos;s songs needs their permission too; SoundCloud and Spotify players have that settled already.</p>
        <div className={styles.row}>
          <a href="/designer">Designer</a>
          <a href="/music/dj-sets" target="_blank">Look at DJ Sets</a>
          <button type="button" disabled={busy || !online} onClick={publish}>Upload to Cloudflare</button>
          <span role="status">{note || (online ? '' : 'Uploading is off: this copy of the site has no Cloudflare keys.')}</span>
        </div>
      </header>
      <label className={styles.dropMusic} data-over={over} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); take([...e.dataTransfer.files]); }}>
        Drop recordings here, or choose them
        <input type="file" multiple accept=".mp3,.m4a,audio/mpeg,audio/mp4" onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; take(files); }} />
      </label>
      <ul className={styles.tracks}>
        {tracks.map((t) => (
          <li key={t.file}>
            <form onSubmit={(e) => { e.preventDefault(); const form = new FormData(e.currentTarget); ask('PATCH', JSON.stringify({ file: t.file, title: form.get('title'), note: form.get('note') }), 'Saved'); }}>
              <label>Title<input name="title" defaultValue={t.title} required /></label>
              <label>One line about it<input name="note" defaultValue={t.note} /></label>
              <div className={styles.row}>
                <button type="submit" disabled={busy}>Save</button>
                <button type="button" disabled={busy} onClick={() => ask('DELETE', JSON.stringify({ file: t.file }), `${t.title}: off the list`)}>Take it off the list</button>
                <span>{Math.max(1, Math.round(t.size / 1024 / 1024))} MB</span>
              </div>
            </form>
            <audio controls preload="none"><source src={`${LOCAL_MUSIC}/${t.file}`} /><source src={`${PUBLIC_MUSIC}/${t.file}`} /></audio>
          </li>
        ))}
      </ul>
    </main>
  );
}
