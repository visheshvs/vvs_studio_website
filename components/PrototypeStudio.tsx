'use client';

// PROTOTYPE, throwaway: three hotspot styles for the studio photo, switch with ?variant=A|B|C
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { hotspots, studioPhoto } from '@/lib/studioHotspots';
import styles from './prototype-studio.module.css';

const variants = [
  { key: 'A', name: 'Quiet dots' },
  { key: 'B', name: 'Lamplight' },
  { key: 'C', name: 'Index cards' },
];

export default function PrototypeStudio() {
  const router = useRouter();
  const scroller = useRef<HTMLDivElement>(null);
  const [variant, setVariant] = useState(0);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  const [placeId, setPlaceId] = useState(hotspots[0].id);
  const [placed, setPlaced] = useState<Record<string, string>>({});
  const active = hotspots.find((h) => h.id === activeId);
  const key = variants[variant].key;

  useEffect(() => {
    const params = new URL(window.location.href).searchParams;
    setVariant(Math.max(0, variants.findIndex((v) => v.key === params.get('variant'))));
    setPlacing(params.get('place') === '1');
    const el = scroller.current;
    if (el) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, []);

  const step = (d: number) => {
    const next = (variant + d + variants.length) % variants.length;
    setVariant(next);
    const url = new URL(window.location.href);
    url.searchParams.set('variant', variants[next].key);
    window.history.replaceState(window.history.state, '', url);
  };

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
      <div ref={scroller} className={styles.scroller}>
        <div
          className={`${styles.stage} ${active && !placing ? styles.zoom : ''}`}
          style={{ '--ratio': studioPhoto.ratio, transformOrigin: active ? `${active.x}% ${active.y}%` : undefined } as React.CSSProperties}
          onClick={place}
        >
          <img src={studioPhoto.src} alt="The Studia Medio studio" className={styles.photo} />
          <div className={styles.shade} style={active ? ({ '--x': `${active.x}%`, '--y': `${active.y}%` } as React.CSSProperties) : undefined} data-on={!!active} />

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
              onPointerEnter={(e) => e.pointerType === 'mouse' && setActiveId(h.id)}
              onPointerLeave={(e) => e.pointerType === 'mouse' && setActiveId(null)}
              onFocus={(e) => e.target.matches(':focus-visible') && setActiveId(h.id)}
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
                {key === 'C' && <em>{h.preview}</em>}
                {key === 'C' && <span className={styles.open}>Open →</span>}
              </span>
            </a>
          ))}
        </div>
      </div>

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

      <div className={styles.switcher}>
        <button onClick={() => step(-1)} aria-label="Previous variant">←</button>
        <span>{key}: {variants[variant].name}</span>
        <button onClick={() => step(1)} aria-label="Next variant">→</button>
      </div>
    </main>
  );
}
