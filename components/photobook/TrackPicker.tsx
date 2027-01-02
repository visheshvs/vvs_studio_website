'use client';

import { useState } from 'react';
import type { Photobook, Track } from '@/lib/photobook/model';
import { SERVICES } from '@/lib/photobook/track';

// The music suggested to a reader: a pasted link becomes the other site's own player.
export default function TrackPicker({ track, change }: { track?: Track; change: (edit: (book: Photobook) => Photobook, key?: string) => void }) {
  const [link, setLink] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  async function add() {
    setBusy(true);
    setNote('Looking it up…');
    try {
      const res = await fetch('/api/book-track', { method: 'POST', body: JSON.stringify({ link }) });
      if (!res.ok) return setNote(await res.text());
      const found: Track = await res.json();
      change((b) => ({ ...b, track: found }));
      setLink('');
      setNote('');
    } catch {
      setNote('Could not reach the site on your Mac');
    } finally {
      setBusy(false);
    }
  }

  if (track) {
    return (
      <>
        <input aria-label="Name of the track" value={track.title} onChange={(e) => change((b) => ({ ...b, track: { ...track, title: e.target.value } }), 'track-title')} />
        <p>From {SERVICES[track.service].name}. <a href={track.link} target="_blank" rel="noreferrer">Open it ↗</a> Readers can start it below the book: see Preview.</p>
        <button onClick={() => change((b) => ({ ...b, track: undefined }))}>Remove the music</button>
      </>
    );
  }
  return (
    <>
      <input aria-label="Link to a track" placeholder="Paste a link or embed code" value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && link.trim() && !busy && void add()} />
      <button disabled={busy || !link.trim()} onClick={add}>Add the music</button>
      <p role="status">{note || 'A track or album for the reader to play along: a link from SoundCloud or Spotify, or the embed code from Bandcamp.'}</p>
    </>
  );
}
