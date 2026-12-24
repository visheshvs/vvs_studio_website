'use client';

// The studio photo with a dot on each object. Pointing at an object shows its note,
// and opening one pushes the camera in before the page changes.
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { GIVE_UP, LEAVE_ROOM } from '@/components/RoomVeil';
import { hotspots, noteOpensLeft, studioPhoto, type Hotspot } from '@/lib/studioHotspots';
import type { StudioNotes } from '@/lib/studioNotes';
import styles from './studio-room.module.css';

// the middle of all the dots, so a screen narrower than the photo crops the empty side first
const focus = (Math.min(...hotspots.map((h) => h.x)) + Math.max(...hotspots.map((h) => h.x))) / 2;

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const touchScreen = () => window.matchMedia('(hover: none)').matches;

export default function StudioRoom({ notes }: { notes: StudioNotes }) {
  const router = useRouter();
  const scroller = useRef<HTMLDivElement>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  // which side each note last opened on, so a note that flipped keeps its side while it fades out
  const [noteLeft, setNoteLeft] = useState<Record<string, boolean>>({});
  // the object the camera is pushing in on, once a page has been chosen
  const [going, setGoing] = useState<Hotspot | null>(null);
  const [placing, setPlacing] = useState(false);
  const [placeId, setPlaceId] = useState(hotspots[0].id);
  const [placed, setPlaced] = useState<Record<string, string>>({});
  // the lamp stays where it was while fading out, instead of snapping back to the middle
  const [lamp, setLamp] = useState({ x: 50, y: 50 });
  const leaving = useRef<number | undefined>(undefined);
  const stuck = useRef<number | undefined>(undefined);
  // while the room turns by itself, objects slide under a resting mouse; that is not pointing at them
  const turningUntil = useRef(0);
  const pointing = (e: React.PointerEvent) => e.pointerType === 'mouse' && Date.now() > turningUntil.current;

  // which directions there is still room to look
  const [more, setMore] = useState({ left: false, right: false });
  const measure = () => {
    const el = scroller.current;
    if (el) setMore({ left: el.scrollLeft > 4, right: el.scrollLeft < el.scrollWidth - el.clientWidth - 4 });
  };
  useEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener('resize', measure);
      window.clearTimeout(leaving.current);
      window.clearTimeout(stuck.current);
    };
  }, []);
  const pan = (direction: number) => {
    const el = scroller.current!;
    el.scrollBy({ left: direction * el.clientWidth * 0.6, behavior: calm() ? 'auto' : 'smooth' });
    setActiveId(null);
  };

  // light an object and show its note. `at` is how far the object is from the left of the screen.
  const show = (h: Hotspot, at: number) => {
    window.clearTimeout(leaving.current);
    const left = noteOpensLeft(h.note.startsWith('left'), at, scroller.current!.clientWidth);
    setNoteLeft((sides) => ({ ...sides, [h.id]: left }));
    setLamp({ x: h.x, y: h.y });
    setActiveId(h.id);
    router.prefetch(h.href);
  };
  const onScreen = (h: Hotspot) => (h.x / 100) * scroller.current!.scrollWidth - scroller.current!.scrollLeft;

  // the mouse is on the object, so the room must not move under it
  const enter = (h: Hotspot) => show(h, onScreen(h));
  // a short pause before letting go, so moving between objects does not flash the room
  const leave = () => {
    window.clearTimeout(leaving.current);
    leaving.current = window.setTimeout(() => setActiveId(null), 250);
  };

  // chosen from the dock, a key or a tap: turn to the object first if it is off to one side
  const look = (h: Hotspot) => {
    const el = scroller.current!;
    const at = onScreen(h);
    const edge = el.clientWidth * (el.clientWidth < 768 ? 0.4 : 0.2);
    if (at > edge && at < el.clientWidth - edge) return show(h, at);
    turningUntil.current = Date.now() + 900;
    el.scrollTo({ left: (h.x / 100) * el.scrollWidth - el.clientWidth / 2, behavior: calm() ? 'auto' : 'smooth' });
    show(h, el.clientWidth / 2);
  };

  // open a section: the camera pushes in on its object while the veil closes, then the page changes
  const go = (h: Hotspot) => {
    if (going) return;
    if (calm()) return router.push(h.href);
    window.clearTimeout(leaving.current);
    setLamp({ x: h.x, y: h.y });
    setActiveId(h.id);
    setGoing(h);
    // if the page never changes, come back out with the veil instead of staying pushed in
    stuck.current = window.setTimeout(() => setGoing(null), GIVE_UP);
    window.dispatchEvent(new CustomEvent(LEAVE_ROOM, { detail: h.href }));
  };

  // a click on an object or its name in the dock
  const open = (e: React.MouseEvent, h: Hotspot) => {
    // let the browser open a new tab or window when asked to
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    // while placing, the click carries on to the photo, which reads out the position
    if (placing) return;
    e.stopPropagation();
    // touch screens: first tap shows the note, second opens the page.
    // (detail is 0 when a keyboard or screen reader pressed the link: those open it straight away)
    if (touchScreen() && e.detail > 0 && activeId !== h.id) return look(h);
    go(h);
  };

  // 1 to 6 look at an object (Enter then opens it), Esc lets go
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || placing) return;
      if ((e.target as HTMLElement).closest('input, textarea, select')) return;
      const h = hotspots[Number(e.key) - 1];
      if (h) {
        // focus first, so Enter opens it; then turn the room towards it
        document.getElementById(`spot-${h.id}`)?.focus({ preventScroll: true });
        look(h);
      }
      if (e.key === 'Escape') {
        window.clearTimeout(leaving.current);
        setActiveId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    const params = new URL(window.location.href).searchParams;
    setPlacing(process.env.NODE_ENV !== 'production' && params.get('place') === '1');
    const el = scroller.current;
    if (el) el.scrollLeft = (focus / 100) * el.scrollWidth - el.clientWidth / 2;
  }, []);

  const place = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!placing) return setActiveId(null);
    const r = e.currentTarget.getBoundingClientRect();
    const x = (((e.clientX - r.left) / r.width) * 100).toFixed(1);
    const y = (((e.clientY - r.top) / r.height) * 100).toFixed(1);
    setPlaced({ ...placed, [placeId]: `x: ${x}, y: ${y}` });
  };

  return (
    <main className={`${styles.room} mobile-screen-height`} data-going={!!going}>
      <div ref={scroller} className={styles.scroller} onScroll={measure}>
        <div
          className={styles.stage}
          style={{ '--ratio': studioPhoto.ratio, transformOrigin: going ? `${going.x}% ${going.y}%` : undefined } as React.CSSProperties}
          onClick={place}
        >
          <img src={studioPhoto.src} alt="The Studia Medio studio" className={styles.photo} />
          <div className={styles.shade} style={{ '--x': `${lamp.x}%`, '--y': `${lamp.y}%` } as React.CSSProperties} data-on={!!activeId} />

          {hotspots.map((h) => {
            const items = notes[h.id]?.length ? notes[h.id] : h.items;
            return (
              <a
                key={h.id}
                id={`spot-${h.id}`}
                href={h.href}
                aria-label={`${h.label}: ${h.line}`}
                className={styles.spot}
                data-active={h.id === activeId}
                data-left={noteLeft[h.id] ?? h.note.startsWith('left')}
                data-up={h.note.endsWith('up')}
                data-low={h.y > 62}
                aria-describedby={items.length > 0 ? `note-${h.id}` : undefined}
                style={{ left: `${h.x}%`, top: `${h.y}%`, width: `${h.w}%`, height: `${h.h}%` }}
                onPointerEnter={(e) => pointing(e) && enter(h)}
                onPointerLeave={(e) => pointing(e) && leave()}
                onPointerMove={(e) => pointing(e) && activeId !== h.id && enter(h)}
                onFocus={(e) => e.target.matches(':focus-visible') && enter(h)}
                onBlur={leave}
                onClick={(e) => open(e, h)}
              >
                <span className={styles.dot} />
                <span className={styles.note}>
                  <span className={styles.object}>{h.object}</span>
                  <strong>{h.label}</strong>
                  <em>{h.line}</em>
                  {items.length > 0 && (
                    <span id={`note-${h.id}`} className={styles.items}>
                      {items.map((item) => (
                        <span key={item}>{item}</span>
                      ))}
                    </span>
                  )}
                  <span className={styles.stepIn}>Step in →</span>
                </span>
              </a>
            );
          })}
        </div>
      </div>

      {more.left && (
        <button className={`${styles.arrow} ${styles.arrowLeft}`} onClick={() => pan(-1)} aria-label="Look left">
          ‹
        </button>
      )}
      {more.right && (
        <button className={`${styles.arrow} ${styles.arrowRight}`} onClick={() => pan(1)} aria-label="Look right">
          ›
        </button>
      )}

      <div className={styles.title} data-hidden={!!activeId}>
        <h1>Studia Medio</h1>
        <p>Between ideas and form</p>
      </div>

      <nav className={styles.dock} aria-label="Places in the studio">
        {hotspots.map((h, i) => (
          <a
            key={h.id}
            href={h.href}
            data-active={h.id === activeId}
            onPointerEnter={(e) => e.pointerType === 'mouse' && look(h)}
            onPointerLeave={(e) => e.pointerType === 'mouse' && leave()}
            onFocus={(e) => e.target.matches(':focus-visible') && look(h)}
            onBlur={leave}
            onClick={(e) => open(e, h)}
          >
            <kbd aria-hidden="true">{i + 1}</kbd>
            {h.label}
          </a>
        ))}
      </nav>

      {placing && (
        <div className={styles.placer}>
          <p>Pick an object, then click it in the photo.</p>
          {hotspots.map((h) => (
            <label key={h.id}>
              <input type="radio" checked={placeId === h.id} onChange={() => setPlaceId(h.id)} /> {h.label}: <code>{placed[h.id] ?? `x: ${h.x}, y: ${h.y}`}</code>
            </label>
          ))}
        </div>
      )}
    </main>
  );
}
