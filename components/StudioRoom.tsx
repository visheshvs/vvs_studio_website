'use client';

// The studio photo with a dot on each object: quiet labels in light mode, lamplight in dark mode.
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { hotspots, studioPhoto } from '@/lib/studioHotspots';
import styles from './studio-room.module.css';

// the middle of all the dots, so a screen narrower than the photo crops the empty side first
const focus = (Math.min(...hotspots.map((h) => h.x)) + Math.max(...hotspots.map((h) => h.x))) / 2;

export default function StudioRoom() {
  const router = useRouter();
  const scroller = useRef<HTMLDivElement>(null);
  const [dark, setDark] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  const [placeId, setPlaceId] = useState(hotspots[0].id);
  const [placed, setPlaced] = useState<Record<string, string>>({});
  const active = hotspots.find((h) => h.id === activeId);
  const key = dark ? 'B' : 'A';
  // the lamp stays where it was while fading out, instead of snapping back to the middle
  const [lamp, setLamp] = useState({ x: 50, y: 50 });
  const leaving = useRef<number | undefined>(undefined);

  // which directions there is still room to look
  const [more, setMore] = useState({ left: false, right: false });
  const measure = () => {
    const el = scroller.current;
    if (el) setMore({ left: el.scrollLeft > 4, right: el.scrollLeft < el.scrollWidth - el.clientWidth - 4 });
  };
  useEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);
  const pan = (direction: number) => {
    const el = scroller.current!;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ left: direction * el.clientWidth * 0.6, behavior: calm ? 'auto' : 'smooth' });
    setActiveId(null);
  };

  // a short pause before letting go, so moving between objects does not flash the room
  const enter = (id: string) => {
    window.clearTimeout(leaving.current);
    setActiveId(id);
  };
  const leave = () => {
    leaving.current = window.setTimeout(() => setActiveId(null), 250);
  };

  useEffect(() => {
    const h = hotspots.find((s) => s.id === activeId);
    if (h) setLamp({ x: h.x, y: h.y });
  }, [activeId]);

  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const update = () => setDark(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const params = new URL(window.location.href).searchParams;
    setPlacing(process.env.NODE_ENV !== 'production' && params.get('place') === '1');
    const el = scroller.current;
    if (el) el.scrollLeft = (focus / 100) * el.scrollWidth - el.clientWidth / 2;
  }, []);

  const jump = (id: string) => {
    const h = hotspots.find((s) => s.id === id)!;
    const el = scroller.current!;
    el.scrollTo({ left: (h.x / 100) * el.scrollWidth - el.clientWidth / 2, behavior: 'smooth' });
    setActiveId(id);
  };

  const place = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!placing) return setActiveId(null);
    const r = e.currentTarget.getBoundingClientRect();
    const x = (((e.clientX - r.left) / r.width) * 100).toFixed(1);
    const y = (((e.clientY - r.top) / r.height) * 100).toFixed(1);
    setPlaced({ ...placed, [placeId]: `x: ${x}, y: ${y}` });
  };

  return (
    <main className={`${styles.room} ${styles[key]} mobile-screen-height`}>
      <div ref={scroller} className={styles.scroller} onScroll={measure}>
        <div
          className={styles.stage}
          style={{ '--ratio': studioPhoto.ratio } as React.CSSProperties}
          onClick={place}
        >
          <img src={studioPhoto.src} alt="The Studia Medio studio" className={styles.photo} />
          <div className={styles.shade} style={{ '--x': `${lamp.x}%`, '--y': `${lamp.y}%` } as React.CSSProperties} data-on={!!active} />

          {hotspots.map((h) => (
            <a
              key={h.id}
              href={h.href}
              aria-label={`${h.label}: ${h.line}`}
              className={styles.spot}
              data-active={h.id === activeId}
              data-left={h.x > 55}
              data-up={h.y > 62}
              style={{ left: `${h.x}%`, top: `${h.y}%`, width: `${h.w}%`, height: `${h.h}%` }}
              onPointerEnter={(e) => e.pointerType === 'mouse' && enter(h.id)}
              onPointerLeave={(e) => e.pointerType === 'mouse' && leave()}
              onFocus={(e) => e.target.matches(':focus-visible') && enter(h.id)}
              onClick={(e) => {
                if (placing) return e.preventDefault();
                e.preventDefault();
                e.stopPropagation();
                // touch screens: first tap shows the label, second opens the page
                if (window.matchMedia('(hover: none)').matches && activeId !== h.id) return jump(h.id);
                router.push(h.href);
              }}
            >
              <span className={styles.dot} />
              <span className={styles.tag}>
                <strong>{h.label}</strong>
                <span>{h.line}</span>
              </span>
            </a>
          ))}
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

      <div className={styles.title}>
        <h1>Studia Medio</h1>
        <p>Between ideas and form</p>
      </div>

      <nav className={styles.jumps} aria-label="Sections">
        {hotspots.map((h) => (
          <button key={h.id} onClick={() => jump(h.id)} data-active={h.id === activeId}>
            {h.label}
          </button>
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
