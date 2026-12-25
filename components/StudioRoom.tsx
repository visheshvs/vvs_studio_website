'use client';

// The 2D room: a still of the 3D room with a link on every object. Pointing at an object, or at its
// name in the bar, makes it glow. Choosing one pushes the picture in, shows the object close up and
// then opens the page. The picture and all the links are in the published page before any script
// runs. This file must not import three.js.
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type SyntheticEvent } from 'react';
import { GIVE_UP, LEAVE_ROOM } from '@/components/RoomVeil';
import { chooseLight, eveningMedia } from '@/lib/light';
import { useLight } from '@/lib/useLight';
import TopBar from '@/components/room3d/TopBar';
import bar from '@/components/room3d/room3d.module.css';
import { closeUp, closeUpFocus, hotspots, placeInStill, PLAIN_SITE, stills, type Hotspot, type StopId, inStill } from '@/lib/studioHotspots';
import styles from './studio-room.module.css';

// how long the push-in is watched before the veil starts to close, in milliseconds
const PUSH_IN = 700;
const TALL = '(max-aspect-ratio: 4/5)'; // the same shape as in studio-room.module.css

// Where each link lies, in the wide picture and in the upright one. The style sheet picks.
const places = hotspots.map((h) => ({ h, wide: placeInStill(h, stills.wide), tall: placeInStill(h, stills.tall) }));
const percent = (n: number) => n.toFixed(2) + '%';
const glow = (outline: number[][]) => outline.map((p) => p.map((n) => n.toFixed(1)).join()).join(' ');

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const modified = (e: MouseEvent) => e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;
// the section whose link or name an event happened on
const sectionOf = (e: SyntheticEvent) => {
  const id = (e.target as Element).closest('[data-section]')?.getAttribute('data-section');
  return hotspots.find((h) => h.id === id);
};

export default function StudioRoom({ onPlain, on3D }: { onPlain: () => void; on3D?: () => void }) {
  const router = useRouter();
  const { choice, light } = useLight();
  const names = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  // the stop whose close-up is wanted; nothing is downloaded before an object is pointed at or chosen
  const [near, setNear] = useState<StopId | null>(null);
  const [nearLoaded, setNearLoaded] = useState<StopId | null>(null);
  // how the picture is moved while it pushes in on the chosen object
  const [push, setPush] = useState<CSSProperties | null>(null);

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const look = (h: Hotspot | undefined) => {
    if (push) return;
    setActiveId(h?.id ?? null);
    if (!h) return;
    if (!calm()) setNear(h.stop); // without the push-in the close-up is never seen
    router.prefetch(h.href);
  };

  // a click on an object or on its name
  const open = (e: MouseEvent, h: Hotspot) => {
    if (modified(e)) return; // the browser opens a new tab or window
    e.preventDefault();
    if (push) return;
    if (calm()) return router.push(h.href);
    look(h);
    // Bring the object to the middle of the window, as far as the picture still covers the window.
    const picture = stage.current!.getBoundingClientRect(), object = document.getElementById(`spot-${h.id}`)!.getBoundingClientRect();
    const x = object.left + object.width / 2 - picture.left, y = object.top + object.height / 2 - picture.top;
    const scale = Math.min(3, Math.max(1.8, (0.3 * window.innerWidth) / object.width));
    const move = (at: number, start: number, size: number, room: number) =>
      Math.max(room - (size - at) * scale, Math.min(at * scale, room / 2)) - (start + at);
    setPush({
      transformOrigin: `${x}px ${y}px`,
      transform: `translate(${move(x, picture.left, picture.width, window.innerWidth)}px, ${move(y, picture.top, picture.height, window.innerHeight)}px) scale(${scale})`,
    });
    timers.current = [
      window.setTimeout(() => window.dispatchEvent(new CustomEvent(LEAVE_ROOM, { detail: h.href })), PUSH_IN),
      // if the page never changes, come back out with the veil instead of staying pushed in
      window.setTimeout(() => setPush(null), PUSH_IN + GIVE_UP),
    ];
  };

  // 1 to 6 go to an object (Enter then opens it), Esc lets go
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.target as HTMLElement).closest('input, textarea, select')) return;
      const h = hotspots[Number(e.key) - 1];
      if (h) document.getElementById(`spot-${h.id}`)?.focus({ preventScroll: true });
      if (e.key === 'Escape') {
        (document.activeElement as HTMLElement | null)?.blur();
        setActiveId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <main
      className={`${styles.room} mobile-screen-height`} data-going={!!push}
      onPointerOver={(e) => e.pointerType === 'mouse' && look(sectionOf(e))}
      onPointerLeave={(e) => e.pointerType === 'mouse' && look(undefined)}
      onPointerDown={(e) => { const h = sectionOf(e); if (h) look(h); }}
      onFocus={(e) => look(sectionOf(e))} onBlur={() => look(undefined)}
    >
      <div ref={stage} className={styles.stage} style={push ?? undefined}>
        <picture>
          <source data-evening={TALL} suppressHydrationWarning media={eveningMedia(choice, TALL)} srcSet={stills.tall.evening} />
          <source media={TALL} srcSet={stills.tall.day} />
          <source data-evening="" suppressHydrationWarning media={eveningMedia(choice)} srcSet={stills.wide.evening} />
          <img className={styles.picture} src={stills.wide.day} fetchPriority="high" alt="The Studia Medio studio: a desk with a computer, a notebook on a round table, a white shelf, a record player and a projector." />
        </picture>

        {places.map(({ h, wide, tall }) => (
          <a
            key={h.id} id={`spot-${h.id}`} data-tall={inStill(tall)} data-section={h.id} data-active={h.id === activeId} href={h.href} aria-label={`${h.label}: ${h.line}`} className={styles.spot}
            style={{
              '--x': percent(wide.x), '--y': percent(wide.y), '--w': percent(wide.w), '--h': percent(wide.h),
              '--tall-x': percent(tall.x), '--tall-y': percent(tall.y), '--tall-w': percent(tall.w), '--tall-h': percent(tall.h),
            } as CSSProperties}
            onClick={(e) => open(e, h)}
          >
            <svg className={styles.wide} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points={glow(wide.outline)} /></svg>
            <svg className={styles.tall} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points={glow(tall.outline)} /></svg>
            <span className={styles.label}>{h.label}<small>{h.line}</small></span>
          </a>
        ))}
      </div>

      {near && (
        <picture key={near} className={styles.closeUp} data-on={!!push && nearLoaded === near} style={{ '--focus-x': percent(closeUpFocus(near)) } as CSSProperties}>
          <source media={eveningMedia(choice)} srcSet={closeUp(near, 'evening')} />
          <img src={closeUp(near, 'day')} alt="" onLoad={() => setNearLoaded(near)} />
        </picture>
      )}

      <div className={styles.title}>
        <h1>Studia Medio</h1>
        <p>Between ideas and form</p>
      </div>

      {/* The 3D room's own bar. Without the 3D room running it is the six names and the light and the view. */}
      <div className={`${bar.root} ${styles.bar}`}>
        <TopBar
          nav={names} sections={hotspots} onName={open} onNameFocus={() => {}} isHere={() => false} covered={!!push}
          live={false} lights light={light} onLight={chooseLight} away={false} onBack={() => {}}
          other={on3D && { label: 'Turn the 3D room on', onChoose: on3D }}
          onLeave={(e, href) => { if (modified(e) || href !== PLAIN_SITE) return; e.preventDefault(); onPlain(); }}
        />
      </div>
    </main>
  );
}
