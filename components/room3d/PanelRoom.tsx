'use client';

// A live view of the 3D room in the side panel of the site's pages: the camera stands at that
// section's stop and stays there, things move, and the view leans a little to the mouse. It is
// laid over the panel's still picture and fades in when its first picture is drawn. Only a device
// that gets the 3D room on the home page, whose visitor has not chosen the Pages view, loads any of
// this; every other device keeps the picture. A click goes to the room itself, at that stop.
import { bookFamilies } from '@/lib/photobook/families';
import { useEffect, useRef, useState, useSyncExternalStore, type MouseEvent } from 'react';
import { useRouter } from 'next/navigation';
import { DESKTOP } from '@/lib/roomDesktop';
import type { RoomContent } from '@/lib/roomContent';
import { ROUTE, stopIndex } from '@/lib/roomRoute';
import { DARK, lightChoice, onLightChange } from '@/lib/light';
import { useNowPlaying } from '@/lib/nowPlaying';
import { onViewChange, pagesKept } from '@/lib/useViewMode';
import { runsRoom } from '@/lib/roomSupport';
import { CLOSE_UP_RATIO, stills, stops, wideView, type StopId } from '@/lib/studioHotspots';
import { keep } from '@/components/pages/panelCrop';
import type { RoomHandle } from './engine';
import { pictures, recordPicture } from './pictures';
import styles from './panel.module.css';


export default function PanelRoom({ stop, content, href }: { stop?: StopId; content: RoomContent; href: string }) {
  const mount = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  const plain = useSyncExternalStore(onViewChange, pagesKept, () => false);
  const router = useRouter();
  // The record wears the artwork of what is on the player, and turns while it plays.
  const handle = useRef<RoomHandle | null>(null);
  const art = useNowPlaying((s) => s.track?.artSrc ?? null) ?? content.tracks[0]?.artSrc ?? null, playing = useNowPlaying((s) => s.playing);
  useEffect(() => { if (shown) handle.current?.setRecord(art); }, [art, shown]);
  useEffect(() => { if (shown) handle.current?.setPlaying(playing); }, [playing, shown]);
  // Without loading the site again, so that music goes on playing.
  const toRoom = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    router.push(href);
  };

  useEffect(() => {
    const box = mount.current;
    if (!box) return;
    // Only beside the page (900 px and wider): as a banner on a phone the picture is enough.
    if (plain || !window.matchMedia('(min-width: 900px)').matches || !runsRoom()) return;
    let gone = false, dispose = () => {};
    const start = async () => {
      const { startRoom } = await import('./engine');
      if (gone || !box.isConnected) return;
      // The room wants the page it usually lives in. Here it gets empty stand-ins, kept out of
      // the document: it has nothing to open and nothing to scroll.
      const el = () => document.createElement('div');
      const fail = () => { setShown(false); dispose(); dispose = () => {}; box.replaceChildren(); };
      try {
        const room = startRoom({
          elements: { root: el(), mount: box, track: el(), fader: document.createElement('canvas'), poster: null, desk: el(), deskFocus: () => null, journal: el(), journalFocus: () => null, shelf: el(), frame: el(), films: el(), panel: el(), targets: {}, dock: el(), readout: null },
          // The same view as the still picture under it: a close-up (16:10), or the wide picture.
          params: new URLSearchParams({
            panel: '1', glow: '0', stop: String(stop ? stopIndex(stop) : 0), keep: String(keep[stop ?? 'wide'] / 100),
            ...(stop ? { ratio: String(CLOSE_UP_RATIO) } : { ratio: String(stills.wide.ratio), master: '1' }),
          }),
          hash: '',
          words: {
            entries: content.entries.map(({ date, title, href: to, external }) => ({ date, title, href: to, external })),
            listHeading: 'journal', substack: 'Read on Substack',
            screen: { menu: 'Studio', layout: DESKTOP },
            books: content.books, fonts: bookFamilies(content.books), gallery: content.gallery, pictures: { ...pictures, ...content.photos, ...recordPicture(content.tracks[0]?.artSrc) },
          },
          wideView, stops, route: ROUTE, targets: [],
          onTarget: () => {}, known: () => false, onWindow: () => {}, onEnter: () => {},
          onState: (state) => { if (state.ready && !gone) setShown(true); },
          onFail: fail,
          dev: false,
        });
        const unsubscribe = onLightChange(() => { const light = lightChoice() ?? (window.matchMedia(DARK).matches ? 'evening' : 'day'); room.setLight(light); });
        handle.current = room;
        dispose = () => { handle.current = null; unsubscribe(); room.dispose(); };
        if (gone) dispose();
      } catch { box.replaceChildren(); }
    };
    // After the page itself has settled: the picture is already there, the room can wait.
    const idle = window.requestIdleCallback ? window.requestIdleCallback(() => void start(), { timeout: 2500 }) : window.setTimeout(() => void start(), 600);
    return () => {
      gone = true;
      setShown(false);
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle); else window.clearTimeout(idle);
      dispose();
      box.replaceChildren();
    };
  }, [stop, content, plain]);

  return <a ref={mount as never} href={href} className={styles.live} data-on={shown} onClick={toRoom} aria-label="Go to this place in the room" tabIndex={-1} />;
}
