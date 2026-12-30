'use client';
// The Designer's wall (app/designer/wall): the free part of the room's right wall at its real shape, as a
// canvas. Frames are dragged and sized on it, get a photo and a label, and are put in the order the wall is
// walked. Every change is kept by itself a moment later. The rules are in lib/galleryWall.ts.
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type DragEvent, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import { webCopy } from '@/components/photobook/webCopy';
import {
  BAR, BARS, boxOf, fits, freePlace, hexOf, inOrder, leftToRight, MATS, matOf, MOST, nameOf, nearestShape, ratioOf, SHAPES, sizeOf, smallestWidth, snap, WALL_H, WALL_W, widthFor,
  type Frame, type Guide, type Shape, type Wall, type WallPhoto,
} from '@/lib/galleryWall';
import { coverCrop, type At } from '@/lib/roomPictures';
import styles from './wall.module.css';

const API = '/api/gallery-wall';
const FILES = API + '/files/';
const SMALL = 800; // the longer side of the copy the room shows while the whole wall is in view
const cm = (n: number) => Math.round(n * 10) / 10;
const pc = (part: number, whole: number) => `${(part / whole) * 100}%`;

// Lays a photo so that the part a frame of this shape shows fills its box.
function cropped(photo: WallPhoto, shape: Shape): CSSProperties {
  const [x, y, w, h] = coverCrop(photo.width, photo.height, ratioOf(shape), 1, photo.at);
  return { width: pc(photo.width, w), height: pc(photo.height, h), left: pc(-x, w), top: pc(-y, h) };
}

function Colors({ name, table, value, onPick, none }: { name: string; table: typeof MATS; value: string | null; onPick: (color: string | null) => void; none?: string }) {
  const own = value !== null && !Object.hasOwn(table, value);
  return (
    <fieldset className={styles.colors}>
      <legend>{name}</legend>
      {none && <button type="button" aria-pressed={value === null} onClick={() => onPick(null)}>{none}</button>}
      {Object.entries(table).map(([id, { name: label, hex }]) => <button key={id} type="button" aria-pressed={value === id} onClick={() => onPick(id)}><i style={{ background: hex }} />{label}</button>)}
      <label data-on={own || undefined}><input type="color" value={own ? value : '#8a8f98'} onChange={(e) => onPick(e.target.value)} />Your own</label>
    </fieldset>
  );
}

type Drag = { id: string; corner: string | null; x: number; y: number; from: Frame; now: Frame; good: Frame; guides: Guide[] };

export default function WallDesigner({ start, online }: { start: Wall; online: boolean }) {
  const [wall, setWall] = useState(start);
  const [picked, setPicked] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [note, setNote] = useState('');
  const [state, setState] = useState<'saved' | 'waiting' | 'saving' | 'failed'>('saved');
  const [busy, setBusy] = useState(false);
  const [past, setPast] = useState<Wall[]>([]);
  const canvas = useRef<HTMLDivElement>(null);
  const latest = useRef(start), kind = useRef(''), timer = useRef(0), sending = useRef<Promise<boolean>>(Promise.resolve(true)), dirty = useRef(false);

  // ---- keeping it ----
  const save = useCallback((): Promise<boolean> => {
    window.clearTimeout(timer.current);
    return (sending.current = sending.current.then(async () => {
      if (!dirty.current) return true;
      const sent = latest.current;
      dirty.current = false;
      setState('saving');
      try {
        const res = await fetch(API, { method: 'PUT', body: JSON.stringify(sent) });
        if (!res.ok) throw new Error(await res.text());
        const kept: Wall = await res.json();
        if (latest.current === sent) { latest.current = kept; setWall(kept); setState('saved'); }
        return true;
      } catch (error) {
        dirty.current = true;
        setState('failed');
        setNote(error instanceof Error && !(error instanceof TypeError) ? error.message : 'Could not reach the site on your Mac. The wall is not saved');
        return false;
      }
    }));
  }, []);
  // `what` names the kind of change: typing in one field is one step for Undo.
  const change = (next: Wall, what = '') => {
    const before = latest.current;
    if (!what || what !== kind.current) setPast((p) => [...p.slice(-60), before]);
    kind.current = what;
    put(next);
  };
  const put = (next: Wall) => {
    latest.current = next; dirty.current = true;
    setWall(next); setState('waiting'); setNote('');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(save, 500);
  };
  const undo = () => { const before = past.at(-1); if (!before) return; setPast(past.slice(0, -1)); kind.current = ''; put(before); };
  useEffect(() => {
    const leaving = (e: BeforeUnloadEvent) => { if (dirty.current) { save(); e.preventDefault(); } };
    // Come back to with nothing unsaved, the tab reads the wall again: another tab may have changed it.
    const back = async () => {
      if (document.hidden || dirty.current) return;
      const had = latest.current;
      try { const kept: Wall = await (await fetch(API)).json(); if (latest.current === had && !dirty.current && JSON.stringify(kept) !== JSON.stringify(had)) { latest.current = kept; setWall(kept); setPast([]); } } catch { /* the site is not running */ }
    };
    window.addEventListener('beforeunload', leaving);
    window.addEventListener('focus', back);
    return () => { window.removeEventListener('beforeunload', leaving); window.removeEventListener('focus', back); };
  }, [save]);

  // ---- changing a frame ----
  const frame = wall.frames.find((f) => f.id === picked);
  const edit = (id: string, more: Partial<Frame>, what = '') => change({ ...latest.current, frames: latest.current.frames.map((f) => (f.id === id ? { ...f, ...more } : f)) }, what);
  // A change of shape, mat or size, which must still fit: round the same middle, else smaller.
  const reshape = (f: Frame, more: Partial<Frame>, what = '') => {
    const old = boxOf(f), next = { ...f, ...more };
    for (let width = next.width; width >= smallestWidth(next.shape); width -= 0.5) {
      const { w, h } = sizeOf({ ...next, width });
      const tried = { ...next, width, x: Math.min(WALL_W - w, Math.max(0, old.x + (old.w - w) / 2)), y: Math.min(WALL_H - h, Math.max(0, old.y + (old.h - h) / 2)) };
      if (fits(tried, latest.current.frames)) return edit(f.id, tried, what);
    }
    setNote('There is no room for that here. Move the frame first');
  };
  const add = (shape: Shape, photo?: WallPhoto) => {
    const { frames } = latest.current;
    if (frames.length >= MOST) { setNote(`The wall takes ${MOST} frames at most`); return null; }
    const id = 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    // About 24 cm on its shorter side, or less where the wall is getting full.
    for (let side = 24; side >= 10; side -= 2) {
      const f = { id, shape, width: side * Math.max(1, ratioOf(shape)), mat: 'offwhite', color: 'black', ...(photo ? { photo } : {}) }, place = freePlace(f, frames);
      if (!place) continue;
      change({ ...latest.current, frames: [...frames, { ...f, ...place }] });
      setPicked(id);
      return id;
    }
    setNote('There is no room left on the wall. Make a frame smaller, or move some closer together');
    return null;
  };
  const remove = (id: string) => { change({ ...latest.current, frames: latest.current.frames.filter((f) => f.id !== id) }); setPicked(null); setNote('Taken down. Undo hangs it again'); };

  // ---- photos ----
  const take = async (files: Iterable<File>, into?: string) => {
    setBusy(true);
    for (const file of files) {
      setNote('Working on ' + file.name);
      try {
        const [web, small] = [await webCopy(file), await webCopy(file, SMALL)], form = new FormData();
        form.set('original', file); form.set('web', new File([web.blob], 'web.jpg')); form.set('small', new File([small.blob], 'small.jpg'));
        form.set('width', String(web.width)); form.set('height', String(web.height));
        const res = await fetch(API, { method: 'POST', body: form });
        if (!res.ok) { setNote(await res.text()); break; }
        const photo: WallPhoto = await res.json();
        if (into) { edit(into, { photo }); setPicked(into); } else if (!add(nearestShape(photo.width, photo.height), photo)) break;
        setNote(`${file.name}: in`);
        into = undefined;
      } catch (error) {
        setNote(error instanceof TypeError ? 'Could not reach the site on your Mac' : `This browser cannot read ${file.name}. In Photos, use File, Export, and choose JPEG.`);
        break;
      }
    }
    setBusy(false);
  };
  const dropped = (e: DragEvent) => { e.preventDefault(); if (e.dataTransfer.files.length) take([...e.dataTransfer.files], (e.target as Element).closest<HTMLElement>('[data-frame]')?.dataset.frame); };
  const upload = async () => {
    const waiting = wall.frames.filter((f) => f.photo && !f.photo.up).length, gone = (wall.remove?.length ?? 0) / 2;
    if (!window.confirm(`${waiting ? `Send ${waiting} ${waiting === 1 ? 'photo' : 'photos'} to Cloudflare? The originals go to your private bucket, the smaller copies to the public one.` : ''}${gone ? ` ${gone} ${gone === 1 ? 'photo that is' : 'photos that are'} no longer on the wall will be removed from the public one.` : ''}`.trim())) return;
    if (!(await save())) return;
    setBusy(true); setNote('Uploading');
    try {
      const res = await fetch(API, { method: 'PATCH' });
      if (!res.ok) setNote(await res.text());
      else { const kept: Wall = await res.json(); if (!dirty.current) { latest.current = kept; setWall(kept); } setNote('Uploaded. The wall goes live when the site is next pushed.'); }
    } catch { setNote('Could not reach the site on your Mac'); } finally { setBusy(false); }
  };

  // ---- dragging ----
  const down = (e: PointerEvent, f: Frame, corner: string | null) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    setPicked(f.id);
    setDrag({ id: f.id, corner, x: e.clientX, y: e.clientY, from: f, now: f, good: f, guides: [] });
  };
  const move = (e: PointerEvent) => {
    if (!drag || !canvas.current) return;
    const scale = WALL_W / canvas.current.clientWidth, dx = (e.clientX - drag.x) * scale, dy = (e.clientY - drag.y) * scale, { from } = drag;
    const box = boxOf(from), others = wall.frames.filter((o) => o.id !== drag.id).map(boxOf), reach = e.altKey ? 0 : 1.5;
    let now: Frame, guides: Guide[] = [];
    if (!drag.corner) {
      const to = snap({ ...box, x: Math.min(WALL_W - box.w, Math.max(0, box.x + dx)), y: Math.min(WALL_H - box.h, Math.max(0, box.y + dy)) }, others, reach);
      guides = to.guides;
      now = { ...from, x: Math.min(WALL_W - box.w, Math.max(0, to.x)), y: Math.min(WALL_H - box.h, Math.max(0, to.y)) };
    } else {
      // The corner across stays where it is. The longer pull decides, and the moving corner catches on lines.
      const right = drag.corner.includes('e'), foot = drag.corner.includes('s');
      const ax = right ? box.x : box.x + box.w, ay = foot ? box.y : box.y + box.h, cx = (right ? box.x + box.w : box.x) + dx, cy = (foot ? box.y + box.h : box.y) + dy;
      const byWidth = widthFor(from, Math.abs(cx - ax)), byHeight = widthFor(from, Math.abs(cy - ay), 'h');
      let width = Math.max(right === cx > ax ? byWidth : 0, foot === cy > ay ? byHeight : 0);
      const across = right ? WALL_W - ax : ax, along = foot ? WALL_H - ay : ay;
      const limit = (w: number) => Math.max(smallestWidth(from.shape), Math.min(w, widthFor(from, across), widthFor(from, along, 'h')));
      width = limit(width);
      const size = sizeOf({ ...from, width }), caught = snap({ x: right ? ax + size.w : ax - size.w, y: foot ? ay + size.h : ay - size.h, w: 0, h: 0 }, others, reach);
      const line = caught.guides[0];
      if (line) { const to = limit(line.way === 'x' ? widthFor(from, Math.abs(caught.x - ax)) : widthFor(from, Math.abs(caught.y - ay), 'h')); if (Math.abs(to - width) < 4) { width = to; guides = [line]; } }
      const { w, h } = sizeOf({ ...from, width });
      now = { ...from, width, x: right ? ax : ax - w, y: foot ? ay : ay - h };
    }
    setDrag({ ...drag, now, guides, good: fits(now, wall.frames) ? now : drag.good });
  };
  // Let go over another frame, it goes back to the last place where it could hang.
  const up = () => {
    if (!drag) return;
    const { good, from } = drag;
    setDrag(null);
    if (good !== from) edit(drag.id, { x: cm(good.x), y: cm(good.y), width: good.width });
  };
  const keys = (e: KeyboardEvent, f: Frame) => {
    const by = e.shiftKey ? 5 : 1, way = { ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, -by], ArrowDown: [0, by] }[e.key];
    if (way) {
      e.preventDefault();
      const next = { ...f, x: f.x + way[0], y: f.y + way[1] };
      if (fits(next, wall.frames)) edit(f.id, { x: next.x, y: next.y }, 'keys' + f.id); else setNote('Something is in the way there');
    } else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(f.id); }
  };
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.key.toLowerCase() !== 'z' || (e.target as Element).closest?.('input, textarea')) return;
      e.preventDefault(); undo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // ---- the order ----
  const walk = inOrder(wall), ids = walk.map((f) => f.id);
  const [held, setHeld] = useState<string | null>(null);
  const place = (id: string, to: number) => { const rest = ids.filter((i) => i !== id); rest.splice(Math.max(0, Math.min(rest.length, to)), 0, id); change({ ...latest.current, order: rest }); };

  const waiting = wall.frames.filter((f) => f.photo && !f.photo.up).length, empty = wall.frames.filter((f) => !f.photo).length;
  const saying = { saved: 'Saved', waiting: 'Saving', saving: 'Saving', failed: 'Not saved' }[state];

  return (
    <main className={styles.page} onDragOver={(e) => e.preventDefault()} onDrop={dropped}>
      <header>
        <h1>Gallery wall</h1>
        <p>The wall over the record player at its real shape, {WALL_W / 100} m wide and {WALL_H / 100} m high. Drop photos on it, or add an empty frame. Drag a frame to move it and a corner to size it.</p>
        <nav className={styles.bar}>
          <Link href="/designer">Designer</Link>
          <a href="/#photos" target="_blank">Look at the room</a>
          <button type="button" disabled={!past.length} onClick={undo}>Undo</button>
          <button type="button" disabled={busy || !online || (!waiting && !wall.remove?.length)} onClick={upload}>Upload to Cloudflare</button>
          {state === 'failed' && <button type="button" onClick={() => save()}>Save again</button>}
          <span role="status" data-bad={state === 'failed' || undefined}>{[saying, note || (online ? '' : 'Uploading is off: this copy of the site has no Cloudflare keys')].filter(Boolean).join('. ')}</span>
        </nav>
      </header>

      <div className={styles.add} role="group" aria-label="Add a frame">
        <span>Add a frame</span>
        {SHAPES.map((shape) => <button key={shape} type="button" title={`Add a ${shape} frame`} onClick={() => add(shape)}><i style={{ aspectRatio: ratioOf(shape), [ratioOf(shape) > 1 ? 'width' : 'height']: '1.25rem' }} />{shape}</button>)}
        <label className={styles.file}>Add photos<input type="file" accept="image/*" multiple disabled={busy} onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; take(files); }} /></label>
      </div>

      <div className={styles.table}>
        <div className={styles.wallBox}>
          <div ref={canvas} className={styles.wall} style={{ aspectRatio: `${WALL_W} / ${WALL_H}` }} onPointerDown={() => setPicked(null)}>
            {!wall.frames.length && <p className={styles.start}>Drop your photos here</p>}
            {wall.frames.map((kept) => {
              const f = drag?.id === kept.id ? drag.now : kept, box = boxOf(f), mat = matOf(f), bad = drag?.id === f.id && !fits(f, wall.frames), n = ids.indexOf(f.id) + 1;
              return (
                <div
                  key={f.id} data-frame={f.id} data-picked={picked === f.id || undefined} data-bad={bad || undefined} className={styles.frame} role="button" tabIndex={0} aria-pressed={picked === f.id}
                  aria-label={`${nameOf(f, n)}, frame ${n}, ${f.shape}${f.photo ? '' : ', empty'}`}
                  style={{ left: pc(box.x, WALL_W), top: pc(box.y, WALL_H), width: pc(box.w, WALL_W), height: pc(box.h, WALL_H), background: hexOf(BARS, f.color) }}
                  onPointerDown={(e) => down(e, kept, null)} onPointerMove={move} onPointerUp={up} onPointerCancel={() => setDrag(null)} onFocus={() => setPicked(f.id)} onKeyDown={(e) => keys(e, kept)}
                >
                  <span className={styles.mat} style={{ left: pc(BAR, box.w), right: pc(BAR, box.w), top: pc(BAR, box.h), bottom: pc(BAR, box.h), background: f.mat ? hexOf(MATS, f.mat) : '#d9d5cc' }} />
                  <span className={styles.photo} style={{ left: pc(BAR + mat, box.w), right: pc(BAR + mat, box.w), top: pc(BAR + mat, box.h), bottom: pc(BAR + mat, box.h) }}>
                    {f.photo ? <img src={FILES + f.photo.small} alt="" draggable={false} style={cropped(f.photo, f.shape)} /> : <em>{f.shape}</em>}
                  </span>
                  <b>{n}</b>
                  {picked === f.id && ['nw', 'ne', 'sw', 'se'].map((c) => <i key={c} data-corner={c} onPointerDown={(e) => down(e, kept, c)} onPointerMove={move} onPointerUp={(e) => { e.stopPropagation(); up(); }} />)}
                </div>
              );
            })}
            {drag?.guides.map((g, i) => <span key={i} className={styles.guide} style={g.way === 'x' ? { left: pc(g.at, WALL_W), top: 0, bottom: 0, width: 1 } : { top: pc(g.at, WALL_H), left: 0, right: 0, height: 1 }} />)}
          </div>
          <p>Hold Option to move without the guide lines. The arrow keys move a chosen frame by 1 cm, with Shift by 5 cm.</p>
        </div>

        <aside className={styles.panel} aria-label="The chosen frame">
          {frame ? (
            <>
              <h2>{nameOf(frame, ids.indexOf(frame.id) + 1)}</h2>
              {frame.photo ? (
                <>
                  <button type="button" className={styles.whole} title="Click the part that must stay in sight" onClick={(e: MouseEvent<HTMLElement>) => { const box = e.currentTarget.getBoundingClientRect(); edit(frame.id, { photo: { ...frame.photo!, at: [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height] as At } }, 'point' + frame.id); }}>
                    <img src={FILES + frame.photo.small} alt="The whole photo" />
                    {(() => { const p = frame.photo, [x, y, w, h] = coverCrop(p.width, p.height, ratioOf(frame.shape), 1, p.at); return <i style={{ left: pc(x, p.width), top: pc(y, p.height), width: pc(w, p.width), height: pc(h, p.height) }} />; })()}
                  </button>
                  <p>Click the photo to choose the part that stays in sight. {frame.photo.up ? 'It is on the media site.' : 'It is only on this Mac until you press Upload.'}</p>
                </>
              ) : <p>This frame has no photo yet. Visitors don&apos;t see it.</p>}
              <div className={styles.bar}>
                <label className={styles.file}>{frame.photo ? 'Another photo' : 'Choose a photo'}<input type="file" accept="image/*" disabled={busy} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) take([file], frame.id); }} /></label>
                {frame.photo && <button type="button" onClick={() => edit(frame.id, { photo: undefined })}>Take the photo out</button>}
                <button type="button" onClick={() => remove(frame.id)}>Take the frame down</button>
              </div>
              <div className={styles.fields}>
                <label>Shape<select value={frame.shape} onChange={(e) => { const shape = e.target.value as Shape, side = Math.min(frame.width, frame.width / ratioOf(frame.shape)); reshape(frame, { shape, width: side * Math.max(1, ratioOf(shape)) }); }}>{SHAPES.map((s) => <option key={s}>{s}</option>)}</select></label>
                <label>Photo width in cm<input key={frame.id + cm(frame.width)} type="number" step="0.5" min={smallestWidth(frame.shape)} defaultValue={cm(frame.width)} onBlur={(e) => { const width = Number(e.target.value); if (width > 0 && Math.abs(width - frame.width) > 0.05) reshape(frame, { width }); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} /></label>
              </div>
              <Colors name="Frame" table={BARS} value={frame.color} onPick={(color) => edit(frame.id, { color: color! }, 'color' + frame.id)} />
              <Colors name="Mat" none="None" table={MATS} value={frame.mat} onPick={(mat) => (!mat === !frame.mat ? edit(frame.id, { mat }, 'mat' + frame.id) : reshape(frame, { mat, width: widthFor({ shape: frame.shape, mat }, boxOf(frame).w) }))} />
              <fieldset className={styles.label}>
                <legend>Label, all of it optional</legend>
                <label>Title<input value={frame.title ?? ''} maxLength={120} onChange={(e) => edit(frame.id, { title: e.target.value }, 'title' + frame.id)} /></label>
                <label>Caption, a sentence or two<textarea rows={3} value={frame.caption ?? ''} maxLength={400} onChange={(e) => edit(frame.id, { caption: e.target.value }, 'caption' + frame.id)} /></label>
                <div className={styles.fields}>
                  <label>Place<input value={frame.place ?? ''} maxLength={120} onChange={(e) => edit(frame.id, { place: e.target.value }, 'place' + frame.id)} /></label>
                  <label>Year<input inputMode="numeric" key={frame.id} defaultValue={frame.year ?? ''} maxLength={4} onChange={(e) => { const year = Number(e.target.value); if (!e.target.value || (year >= 1800 && year <= 2100)) edit(frame.id, { year: year || undefined }, 'year' + frame.id); }} /></label>
                </div>
              </fieldset>
            </>
          ) : <p>{wall.frames.length ? 'Choose a frame to change its colours, its photo and its label.' : 'The wall is empty.'}</p>}
        </aside>
      </div>

      {walk.length > 1 && (
        <section className={styles.order}>
          <h2>The order of the walk</h2>
          <p>{wall.order ? 'Your own order. ' : 'Left to right, until you change it. '}Drag a photo to another place.{' '}
            {wall.order && <button type="button" onClick={() => { const { order: _own, ...rest } = latest.current; change(rest); }}>Left to right again</button>}</p>
          <ol>
            {walk.map((f, i) => (
              <li key={f.id} draggable data-held={held === f.id || undefined} data-picked={picked === f.id || undefined} onDragStart={() => setHeld(f.id)} onDragEnd={() => setHeld(null)} onDragOver={(e) => { if (held) e.preventDefault(); }} onDrop={(e) => { if (held) { e.preventDefault(); e.stopPropagation(); if (held !== f.id) place(held, i); setHeld(null); } }}>
                <button type="button" onClick={() => setPicked(f.id)}>
                  <span className={styles.thumb} style={{ aspectRatio: ratioOf(f.shape) }}>{f.photo && <img src={FILES + f.photo.small} alt="" draggable={false} style={cropped(f.photo, f.shape)} />}</span>
                  <span>{i + 1}. {nameOf(f, i + 1)}</span>
                </button>
                <span className={styles.bar}><button type="button" disabled={i === 0} aria-label={`Earlier: ${nameOf(f, i + 1)}`} onClick={() => place(f.id, i - 1)}>Earlier</button><button type="button" disabled={i === walk.length - 1} aria-label={`Later: ${nameOf(f, i + 1)}`} onClick={() => place(f.id, i + 1)}>Later</button></span>
              </li>
            ))}
          </ol>
        </section>
      )}
      <p className={styles.foot}>{wall.frames.length} of {MOST} frames{empty ? `, ${empty} without a photo` : ''}{waiting ? `, ${waiting} ${waiting === 1 ? 'photo' : 'photos'} not uploaded yet` : ''}.</p>
    </main>
  );
}
