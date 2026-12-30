'use client';
// The Listening Log's covers on a wide window, in its three views, and their flight from one view
// to another.
//   Row:   the covers stand side by side and the row slides, one release at a time.
//   Depth: the covers stand one behind another, and scrolling flies through them while the room
//          takes the nearest cover's colours.
//   List:  the page's own list. Its covers are the list's own pictures; the ones here only fly to
//          and from their places in it when the view changes.
// Written for this site. The Row takes after Discography by Dmytro Barylo, and the Depth view after
// the Atmospheric Depth Gallery by Houmahani Kane (Codrops): their ideas, none of their code.
// The covers are plain pictures moved with CSS 3D, so they need nothing from the stores but the
// picture itself.
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { byline, ratingOf, type Release } from '@/lib/listeningLog';
import Cover, { tones } from './Cover';
import Rolling from './Rolling';
import { Specs, type View } from './ListeningLog';
import styles from './log.module.css';

export type Go = (where: 'start' | 'end') => void;
type Props = { releases: Release[]; view: View; heading: string | null; share: ReactNode; playing: boolean; list: RefObject<HTMLOListElement | null>; go: RefObject<Go | null>; frozen: boolean; onOpen: (id: string) => void };
// Where a cover stands: moved from the middle of the window, turned, scaled, and how solid it is.
type Pose = { x: number; y: number; z: number; ry: number; rx: number; s: number; o: number };
const GONE: Pose = { x: 0, y: 0, z: 0, ry: 0, rx: 0, s: 1, o: 0 };
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const two = (n: number) => String(n).padStart(2, '0');
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const REACH = 7;     // how many covers either side of the nearest are drawn
const FLIGHT = 0.95; // seconds from one view to another
const PAUSE = 3500;  // how long the slideshow rests on a release, in thousandths of a second

// An arrow for the buttons that step through the releases; with `end`, to the first or the last.
export const Arrow = ({ back, end, turn }: { back?: boolean; end?: boolean; turn?: number }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: `rotate(${turn ?? 0}deg) scaleX(${back ? -1 : 1})` }}>
    <path d={end ? 'M3 12h13M11 6.5l5.5 5.5-5.5 5.5M20.5 5.5v13' : 'M4 12h15M13.5 6.5L19 12l-5.5 5.5'} />
  </svg>
);

export default function Stage({ releases, view, heading, share, playing, list, go, frozen, onOpen }: Props) {
  const [near, setNear] = useState(0);
  const scene = useRef<HTMLDivElement>(null), bubble = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  // p is where the view is (a release's place in the list, with fractions), `to` where it is going.
  const at = useRef({ p: 0, to: 0, mx: 0, my: 0, sx: 0, sy: 0, v: 0, idle: 0, drawn: '', dragged: false });
  const live = useRef({ view, n: releases.length, frozen });
  live.current = { view, n: releases.length, frozen };

  useEffect(() => { at.current.to = 0; }, [releases]);
  // The slideshow: one release at a time, and from the last back to the first. The wait starts again
  // whenever another release comes to the front, by itself or by hand, and holds while one is open.
  useEffect(() => {
    if (!playing || frozen || view === 'list') return;
    const timer = setInterval(() => {
      if (document.hidden) return;
      const a = at.current, next = Math.round(a.to) + 1;
      a.to = next < releases.length ? next : 0;
    }, PAUSE);
    return () => clearInterval(timer);
  }, [playing, frozen, view, releases, near]);
  // The room takes the nearest cover's colours.
  const r = releases[Math.min(near, releases.length - 1)];
  useEffect(() => {
    const app = scene.current?.parentElement;
    if (!app || !r) return;
    const [c1, c2] = tones(r);
    app.style.setProperty('--c1', c1); app.style.setProperty('--c2', c2);
  }, [r]);

  useEffect(() => {
    const el = scene.current!, app = el.parentElement!, root = document.documentElement, a = at.current;
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const last = () => live.current.n - 1;
    // The row comes to rest on a release; the depth view rests wherever it is left.
    const rest = () => { clearTimeout(a.idle); a.idle = window.setTimeout(() => { if (live.current.view === 'row') a.to = Math.round(a.to); }, 140); };
    const aim = (to: number) => { a.to = clamp(to, 0, last()); };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (live.current.frozen) return;
      const raw = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      const px = e.deltaMode === 1 ? raw * 16 : e.deltaMode === 2 ? raw * innerHeight : raw;
      aim(a.to + px / (live.current.view === 'row' ? 300 : 420));
      rest();
    };
    // The list scrolls as the other views do: the wheel says where to, and the page eases there.
    // (`v` is how fast it is going, -1 to 1; the list's covers tip with it.)
    const sc = { on: false, to: 0, y: 0, was: scrollY, v: 0, drawn: 0 };
    const bottom = () => Math.max(0, root.scrollHeight - innerHeight);
    const onListWheel = (e: WheelEvent) => {
      if (live.current.view !== 'list' || live.current.frozen || still.matches || e.ctrlKey || mix.t < 1) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || (e.target instanceof Element && e.target.closest('[role="dialog"], [data-panel]'))) return;
      e.preventDefault();
      const px = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
      if (!sc.on) sc.y = scrollY;
      sc.to = clamp((sc.on ? sc.to : scrollY) + px, 0, bottom()); sc.on = true;
    };
    // To the first release or the last, in whichever view is showing.
    go.current = (where) => {
      if (live.current.view !== 'list') { a.to = where === 'start' ? 0 : last(); return; }
      const to = where === 'start' ? 0 : bottom();
      if (still.matches) scrollTo(0, to); else { if (!sc.on) sc.y = scrollY; sc.to = to; sc.on = true; }
    };
    const onKey = (e: KeyboardEvent) => {
      if (live.current.view === 'list' || live.current.frozen || (e.target instanceof Element && e.target.closest('input, select, textarea, [role="dialog"]'))) return;
      const by = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key];
      if (by) { e.preventDefault(); aim(Math.round(a.to) + by); } else if (e.key === 'Home') aim(0); else if (e.key === 'End') aim(last());
    };

    let press: { x: number; y: number; to: number; was: number; when: number; speed: number } | null = null;
    const onDown = (e: PointerEvent) => { if (e.button === 0 && !live.current.frozen) press = { x: e.clientX, y: e.clientY, to: a.to, was: a.to, when: performance.now(), speed: 0 }; };
    const onMove = (e: PointerEvent) => {
      a.mx = (e.clientX / innerWidth) * 2 - 1; a.my = (e.clientY / innerHeight) * 2 - 1;
      if (bubble.current) bubble.current.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
      if (!press) return;
      const dx = e.clientX - press.x, dy = e.clientY - press.y, now = performance.now();
      if (Math.abs(dx) + Math.abs(dy) > 5) { a.dragged = true; bubble.current?.setAttribute('data-pressed', ''); }
      aim(press.to + (live.current.view === 'row' ? -dx / (el.clientWidth * 0.36) : -dy / (el.clientHeight * 0.5)));
      press.speed += ((a.to - press.was) / Math.max(1, now - press.when) - press.speed) * 0.4;
      press.was = a.to; press.when = now;
    };
    const onUp = () => {
      if (!press) return;
      if (a.dragged) { if (performance.now() - press.when < 80) aim(a.to + press.speed * 160); rest(); setTimeout(() => { a.dragged = false; }, 0); }
      bubble.current?.removeAttribute('data-pressed');
      press = null;
    };
    // The pointer: a dot that grows into a word over a cover (mouse only).
    const onOver = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || !bubble.current) return;
      const marked = (e.target as Element).closest('[data-word]');
      if (!marked && !el.contains(e.target as Node)) { delete bubble.current.dataset.shown; return; }
      const word = marked?.getAttribute('data-word') ?? '';
      bubble.current.dataset.shown = ''; bubble.current.dataset.word = word;
      bubble.current.firstElementChild!.textContent = word;
    };
    const onLeave = () => { delete bubble.current?.dataset.shown; a.mx = a.my = 0; };

    // ---- Where a cover stands in each view ----
    const thumb = (i: number) => list.current?.children[i]?.querySelector<HTMLElement>('[data-thumb]') ?? null;
    const inList = (i: number, S: number, w: number, h: number): Pose => {
      const box = thumb(i)?.getBoundingClientRect();
      if (!box || !box.width) return GONE;
      return { x: box.left + box.width / 2 - w / 2, y: box.top + box.height / 2 - h / 2, z: 0, ry: 0, rx: 0, s: box.width / S, o: box.bottom > 0 && box.top < h ? 1 : 0 };
    };
    const inRow = (i: number, S: number, w: number, h: number): Pose => {
      const d = i - a.p, m = Math.min(Math.abs(d), 1), R = Math.min(h * 0.5, w * 0.3);
      return { x: d * R * 1.34, y: -h * 0.07, z: -Math.min(Math.abs(d), 3) * R * 0.12, ry: -clamp(d, -2, 2) * 5, rx: 0, s: (R / S) * (1 - 0.16 * m), o: clamp(1 - (Math.abs(d) - 4) / 1.5) };
    };
    // Left, right, left: each cover a long way behind the last. The pointer moves the near ones most.
    const inDepth = (i: number, S: number, h: number): Pose => {
      const d = i - a.p, side = i % 2 ? 1 : -1, pull = 1 / (1 + Math.max(d, 0));
      return {
        x: side * S * 0.62 - a.sx * S * 0.09 * pull, y: -h * 0.06 + ((i % 3) - 1) * S * 0.04 - a.sy * S * 0.06 * pull, z: -d * S * 2.5,
        ry: 0, rx: a.sy * 3 * a.v, s: 1 + 0.035 * a.v, o: d <= 0 ? clamp(1 + d * 2.4) : clamp(1.1 - d * 0.7),
      };
    };
    const pose = (v: View, i: number, S: number, w: number, h: number) => (v === 'list' ? inList(i, S, w, h) : v === 'row' ? inRow(i, S, w, h) : inDepth(i, S, h));
    const put = (it: HTMLElement, q: Pose) => {
      if (q.o <= 0.01) { if (it.style.visibility !== 'hidden') it.style.visibility = 'hidden'; return; }
      it.style.visibility = 'visible';
      it.style.transform = `translate(-50%, -50%) translate3d(${q.x.toFixed(2)}px, ${q.y.toFixed(2)}px, ${q.z.toFixed(2)}px) rotateY(${q.ry.toFixed(2)}deg) rotateX(${q.rx.toFixed(2)}deg) scale(${q.s.toFixed(4)})`;
      it.style.opacity = q.o.toFixed(3);
    };
    const hideAll = () => { for (const it of items.current) if (it && it.style.visibility !== 'hidden') it.style.visibility = 'hidden'; };

    // ---- From one view to another ----
    const mix = { from: 'list' as View, to: 'list' as View, t: 1 };
    const depart = (from: View, to: View) => {
      mix.from = from; mix.to = to; mix.t = still.matches ? 1 : 0;
      const rows = list.current ? [...list.current.children] : [];
      if (from === 'list') {
        // The 3D view opens on the release at the top of the list as it was scrolled.
        const top = rows.findIndex((row) => row.getBoundingClientRect().bottom > 96);
        a.p = a.to = clamp(top, 0, last());
      }
      if (to === 'list') {
        // The list opens on the release that was nearest.
        root.style.overflow = ''; sc.on = false;
        const row = rows[clamp(Math.round(a.p), 0, last())];
        if (row) scrollTo(0, Math.max(0, row.getBoundingClientRect().top + scrollY - innerHeight * 0.38));
      } else root.style.overflow = 'hidden';
      app.dataset.flying = ''; // the list's own covers step aside for the flying ones
    };
    const arrive = () => { if (mix.to === 'list') { delete app.dataset.flying; hideAll(); sc.was = scrollY; } a.drawn = ''; };

    let frame = 0, then = performance.now(), size = 0, nearest = -1;
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const dt = Math.min(0.05, (now - then) / 1000), { view: v, n } = live.current, before = a.p;
      then = now;
      if (v !== mix.to) depart(mix.to, v);
      const flying = mix.t < 1;
      if (!flying && v === 'list') {
        if (sc.on) {
          sc.y += (sc.to - sc.y) * (1 - Math.exp(-dt * 9));
          if (Math.abs(sc.to - sc.y) < 0.6) { sc.y = sc.to; sc.on = false; }
          scrollTo(0, sc.y);
        }
        const speed = clamp((scrollY - sc.was) / Math.max(dt, 0.001) / 2600, -1, 1);
        sc.was = scrollY;
        sc.v = still.matches ? 0 : sc.v + (speed - sc.v) * 0.14;
        if (Math.abs(sc.v) < 0.003) sc.v = 0;
        if (sc.v !== sc.drawn) { sc.drawn = sc.v; list.current?.style.setProperty('--v', sc.v.toFixed(3)); }
        return;
      }
      a.p = still.matches ? a.to : a.p + (a.to - a.p) * (1 - Math.exp(-dt * (v === 'row' ? 9 : 5.5)));
      if (Math.abs(a.to - a.p) < 0.0004) a.p = a.to;
      // How fast it is moving, 0 to 1, eased: the covers swell a little with it.
      a.v += (clamp(Math.abs(a.p - before) / Math.max(dt, 0.001) / 5) - a.v) * 0.12;
      a.sx += (a.mx - a.sx) * 0.07; a.sy += (a.my - a.sy) * 0.07;
      const w = el.clientWidth, h = el.clientHeight, S = Math.round(Math.min(h * 0.6, w * 0.36));
      if (S !== size) { size = S; app.style.setProperty('--s', `${S}px`); }
      const now_ = clamp(Math.round(a.p), 0, n - 1);
      if (now_ !== nearest) { nearest = now_; setNear(now_); }

      if (flying) {
        mix.t = Math.min(1, mix.t + dt / FLIGHT);
        const e = ease(mix.t);
        for (let i = 0; i < n; i++) {
          const it = items.current[i];
          if (!it) continue;
          const A = pose(mix.from, i, S, w, h), B = pose(mix.to, i, S, w, h);
          if (A.o <= 0.01 && B.o <= 0.01) { if (it.style.visibility !== 'hidden') it.style.visibility = 'hidden'; continue; }
          // A cover that is only in one of the two views fades where it stands there.
          const from = A.o <= 0.01 ? { ...B, o: 0 } : A, to = B.o <= 0.01 ? { ...A, o: 0 } : B;
          put(it, { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, z: from.z + (to.z - from.z) * e, ry: from.ry + (to.ry - from.ry) * e, rx: from.rx + (to.rx - from.rx) * e, s: from.s + (to.s - from.s) * e, o: from.o + (to.o - from.o) * e });
        }
        if (mix.t >= 1) arrive();
        return;
      }
      const sign = `${v}|${n}|${S}|${w}|${h}|${a.p.toFixed(4)}|${a.sx.toFixed(3)}|${a.sy.toFixed(3)}|${a.v.toFixed(3)}`;
      if (sign === a.drawn) return;
      a.drawn = sign;
      for (let i = 0; i < n; i++) {
        const it = items.current[i];
        if (!it) continue;
        if (Math.abs(i - a.p) > REACH) { if (it.style.visibility !== 'hidden') it.style.visibility = 'hidden'; continue; }
        put(it, pose(v, i, S, w, h));
        it.dataset.word = i === now_ ? 'Open' : 'Go';
      }
    };
    frame = requestAnimationFrame(draw);

    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('pointerdown', onDown);
    app.addEventListener('pointerover', onOver);
    app.addEventListener('pointerleave', onLeave);
    window.addEventListener('wheel', onListWheel, { passive: false });
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      cancelAnimationFrame(frame); clearTimeout(a.idle); root.style.overflow = ''; delete app.dataset.flying; go.current = null;
      el.removeEventListener('wheel', onWheel); el.removeEventListener('pointerdown', onDown); app.removeEventListener('pointerover', onOver); app.removeEventListener('pointerleave', onLeave); window.removeEventListener('wheel', onListWheel);
      window.removeEventListener('keydown', onKey); window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp);
    };
  }, [list, go]);

  // A cover leans a little toward the pointer while it is over it; in the row it also lifts.
  const lean = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (view === 'list' || e.pointerType !== 'mouse') return;
    const box = e.currentTarget.getBoundingClientRect(), art = e.currentTarget.firstElementChild as HTMLElement;
    const x = (e.clientX - box.left) / box.width - 0.5, y = (e.clientY - box.top) / box.height - 0.5;
    art.style.transform = `${view === 'row' ? 'translateY(-2.5%) ' : ''}rotateY(${x * 9}deg) rotateX(${-y * 9}deg) translateZ(12px)`;
  };
  const straighten = (e: React.PointerEvent<HTMLButtonElement>) => { (e.currentTarget.firstElementChild as HTMLElement).style.transform = ''; };
  const step = (by: number) => { at.current.to = clamp(Math.round(at.current.to) + by, 0, releases.length - 1); };
  const staged = view !== 'list';

  return (
    <>
      <div className={styles.scene} ref={scene} inert={!staged}>
        <div className={styles.world}>
          {releases.map((x, i) => (
            <button key={x.id} type="button" ref={(el) => { items.current[i] = el; }} className={styles.item} data-word="Go" tabIndex={staged && i === near ? 0 : -1}
              aria-label={`${x.title} by ${x.artist}, ${x.rating === null ? 'not rated' : `rated ${ratingOf(x)}`}`} onPointerMove={lean} onPointerLeave={straighten}
              onClick={() => { if (at.current.dragged) return; if (i === near) onOpen(x.id); else at.current.to = i; }}>
              <span className={styles.art}><Cover release={x} eager={Math.abs(i - near) < 6} /></span>
            </button>
          ))}
        </div>
      </div>
      {staged && r && (
        <div className={styles.caption}>
          <div className={styles.count}><span>{two(near + 1)} / {two(releases.length)}</span>{heading && <span>{heading}</span>}{share}</div>
          <button type="button" className={styles.step} onClick={() => go.current?.('start')} disabled={near === 0} aria-label="The first release"><Arrow back end /></button>
          <button type="button" className={styles.step} onClick={() => step(-1)} disabled={near === 0} aria-label="The release before"><Arrow back /></button>
          {/* The words open the release, as its cover does. The rating and the heart stay where they are
              from one release to the next; the rest comes in anew. */}
          <div className={styles.words} role="button" tabIndex={0} data-word="Open" aria-label={`Open ${r.title} by ${r.artist}`}
            onClick={() => onOpen(r.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(r.id); } }}>
            <p className={styles.score}><Rolling rating={r.rating} /><i className={styles.heart} data-off={!r.heart || undefined} aria-hidden="true">♥</i></p>
            <div className={styles.names} key={r.id}><p className={styles.artist}>{byline(r)}</p><h2 className={styles.title}>{r.title}</h2></div>
            <Specs key={`${r.id} facts`} release={r} />
          </div>
          <button type="button" className={styles.step} onClick={() => step(1)} disabled={near === releases.length - 1} aria-label="The next release"><Arrow /></button>
          <button type="button" className={styles.step} onClick={() => go.current?.('end')} disabled={near === releases.length - 1} aria-label="The last release"><Arrow end /></button>
        </div>
      )}
      <div className={styles.bubble} ref={bubble} aria-hidden="true"><span /></div>
    </>
  );
}
