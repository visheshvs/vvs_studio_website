'use client';
// The Designer's music page: records for the turntable and Vishesh's DJ sets. Drop files on it (an
// MP3 brings its own title, artist and artwork), complete what is missing, measure how loud they
// are so that they play at a similar volume, give a set its tracklist, and upload them.
import { useEffect, useRef, useState } from 'react';
import { measureFile } from '@/lib/loudness';
import { inOrder, isFarQuieter, isWav, levelOf, LOCAL_MUSIC, PUBLIC_MUSIC, readTracklist, shownOnSite, SITE_WORDS, siteState, tracklistText, volumeFor, whyNot, type Line, type Track } from '@/lib/musicTracks';
import styles from './room-music.module.css';

const URL = '/api/music';
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

// A recording's own player on this page, at the volume the site plays it at.
function Preview({ track }: { track: Track }) {
  const player = useRef<HTMLAudioElement>(null);
  useEffect(() => { if (player.current) player.current.volume = volumeFor(track.down); }, [track.down]);
  return <audio ref={player} controls preload="none" aria-label={`Listen to ${track.title}`}><source src={`${LOCAL_MUSIC}/${track.file}`} /><source src={`${PUBLIC_MUSIC}/${track.file}`} /></audio>;
}

// The box a set's tracklist is typed or pasted into. What is wrong with a line is said as it is typed.
function TracklistBox({ lines, title }: { lines?: Line[]; title: string }) {
  const [text, setText] = useState(() => tracklistText(lines)), read = readTracklist(text);
  // (Kept is judged by what the lines say, not how they were typed: "1. [0:00] A - B" is saved as "0:00 A - B".)
  const kept = JSON.stringify(read.lines) === JSON.stringify(lines ?? []);
  return (
    <details className={styles.tracklist} open={!!lines?.length || undefined}>
      <summary>Tracklist with times{lines?.length ? ` (${count(lines.length, 'line')})` : ''}</summary>
      <label>
        <span>One line for each track of a set or a long mix: the time it starts, then the artist, a dash and the title. On the site each line jumps to that time.</span>
        <textarea name="tracklist" rows={Math.min(14, Math.max(4, text.split('\n').length + 1))} value={text} spellCheck={false} aria-label={`Tracklist of ${title}`} placeholder={'0:00 Artist - Title\n4:35 Another artist - Another title\n1:02:30 A title alone'} onChange={(e) => setText(e.target.value)} />
      </label>
      {read.problems.length > 0
        ? <ul className={styles.problems} role="status">{read.problems.map((p) => <li key={p}>{p}</li>)}</ul>
        : <p role="status">{kept ? (read.lines.length ? `${count(read.lines.length, 'line')}, saved.` : 'Empty: the recording has no tracklist.') : read.lines.length ? `${count(read.lines.length, 'line')} read. Press Save to keep them.` : 'Emptied. Press Save to take the tracklist away.'}</p>}
    </details>
  );
}

export default function RoomMusic({ start, uploaded, online }: { start: Track[]; uploaded: Track[]; online: boolean }) {
  const [tracks, setTracks] = useState(start);
  const [site, setSite] = useState(uploaded); // the list that was uploaded last
  const [note, setNote] = useState<{ words: string; about?: string }>({ words: '' }); // what happened last, and to which recording
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [held, setHeld] = useState<string | null>(null); // the record being dragged to another place
  const [meter, setMeter] = useState<{ file: string; words: string } | null>(null); // the recording being measured, and how far it is
  const working = busy || !!meter;

  // Asks the site on this Mac, and answers with the list it gave back (null when it refused).
  async function ask(method: string, body: BodyInit | undefined, done: string, about?: string): Promise<Track[] | null> {
    setBusy(true);
    try {
      const res = await fetch(URL, { method, body });
      if (!res.ok) { setNote({ words: await res.text(), about }); return null; }
      const list: Track[] = await res.json();
      if (method === 'PUT') setSite(list); else setTracks(list);
      setNote({ words: done, about });
      return list;
    } catch { setNote({ words: 'Could not reach the site on your Mac', about }); return null; } finally { setBusy(false); }
  }
  // A new recording is measured as it comes in, so that it plays at the others' volume from the start.
  async function take(files: File[]) {
    let known = new Set(tracks.map((t) => t.file));
    for (const file of files) {
      const problem = whyNot(file.name, file.size);
      if (problem) return setNote({ words: `${file.name}: ${problem}` });
      setNote({ words: (isWav(file.name) ? 'Converting ' : 'Taking in ') + file.name });
      const form = new FormData();
      form.set('file', file);
      const list = await ask('POST', form, `${file.name}: in. Its place is in the order below, on this Mac.`);
      if (!list) return;
      for (const added of list.filter((t) => !known.has(t.file))) await measure(added);
      known = new Set(list.map((t) => t.file));
    }
    setNote({ words: `${files.length === 1 ? files[0].name : count(files.length, 'recording')}: in. Look for ${files.length === 1 ? 'it' : 'them'} in the order below, on this Mac.` });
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
      await ask('POST', form, 'The artwork is in', track);
    } catch { setNote({ words: `${file.name}: this picture could not be read. Try a JPEG or a PNG.`, about: track }); }
  }
  // How loud one recording is: its file is read from this Mac and measured here in the browser
  // (lib/loudness.ts). Nothing about the file itself is changed.
  async function measure(t: Track): Promise<boolean> {
    setMeter({ file: t.file, words: 'Fetching the recording from this Mac' });
    try {
      const res = await fetch(`${LOCAL_MUSIC}/${t.file}`);
      if (!res.ok) throw new Error('its file is not in the folder studio-music on this Mac, so it cannot be measured here');
      const loudness = await measureFile(await res.blob(), (words) => setMeter({ file: t.file, words }));
      if (loudness === null) throw new Error('there is no sound in it to measure');
      return !!(await ask('PATCH', JSON.stringify({ file: t.file, loudness }), `${t.title}: measured at ${loudness} LUFS`, t.file));
    } catch (error) {
      setNote({ words: `${t.title}: ${error instanceof Error && !(error instanceof TypeError) ? error.message : 'it could not be fetched from this Mac'}`, about: t.file });
      return false;
    } finally { setMeter(null); }
  }
  async function measureAll() {
    const failed: string[] = [];
    for (const t of tracks) if (!(await measure(t))) failed.push(t.title);
    setNote({ words: failed.length ? `Not measured: ${failed.join(', ')}. The others are.` : `All ${count(tracks.length, 'recording')} measured. They now play at a similar volume here; the site follows after an upload and a push.` });
  }
  const publish = () => { if (window.confirm('Send these recordings to your public Cloudflare bucket? Anyone can then play and download them.')) ask('PUT', undefined, 'Uploaded. They go live when the site is next pushed.'); };

  // What the site has, beside what is here.
  const states = tracks.map((t) => siteState(t, site)), shown = shownOnSite(tracks);
  const tally = (['on', 'changed', 'new', 'hidden'] as const).map((s) => [states.filter((x) => x === s).length, SITE_WORDS[s].toLowerCase()] as const).filter(([n]) => n).map(([n, words]) => `${n} ${words}`);
  const gone = site.filter((p) => !tracks.some((t) => t.file === p.file)).length + tracks.filter((t) => t.hidden && site.some((p) => p.file === t.file)).length;
  const both = (a: Track[], b: Track[]) => a.filter((t) => b.some((o) => o.file === t.file)).map((t) => t.file).join('\n');
  const reordered = both(shown, site) !== both(site, shown);
  const level = levelOf(tracks), faint = tracks.filter((t) => isFarQuieter(t, tracks)).length, unmeasured = tracks.filter((t) => typeof t.loudness !== 'number').length;
  const said = (file?: string) => (note.about === file ? note.words : '');

  return (
    <main className={styles.page}>
      <header>
        <h1>Music for the studio</h1>
        <p>Records for the turntable, and your own DJ sets. MP3, M4A or WAV (a WAV is turned into an M4A here, because it is ten times the size). The first on the list is on the turntable when the room opens, and they play in this order, round and round. They stay on this Mac, in the folder studio-music, until you upload them.</p>
        <p>Upload only what you made or have permission to share. A mix of other people&apos;s songs needs their permission too; SoundCloud and Spotify players have that settled already.</p>
        <div className={styles.acts}>
          <button type="button" className={styles.main} disabled={working || !online} onClick={publish}>Upload to Cloudflare</button>
          {tracks.length > 0 && <button type="button" disabled={working} onClick={measureAll}>Measure loudness of all</button>}
          <a href="/music/now-playing" target="_blank">Look at Now Playing</a>
          <a href="/music/dj-sets" target="_blank">Look at DJ Sets</a>
        </div>
        <p className={styles.said} role="status">{meter ? `${tracks.find((t) => t.file === meter.file)?.title ?? 'A recording'}: ${meter.words}` : said() || (online ? '' : 'Uploading is off: this copy of the site has no Cloudflare keys.')}</p>
        {tracks.length > 0 && <dl className={styles.facts}>
          <div><dt>On the site</dt><dd>{count(tracks.length, 'recording')} here: {tally.join(', ')}.{reordered ? ' The order here is not the order on the site.' : ''}{gone ? ` ${count(gone, 'recording')} will be taken out of the site's list at the next upload.` : ''} A change reaches the live site after an upload and a push.</dd></div>
          <div><dt>Loudness</dt><dd>{level === null ? 'Nothing is measured yet. Measure the recordings and the louder ones are turned down to the quietest, so that no record jumps out. The files themselves are not changed.' : `The louder recordings are turned down to the quietest one, ${level.toFixed(1)} LUFS, and none by more than 12 dB. (LUFS is how streaming services measure loudness: nearer to 0 is louder.)${faint ? ` ${count(faint, 'recording')} much quieter than that ${faint === 1 ? 'is' : 'are'} left as ${faint === 1 ? 'it is' : 'they are'}.` : ''}${unmeasured ? ` ${count(unmeasured, 'recording')} not measured yet.` : ''} An iPhone plays every recording as it is: it does not let a page set the volume.`}</dd></div>
          <div><dt>Plays</dt><dd>How often each recording was started is counted by Google Analytics, not here. There, open Reports, Engagement, Events and choose the event named music_started; it comes with the recording&apos;s title. (To see a count for each title, &quot;title&quot; has to be added once under Admin, Custom definitions.)</dd></div>
        </dl>}
      </header>
      <label className={styles.drop} data-over={over} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); take([...e.dataTransfer.files]); }}>
        Drop recordings here, or choose them
        <input type="file" multiple accept=".mp3,.m4a,.wav,audio/mpeg,audio/mp4,audio/wav" disabled={working} onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; take(files); }} />
      </label>
      {tracks.length > 1 && <section>
        <h2>The order</h2>
        <p>Drag a record to its place, or use the buttons. The first is on the turntable when the room opens, and they play from the top down. A new recording goes to the end.</p>
        <ol className={styles.order}>
          {tracks.map((t, i) => (
            <li key={t.file} draggable={!working} data-held={held === t.file || undefined}
              onDragStart={(e) => { setHeld(t.file); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', t.title); }}
              onDragEnd={() => setHeld(null)} onDragOver={(e) => { if (held) e.preventDefault(); }}
              onDrop={(e) => { e.preventDefault(); if (held) move(held, i); setHeld(null); }}>
              <span className={styles.place}>{i + 1}</span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {t.art ? <img src={`${LOCAL_MUSIC}/${t.art}`} alt="" draggable={false} onError={(e) => { const at = `${PUBLIC_MUSIC}/${t.art}`; if (e.currentTarget.src !== at) e.currentTarget.src = at; }} /> : <span className={styles.noArt} />}
              <span className={styles.what}><a href={`#${t.file}`} draggable={false}>{t.title}</a>{t.artist && <small>{t.artist}</small>}</span>
              <span className={styles.state} data-site={states[i]}>{SITE_WORDS[states[i]]}</span>
              <span className={styles.acts}>
                {i > 0 && <button type="button" disabled={working} aria-label={`${t.title}: to the top`} onClick={() => move(t.file, 0)}>To the top</button>}
                <button type="button" disabled={working || i === 0} aria-label={`${t.title}: up`} onClick={() => move(t.file, i - 1)}>Up</button>
                <button type="button" disabled={working || i === tracks.length - 1} aria-label={`${t.title}: down`} onClick={() => move(t.file, i + 1)}>Down</button>
              </span>
            </li>
          ))}
        </ol>
      </section>}
      {tracks.length > 0 && <h2>About each one</h2>}
      <ul className={styles.tracks}>
        {tracks.map((t, i) => (
          <li key={t.file} id={t.file}>
            <header>
              <h3>{t.title}</h3>
              <span className={styles.state} data-site={states[i]}>{SITE_WORDS[states[i]]}{t.hidden && site.some((p) => p.file === t.file) ? ': still there until the next upload' : ''}</span>
              <span>{Math.max(1, Math.round(t.size / 1024 / 1024))} MB</span>
            </header>
            <form onSubmit={(e) => { e.preventDefault(); const form = new FormData(e.currentTarget); ask('PATCH', JSON.stringify({ file: t.file, title: form.get('title'), artist: form.get('artist'), link: form.get('link'), note: form.get('note'), set: form.get('set') === 'on', tracklist: form.get('tracklist') }), 'Saved', t.file); }}>
              <label>Title<input name="title" defaultValue={t.title} required /></label>
              <label>Artist<input name="artist" defaultValue={t.artist} /></label>
              <label>Link to the music<input name="link" type="url" placeholder="https://" defaultValue={t.link} key={t.link} /></label>
              <label>One line about it<input name="note" defaultValue={t.note} /></label>
              <label className={styles.tick}><input name="set" type="checkbox" defaultChecked={t.set} />One of my DJ sets: show it on the DJ Sets page too</label>
              <TracklistBox lines={t.tracklist} title={t.title} />
              <div className={styles.acts}>
                <button type="submit" className={styles.main} disabled={working}>Save</button>
                <button type="button" disabled={working} onClick={() => { if (!t.tracklist?.length || window.confirm(`Take "${t.title}" off the list? Its tracklist is thrown away with it. The file stays in the folder studio-music.`)) ask('DELETE', JSON.stringify({ file: t.file }), `${t.title}: off the list. Its file is still in the folder studio-music.`); }}>Take it off the list</button>
                <span className={styles.said} role="status">{said(t.file)}</span>
              </div>
            </form>
            <div className={styles.side}>
              <div className={styles.art}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {t.art ? <img key={t.art} src={`${LOCAL_MUSIC}/${t.art}`} alt="" onError={(e) => { const at = `${PUBLIC_MUSIC}/${t.art}`; if (e.currentTarget.src !== at) e.currentTarget.src = at; }} /> : <span className={styles.noArt} />}
                <label className={styles.pick}>{t.art ? 'Change the artwork' : 'Add the artwork'}<input type="file" accept="image/*" disabled={working} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; takeArt(t.file, file); }} /></label>
              </div>
              <Preview track={t} />
              <div className={styles.box}>
                <p><b>Loudness:</b> {typeof t.loudness !== 'number' ? 'not measured yet, so it plays as it is.'
                  : `${t.loudness.toFixed(1)} LUFS. ${t.down ? `Played ${t.down.toFixed(1)} dB quieter, to match the quietest recording.` : isFarQuieter(t, tracks) ? 'Much quieter than the rest: it plays as it is and will still sound quieter, because the others are never turned down by more than 12 dB. Saving the recording louder and adding it again would mend that.' : 'Plays as it is.'}`}</p>
                <div className={styles.acts}>
                  <button type="button" disabled={working} aria-label={`Measure loudness of ${t.title}`} onClick={() => measure(t)}>{typeof t.loudness === 'number' ? 'Measure again' : 'Measure loudness'}</button>
                  {meter?.file === t.file && <span className={styles.said} role="status">{meter.words}</span>}
                </div>
              </div>
              <div className={styles.box}>
                <p><b>{t.hidden ? 'Hidden from the site.' : 'Shown on the site.'}</b> {t.hidden ? 'It stays on this Mac and on this list. The site does not show or play it, and it is not uploaded.' : 'Hide it to keep it on this Mac only: the site then leaves it out, here at once and on the live site after the next upload.'}</p>
                <div className={styles.acts}>
                  <button type="button" disabled={working} aria-pressed={!!t.hidden} aria-label={`Hide ${t.title} from the site`} onClick={() => ask('PATCH', JSON.stringify({ file: t.file, hidden: !t.hidden }), t.hidden ? 'Shown on the site again, after the next upload' : 'Hidden from the site', t.file)}>{t.hidden ? 'Show it on the site again' : 'Hide from the site'}</button>
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
