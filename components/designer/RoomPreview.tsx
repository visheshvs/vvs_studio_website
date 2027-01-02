'use client';
// A small live view of the 3D room at one stop, for the Designer's editors: what the room will look like
// with what is on this page now. The camera stands still at the stop. The room is started the same way as
// in a page's side panel (components/room3d/PanelRoom.tsx), but the light comes from this page, not from
// what the visitor chose, and the gallery wall and the room's pictures can be replaced by what is passed.
// When they change, a new room is drawn behind the one in sight and takes its place once it is ready: a
// moment after the last change, not on every step of one. Where the 3D room cannot run, the still picture
// of the stop stays, with a line that says so.
import { useEffect, useRef, useState } from 'react';
import { bookFamilies } from '@/lib/photobook/families';
import type { Hung } from '@/lib/galleryWall';
import { DESKTOP } from '@/lib/roomDesktop';
import type { RoomContent } from '@/lib/roomContent';
import type { RoomPhotos } from '@/lib/roomPictures';
import { ROUTE, stopIndex } from '@/lib/roomRoute';
import { runsRoom } from '@/lib/roomSupport';
import { CLOSE_UP_RATIO, closeUp, stills, stops, wideView, type StopId } from '@/lib/studioHotspots';
import { pictures, recordPicture } from '@/components/room3d/pictures';
import styles from './RoomPreview.module.css';

const WAIT = 500; // how long after the last change the room is drawn again

export default function RoomPreview({ content, stop, light = 'day', gallery, photos, className }: {
  content: RoomContent;        // the room as the site has it (getRoomContent)
  stop?: StopId;               // where the camera stands; the wide view without it
  light?: 'day' | 'evening';
  gallery?: Hung[];            // shown instead of content.gallery
  photos?: RoomPhotos;         // shown instead of content.photos
  className?: string;
}) {
  const mount = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'drawing' | 'on' | 'off'>('drawing');
  const inSight = useRef<(() => void) | null>(null); // puts away the room that is in sight
  const started = useRef(false);
  // What is shown, as words: the room is drawn again when these change, not when the page merely draws itself again.
  const shown = JSON.stringify([gallery ?? content.gallery, photos ?? content.photos]);
  const latest = useRef({ content, gallery, photos });
  latest.current = { content, gallery, photos };

  useEffect(() => {
    const box = mount.current;
    if (!box) return;
    if (!runsRoom()) { setState('off'); return; }
    let gone = false, putAway: (() => void) | null = null;
    const start = async () => {
      const { startRoom } = await import('@/components/room3d/engine');
      if (gone || !box.isConnected) return;
      const { content: all, gallery: hung, photos: own } = latest.current;
      const layer = document.createElement('div');
      layer.className = styles.layer;
      box.append(layer);
      // The room wants the page it usually lives in. Here it gets empty stand-ins, kept out of the document.
      const el = () => document.createElement('div');
      let room: { dispose: () => void } | null = null, done = false, ready = false;
      const mine = () => { if (done) return; done = true; room?.dispose(); layer.remove(); };
      putAway = mine;
      // Its first picture is drawn: it takes the place of the room that was in sight.
      const show = () => {
        if (ready || done || gone) return;
        ready = true; putAway = null;
        inSight.current?.();
        inSight.current = mine;
        layer.dataset.on = 'true';
        setState('on');
      };
      const fail = () => { mine(); if (inSight.current === mine) inSight.current = null; if (putAway === mine) putAway = null; if (!inSight.current) setState('off'); };
      try {
        room = startRoom({
          elements: { root: el(), mount: layer, track: el(), fader: document.createElement('canvas'), poster: null, desk: el(), deskFocus: () => null, journal: el(), journalFocus: () => null, shelf: el(), frame: el(), films: el(), panel: el(), targets: {}, dock: el(), readout: null },
          params: new URLSearchParams({
            panel: '1', glow: '0', light, stop: String(stop ? stopIndex(stop) : 0), keep: '0.5',
            ...(stop ? { ratio: String(CLOSE_UP_RATIO) } : { ratio: String(stills.wide.ratio), master: '1' }),
          }),
          hash: '',
          words: {
            entries: all.entries.map(({ date, title, href, external }) => ({ date, title, href, external })),
            listHeading: 'journal', substack: 'Read on Substack',
            screen: { menu: 'Studio', layout: DESKTOP },
            books: all.books, fonts: bookFamilies(all.books), gallery: hung ?? all.gallery, pictures: { ...pictures, ...(own ?? all.photos), ...recordPicture(all.tracks[0]?.artSrc) },
          },
          wideView, stops, route: ROUTE, targets: [],
          onTarget: () => {}, known: () => false, onWindow: () => {}, onEnter: () => {},
          onState: (now) => { if (now.ready) show(); },
          onFail: fail,
          dev: false,
        });
      } catch { fail(); }
    };
    const timer = window.setTimeout(() => void start(), started.current ? WAIT : 0);
    started.current = true;
    return () => { gone = true; window.clearTimeout(timer); putAway?.(); };
  }, [shown, stop, light]);
  // Leaving the page puts the room away.
  useEffect(() => () => { inSight.current?.(); inSight.current = null; }, []);

  const still = stop ? closeUp(stop, light) : stills.wide[light];
  return (
    <div ref={mount} className={[styles.box, className].filter(Boolean).join(' ')} style={{ aspectRatio: stop ? CLOSE_UP_RATIO : stills.wide.ratio }} data-state={state}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={still} alt="" />
      {state !== 'on' && <p role="status">{state === 'drawing' ? 'Drawing the room' : 'The 3D room cannot run in this browser. This is a still picture of the room as the site has it: it does not show your changes.'}</p>}
    </div>
  );
}
