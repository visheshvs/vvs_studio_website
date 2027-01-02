'use client';
// The Designer's wall (app/designer/wall): the free part of the room's right wall at its real shape, as a
// canvas. Frames are dragged and sized on it, one or several at a time, get a photo and a label, and are put
// in the order the wall is walked. Beside it: ready-made and saved arrangements, and the 3D room with the
// wall as it is now. Every change is kept by itself a moment later. The rules are in lib/galleryWall.ts.
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import LibraryPicker from '@/components/designer/LibraryPicker';
import RoomPreview from '@/components/designer/RoomPreview';
import { webCopy } from '@/components/photobook/webCopy';
import {
  around, arrange, backTo, BAR, BARS, boxOf, fits, freePlace, hexOf, hungFrom, inOrder, isOnWall, lineUp, MATS, matOf, missing, MOST, MOST_SAVED, nameOf, nearestShape, placesOf, ratioOf, READY, SHAPES, shift, sizeOf, smallestWidth, snap, swapPhotos, WALL_H, WALL_W, whyNot, widthFor,
  type Arrangement, type Facts, type Frame, type Guide, type Ready, type Shape, type Wall, type WallPhoto, type Way,
} from '@/lib/galleryWall';
import type { RoomContent } from '@/lib/roomContent';
import { coverCrop, type At } from '@/lib/roomPictures';
import styles from './wall.module.css';

const API = '/api/gallery-wall';
const LOCAL = API + '/files'; // where the photos are on this Mac, uploaded or not
const FILES = LOCAL + '/';
const ROOM = 'designer-wall-room'; // remembers that the 3D room was hidden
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

const WAYS: [Way, string][] = [['left', 'Left'], ['centre', 'Centre'], ['right', 'Right'], ['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']];
const several = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;
const newId = (letter: string) => letter + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

// The frames in hand: `start` as they hung, `now` as they are being held, `good` where they could last hang.
// With a corner in hand it is one frame, being sized.
type Drag = { id: string; moved: boolean; ids: string[]; corner: string | null; x: number; y: number; start: Frame[]; now: Frame[]; good: Frame[]; guides: Guide[] };

export default function WallDesigner({ start, online, saved = [], room }: { start: Wall; online: boolean; saved?: Arrangement[]; room?: RoomContent }) {
  const [wall, setWall] = useState(start);
  const [picked, setPicked] = useState<string[]>([]);
  const [plans, setPlans] = useState(saved);
  const [naming, setNaming] = useState('');
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [light, setLight] = useState<'day' | 'evening'>('day');
  const [showRoom, setShowRoom] = useState<boolean | null>(null); // null until this browser has said what it remembers
  const [over, setOver] = useState<string | null>(null);          // the frame a photo is held over
  const [fresh, setFresh] = useState(0);                          // counts up when the fields must show what the wall holds
  const [drag, setDrag] = useState<Drag | null>(null);
  const [note, setNote] = useState('');
  const [state, setState] = useState<'saved' | 'waiting' | 'saving' | 'failed'>('saved');
  const [busy, setBusy] = useState(false);
  const [past, setPast] = useState<Wall[]>([]);
  const canvas = useRef<HTMLDivElement>(null);
  const staying = useRef<string | null>(null); // the one chosen frame that stays chosen while the keyboard goes on to the next
  const latest = useRef(start), kind = useRef(''), timer = useRef(0), sending = useRef<Promise<boolean>>(Promise.resolve(true)), dirty = useRef(false), adding = useRef(false);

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
  const undo = () => { const before = past.at(-1); if (!before) return; setPast(past.slice(0, -1)); kind.current = ''; put(before); setPicked((ids) => ids.filter((id) => before.frames.some((f) => f.id === id))); setFresh((n) => n + 1); };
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

  // Opened on one frame (/designer/wall?frame=its name, as the Jump box does): that frame is chosen and in sight.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('frame');
    if (id && !start.frames.some((f) => f.id === id)) setNote('The frame this address names is no longer on the wall');
    if (id && start.frames.some((f) => f.id === id)) {
      setPicked([id]);
      const el = canvas.current?.querySelector<HTMLElement>(`[data-frame="${CSS.escape(id)}"]`);
      el?.scrollIntoView({ block: 'center' });
      el?.focus({ preventScroll: true });
    }
    try { setShowRoom(localStorage.getItem(ROOM) !== 'off'); } catch { setShowRoom(true); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const roomShown = (on: boolean) => { setShowRoom(on); try { if (on) localStorage.removeItem(ROOM); else localStorage.setItem(ROOM, 'off'); } catch { /* then for this visit only */ } };

  // ---- changing a frame ----
  const chosen = wall.frames.filter((f) => picked.includes(f.id));
  const frame = chosen.length === 1 ? chosen[0] : undefined;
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
  const add = (shape: Shape, photo?: WallPhoto, label: Partial<Frame> = {}) => {
    const { frames } = latest.current;
    if (frames.length >= MOST) { setNote(`The wall takes ${MOST} frames at most`); return null; }
    const id = newId('f');
    // About 24 cm on its shorter side, or less where the wall is getting full.
    for (let side = 24; side >= 10; side -= 2) {
      const f = { id, shape, width: side * Math.max(1, ratioOf(shape)), mat: 'offwhite', color: 'black', ...(photo ? { photo } : {}), ...label }, place = freePlace(f, frames);
      if (!place) continue;
      change({ ...latest.current, frames: [...frames, { ...f, ...place }] });
      setPicked([id]);
      return id;
    }
    setNote('There is no room left on the wall. Make a frame smaller, or move some closer together');
    return null;
  };
  const remove = (ids: string[]) => {
    if (!ids.length) return;
    change({ ...latest.current, frames: latest.current.frames.filter((f) => !ids.includes(f.id)) });
    setPicked([]);
    setNote(ids.length === 1 ? 'Taken down. Undo hangs it again' : `${ids.length} frames taken down. Undo hangs them again`);
  };

  // ---- several frames ----
  const toggle = (id: string) => setPicked((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]));
  const line = (way: Way) => {
    const before = latest.current.frames, next = lineUp(before, picked, way), wrong = whyNot(next);
    if (next.every((f, i) => f.x === before[i].x && f.y === before[i].y)) return setNote(picked.length > 1 ? 'They are lined up that way already' : 'It is there already');
    if (wrong) return setNote(wrong === 'Two frames overlap' ? 'That would put one frame over another. Move them apart first' : wrong);
    change({ ...latest.current, frames: next });
  };
  const swap = () => {
    if (picked.length !== 2) return;
    change({ ...latest.current, frames: swapPhotos(latest.current.frames, picked[0], picked[1]) });
    setFresh((n) => n + 1);
    setNote('The two photos have changed places, each with its label. Undo puts them back');
  };

  // ---- arrangements ----
  const layOut = (how: Ready) => {
    const laid = arrange(latest.current, how);
    if (!laid) return setNote(!latest.current.frames.length ? 'Hang some frames first' : how === 'row' ? 'These frames do not fit in one row. Try Grid, or take a frame down' : 'These frames do not fit on the wall that way');
    change({ ...latest.current, frames: laid });
    setNote(`Arranged as a ${READY[how].toLowerCase()}. Undo puts the frames back`);
  };
  const keepPlans = async (next: Arrangement[], said: string) => {
    try {
      const res = await fetch(API + '/arrangements', { method: 'PUT', body: JSON.stringify(next) });
      if (!res.ok) { setNote(await res.text()); return false; }
      setPlans(await res.json()); setNote(said);
      return true;
    } catch { setNote('Could not reach the site on your Mac. The arrangement is not saved'); return false; }
  };
  const savePlan = async () => {
    const name = naming.trim();
    if (!name) return setNote('Give the arrangement a name first');
    if (await keepPlans([...plans, { id: newId('a'), name, places: placesOf(latest.current.frames) }], `This arrangement is saved as “${name}”`)) setNaming('');
  };
  const usePlan = (plan: Arrangement) => {
    const back = backTo(latest.current.frames, plan.places);
    if (!back) return setNote(`The frames no longer fit the way “${plan.name}” had them: a frame has changed its shape since, or the wall is too full`);
    if (back.every((f, i) => f === latest.current.frames[i] || JSON.stringify(f) === JSON.stringify(latest.current.frames[i]))) return setNote(`The frames hang as in “${plan.name}” already`);
    change({ ...latest.current, frames: back });
    setNote(`The frames hang as in “${plan.name}”. Undo puts them back`);
  };
  const renamePlan = async () => {
    if (!renaming) return;
    const name = renaming.name.trim();
    if (!name) return setNote('Give the arrangement a name first');
    if (await keepPlans(plans.map((p) => (p.id === renaming.id ? { ...p, name } : p)), `Renamed to “${name}”`)) setRenaming(null);
  };
  const removePlan = (plan: Arrangement) => { if (window.confirm(`Remove the saved arrangement “${plan.name}”? The frames on the wall stay as they are.`)) void keepPlans(plans.filter((p) => p.id !== plan.id), `“${plan.name}” is removed`); };

  // ---- photos ----
  // What was filled in, in words.
  const filled = (more: Partial<Frame>) => [more.year && `year ${more.year}`, more.camera && `camera ${more.camera}`].filter(Boolean).join(', ');
  const take = async (files: Iterable<File>, into?: string) => {
    if (adding.current) return setNote('Still working on the last photos. Try again in a moment');
    adding.current = true;
    setBusy(true);
    for (const file of files) {
      // Asked before the photo is taken in, so that none is kept that has no frame to go to.
      if (!into && latest.current.frames.length >= MOST) { setNote(`The wall takes ${MOST} frames at most. Take one down first, or put the photo into a frame that is there`); break; }
      setNote('Working on ' + file.name);
      try {
        const [web, small] = [await webCopy(file), await webCopy(file, SMALL)], form = new FormData();
        form.set('original', file); form.set('web', new File([web.blob], 'web.jpg')); form.set('small', new File([small.blob], 'small.jpg'));
        form.set('width', String(web.width)); form.set('height', String(web.height));
        const res = await fetch(API, { method: 'POST', body: form });
        if (!res.ok) { setNote(await res.text()); break; }
        const { facts, ...photo }: WallPhoto & { facts?: Facts } = await res.json();
        // The label takes the year and the camera from the photo, where nothing is typed there yet.
        const target = latest.current.frames.find((f) => f.id === into), more = missing(target ?? {}, facts ?? {});
        if (target) { edit(target.id, { photo, ...more }); setPicked([target.id]); setFresh((n) => n + 1); } else if (!add(nearestShape(photo.width, photo.height), photo, more)) break;
        setNote(`${file.name}: in${filled(more) ? `. From the photo: ${filled(more)}` : ''}`);
        into = undefined;
      } catch (error) {
        setNote(error instanceof TypeError ? 'Could not reach the site on your Mac' : `This browser cannot read ${file.name}. In Photos, use File, Export, and choose JPEG.`);
        break;
      }
    }
    adding.current = false;
    setBusy(false);
  };
  // A photo let go over a frame goes into that frame. One that has a photo already is asked about first.
  const dropped = (e: DragEvent) => {
    e.preventDefault(); setOver(null);
    const files = [...e.dataTransfer.files], id = (e.target as Element).closest<HTMLElement>('[data-frame]')?.dataset.frame, onto = latest.current.frames.find((f) => f.id === id);
    if (!files.length) return;
    if (onto?.photo && !window.confirm(`Replace this photo?\n\nThe frame keeps its place, its size, its colours and its label.${files.length > 1 ? ` The other ${several(files.length - 1, 'photo gets a frame', 'photos get frames')} of their own.` : ''} Undo puts the photo back.`)) return;
    void take(files, onto?.id);
  };
  // "Fill in from the photo": the year and the camera, read from the original on this Mac.
  const fillIn = async (f: Frame) => {
    if (!f.photo) return;
    try {
      const res = await fetch(`${API}/facts/${f.photo.original}`);
      if (!res.ok) return setNote(res.status === 404 ? 'The original of this photo is not on this Mac, so it cannot be read here' : await res.text());
      const facts: Facts = await res.json(), now = latest.current.frames.find((o) => o.id === f.id), more = missing(now ?? {}, facts);
      if (!now) return;
      if (!filled(more)) return setNote(facts.year || facts.camera ? 'The photo says nothing more than the label has already' : 'This photo does not say when it was taken, or with which camera');
      edit(f.id, more); setFresh((n) => n + 1);
      setNote(`Filled in from the photo: ${filled(more)}`);
    } catch { setNote('Could not reach the site on your Mac'); }
  };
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
  const shifting = useRef(false);
  const down = (e: PointerEvent, f: Frame, corner: string | null) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    // With Shift, a click adds the frame to the chosen ones or takes it away, and nothing is moved.
    if (e.shiftKey && !corner) { shifting.current = true; window.setTimeout(() => { shifting.current = false; }, 0); toggle(f.id); return; }
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    // One of several chosen frames takes them all along.
    const ids = !corner && picked.length > 1 && picked.includes(f.id) ? picked : [f.id], held = wall.frames.filter((o) => ids.includes(o.id));
    staying.current = null;
    setPicked(ids);
    setDrag({ id: f.id, moved: false, ids, corner, x: e.clientX, y: e.clientY, start: held, now: held, good: held, guides: [] });
  };
  const move = (e: PointerEvent) => {
    if (!drag || !canvas.current) return;
    const scale = WALL_W / canvas.current.clientWidth, dx = (e.clientX - drag.x) * scale, dy = (e.clientY - drag.y) * scale;
    const rest = wall.frames.filter((o) => !drag.ids.includes(o.id)), others = rest.map(boxOf), reach = e.altKey ? 0 : 1.5;
    let now: Frame[], guides: Guide[] = [];
    if (!drag.corner) {
      // The box round all that is held stays on the wall, and its edges and middle catch on the lines.
      const box = around(drag.start), inX = (x: number) => Math.min(WALL_W - box.w, Math.max(0, x)), inY = (y: number) => Math.min(WALL_H - box.h, Math.max(0, y));
      const to = snap({ ...box, x: inX(box.x + dx), y: inY(box.y + dy) }, others, reach);
      guides = to.guides;
      now = shift(drag.start, drag.ids, inX(to.x) - box.x, inY(to.y) - box.y);
    } else {
      // The corner across stays where it is. The longer pull decides, and the moving corner catches on lines.
      const from = drag.start[0], box = boxOf(from), right = drag.corner.includes('e'), foot = drag.corner.includes('s');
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
      now = [{ ...from, width, x: right ? ax : ax - w, y: foot ? ay : ay - h }];
    }
    const all = [...rest, ...now];
    setDrag({ ...drag, moved: drag.moved || Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 3, now, guides, good: now.every((f) => fits(f, all)) ? now : drag.good });
  };
  // Let go over another frame, they go back to the last place where they could hang. One step for Undo.
  const up = () => {
    if (!drag) return;
    const { good, start: from } = drag;
    setDrag(null);
    // A plain click on one of several chosen frames chooses that one alone.
    if (!drag.moved && drag.ids.length > 1) setPicked([drag.id]);
    if (good === from) return;
    const frames = latest.current.frames;
    if (drag.corner || drag.ids.length === 1) return change({ ...latest.current, frames: frames.map((f) => { const to = good.find((o) => o.id === f.id); return to ? { ...f, x: cm(to.x), y: cm(to.y), width: to.width } : f; }) });
    // Several go by one and the same step, so that frames that touch or are lined up stay so to each other.
    const dx = good[0].x - from[0].x, dy = good[0].y - from[0].y, even = shift(frames, drag.ids, cm(dx), cm(dy));
    change({ ...latest.current, frames: whyNot(even) ? shift(frames, drag.ids, dx, dy) : even });
  };
  const keys = (e: KeyboardEvent, f: Frame) => {
    const ids = picked.includes(f.id) ? picked : [f.id];
    const by = e.shiftKey ? 5 : 1, way = { ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, -by], ArrowDown: [0, by] }[e.key];
    if (way) {
      e.preventDefault();
      const next = shift(latest.current.frames, ids, way[0], way[1]);
      if (next.every((o) => fits(o, next))) change({ ...latest.current, frames: next }, 'keys' + ids.join()); else setNote('Something is in the way there');
    } else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(ids); }
    else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      // The keyboard chooses the frame it comes to. Shift-Space on that frame keeps it chosen while the keyboard goes on to the next.
      if (!e.shiftKey) { staying.current = null; setPicked([f.id]); }
      else if (picked.length === 1 && picked[0] === f.id && staying.current !== f.id) { staying.current = f.id; setNote('This frame stays chosen. Go to another frame and press Shift-Space to add it'); }
      else { staying.current = null; toggle(f.id); }
    }
    else if (e.key === 'Escape') { staying.current = null; setPicked([]); }
  };
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || (e.target as Element).closest?.('input, textarea, select')) return;
      const key = e.key.toLowerCase();
      if (key === 'z') { e.preventDefault(); undo(); }
      if (key === 'a' && wall.frames.length) { e.preventDefault(); setPicked(wall.frames.map((f) => f.id)); }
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
  // The wall for the 3D room, with the photos that are only on this Mac too. It changes when a change is finished.
  const hung = useMemo(() => hungFrom(wall, LOCAL, true), [wall]);
  const lineUpButtons = (
    <div className={styles.ways} role="group" aria-label={picked.length > 1 ? 'Line up with each other' : 'Line up with the wall'}>
      {WAYS.map(([way, label]) => <button key={way} type="button" onClick={() => line(way)}>{label}</button>)}
    </div>
  );

  return (
    <main className={styles.page} onDragOver={(e) => e.preventDefault()} onDrop={dropped}>
      <header>
        <h1>Gallery wall</h1>
        <p>The wall over the record player at its real shape, {WALL_W / 100} m wide and {WALL_H / 100} m high. Drop photos on it, or add an empty frame. Drag a frame to move it and a corner to size it.</p>
      </header>
      {/* Stays in sight while the page is scrolled: what was just done is said here. */}
      <nav className={styles.tools} aria-label="The wall">
        <button type="button" disabled={!past.length} onClick={undo} title="Command-Z">Undo</button>
        <button type="button" data-main disabled={busy || !online || (!waiting && !wall.remove?.length)} onClick={upload}>Upload to Cloudflare</button>
        <a href="/#photos" target="_blank">Look at the room</a>
        {state === 'failed' && <button type="button" onClick={() => save()}>Save again</button>}
        <span role="status" data-bad={state === 'failed' || undefined}>{[saying, note || (online ? '' : 'Uploading is off: this copy of the site has no Cloudflare keys')].filter(Boolean).join('. ')}</span>
      </nav>

      <div className={styles.add} role="group" aria-label="Add a frame">
        <span>Add a frame</span>
        {SHAPES.map((shape) => <button key={shape} type="button" title={`Add an empty ${shape} frame`} onClick={() => add(shape)}><i style={{ aspectRatio: ratioOf(shape), [ratioOf(shape) > 1 ? 'width' : 'height']: '1rem' }} />{shape}</button>)}
        <span className={styles.gap} />
        <label className={styles.file} data-main>Add photos<input type="file" accept="image/*" multiple disabled={busy} onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; void take(files); }} /></label>
        <LibraryPicker onPick={(files) => void take(files)} disabled={busy} />
      </div>

      <div className={styles.table}>
        <div className={styles.left}>
          <div className={styles.wallBox}>
            <div ref={canvas} className={styles.wall} style={{ aspectRatio: `${WALL_W} / ${WALL_H}` }} onPointerDown={() => setPicked([])}>
              {!wall.frames.length && <p className={styles.start}>Drop your photos here</p>}
              {wall.frames.map((kept) => {
                const held = drag?.now.find((o) => o.id === kept.id), f = held ?? kept, box = boxOf(f), mat = matOf(f), on = picked.includes(f.id), n = ids.indexOf(f.id) + 1;
                const bad = !!held && !drag!.now.every((o) => fits(o, [...wall.frames.filter((w) => !drag!.ids.includes(w.id)), ...drag!.now]));
                return (
                  <div
                    key={f.id} data-frame={f.id} data-picked={on || undefined} data-bad={bad || undefined} data-over={over === f.id || undefined} className={styles.frame} role="button" tabIndex={0} aria-pressed={on}
                    aria-label={`${nameOf(f, n)}, frame ${n}, ${f.shape}${f.photo ? '' : ', empty'}`}
                    style={{ left: pc(box.x, WALL_W), top: pc(box.y, WALL_H), width: pc(box.w, WALL_W), height: pc(box.h, WALL_H), background: hexOf(BARS, f.color) }}
                    onPointerDown={(e) => down(e, kept, null)} onPointerMove={move} onPointerUp={up} onPointerCancel={() => setDrag(null)} onKeyDown={(e) => keys(e, kept)}
                    onFocus={() => { if (!shifting.current && !on && (!picked.length || (picked.length === 1 && picked[0] !== staying.current))) setPicked([f.id]); }}
                    onDragOver={() => { if (over !== f.id) setOver(f.id); }} onDragLeave={() => setOver(null)}
                  >
                    <span className={styles.mat} style={{ left: pc(BAR, box.w), right: pc(BAR, box.w), top: pc(BAR, box.h), bottom: pc(BAR, box.h), background: f.mat ? hexOf(MATS, f.mat) : '#d9d5cc' }} />
                    <span className={styles.photo} style={{ left: pc(BAR + mat, box.w), right: pc(BAR + mat, box.w), top: pc(BAR + mat, box.h), bottom: pc(BAR + mat, box.h) }}>
                      {f.photo ? <img src={FILES + f.photo.small} alt="" draggable={false} style={cropped(f.photo, f.shape)} /> : <em>{f.shape}</em>}
                    </span>
                    <b>{n}</b>
                    {over === f.id && <strong>{f.photo ? 'Replace this photo' : 'Put the photo here'}</strong>}
                    {frame?.id === f.id && ['nw', 'ne', 'sw', 'se'].map((c) => <i key={c} data-corner={c} onPointerDown={(e) => down(e, kept, c)} onPointerMove={move} onPointerUp={(e) => { e.stopPropagation(); up(); }} />)}
                  </div>
                );
              })}
              {drag?.guides.map((g, i) => <span key={i} className={styles.guide} style={g.way === 'x' ? { left: pc(g.at, WALL_W), top: 0, bottom: 0, width: 1 } : { top: pc(g.at, WALL_H), left: 0, right: 0, height: 1 }} />)}
            </div>
            <p>Click a frame to choose it. Hold Shift and click to choose several, then drag one to move them all; Command-A chooses every frame. The arrow keys move what is chosen by 1 cm, with Shift by 5 cm, and Delete takes it down. Hold Option to move without the guide lines.</p>
          </div>

          <div className={styles.under}>
            <section className={styles.card} aria-label="Arrangements">
              <h2>Arrangements</h2>
              <p>Start from a ready-made one. The frames keep their photos, colours and shapes; their sizes are evened out where needed.</p>
              <div className={styles.ways}>
                {(Object.keys(READY) as Ready[]).map((how) => <button key={how} type="button" disabled={!wall.frames.length} title={{ grid: 'Equal squares in rows', row: 'One line at one height', salon: 'A loose cluster round the middle' }[how]} onClick={() => layOut(how)}>{READY[how]}</button>)}
              </div>
              <h3>Saved arrangements</h3>
              {plans.length ? (
                <ul className={styles.plans}>
                  {plans.map((plan) => (renaming?.id === plan.id ? (
                    <li key={plan.id}>
                      <form onSubmit={(e) => { e.preventDefault(); void renamePlan(); }}>
                        <input aria-label="The new name" autoFocus value={renaming.name} maxLength={60} onChange={(e) => setRenaming({ id: plan.id, name: e.target.value })} onKeyDown={(e) => { if (e.key === 'Escape') setRenaming(null); }} />
                        <button type="submit" data-main>Save the name</button>
                        <button type="button" onClick={() => setRenaming(null)}>Cancel</button>
                      </form>
                    </li>
                  ) : (
                    <li key={plan.id} data-now={isOnWall(wall.frames, plan.places) || undefined}>
                      <span>{plan.name}{isOnWall(wall.frames, plan.places) && <small>On the wall now</small>}</span>
                      <button type="button" disabled={isOnWall(wall.frames, plan.places)} aria-label={`Hang the frames as in ${plan.name}`} onClick={() => usePlan(plan)}>Use</button>
                      <button type="button" aria-label={`Rename ${plan.name}`} onClick={() => setRenaming({ id: plan.id, name: plan.name })}>Rename</button>
                      <button type="button" aria-label={`Remove ${plan.name}`} onClick={() => removePlan(plan)}>Remove</button>
                    </li>
                  )))}
                </ul>
              ) : <p>None yet. Save the wall as it hangs now, try something else, and come back to it whenever you like.</p>}
              <form className={styles.saveAs} onSubmit={(e) => { e.preventDefault(); void savePlan(); }}>
                <label>A name for the wall as it hangs now<input value={naming} maxLength={60} placeholder="Winter 2027" onChange={(e) => setNaming(e.target.value)} /></label>
                <button type="submit" data-main disabled={!wall.frames.length || plans.length >= MOST_SAVED}>Save this arrangement</button>
              </form>
              <p>Saved arrangements stay on this Mac. Using one only moves and sizes frames: it never takes down a frame or a photo.</p>
            </section>

            {room && (
              <section className={styles.card} aria-label="The wall in the room">
                <div className={styles.cardHead}>
                  <h2>In the room</h2>
                  {showRoom && (
                    <span className={styles.switch} role="group" aria-label="The light in the room">
                      <button type="button" aria-pressed={light === 'day'} onClick={() => setLight('day')}>Day</button>
                      <button type="button" aria-pressed={light === 'evening'} onClick={() => setLight('evening')}>Evening</button>
                    </span>
                  )}
                  {showRoom !== null && <button type="button" onClick={() => roomShown(!showRoom)}>{showRoom ? 'Hide the room' : 'Show the room'}</button>}
                </div>
                {showRoom ? (
                  <>
                    <RoomPreview content={room} stop="gallery" light={light} gallery={hung} className={styles.room} />
                    <p>The wall as it is now, with the photos that are not uploaded yet. It is drawn again a moment after each change. Empty frames are not shown, as for visitors.</p>
                  </>
                ) : showRoom === false && <p>The 3D room is hidden. It takes some of this Mac&apos;s graphics power while it shows.</p>}
              </section>
            )}
          </div>
        </div>

        <aside className={styles.panel} aria-label="The chosen frames">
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
              <div className={styles.row}>
                <label className={styles.file} data-main={!frame.photo || undefined}>{frame.photo ? 'Replace the photo' : 'Choose a photo'}<input type="file" accept="image/*" disabled={busy} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void take([file], frame.id); }} /></label>
                <LibraryPicker many={false} label={frame.photo ? 'Replace from your library' : 'From your library'} onPick={(files) => { if (files[0]) void take([files[0]], frame.id); }} disabled={busy} />
                {frame.photo && <button type="button" onClick={() => edit(frame.id, { photo: undefined })}>Take the photo out</button>}
                <button type="button" onClick={() => remove([frame.id])}>Take the frame down</button>
              </div>
              {frame.photo && <p>Replacing keeps the frame as it is: its place, size, colours and label. You can also drop a photo on the frame.</p>}
              <div className={styles.fields}>
                <label>Shape<select value={frame.shape} onChange={(e) => { const shape = e.target.value as Shape, side = Math.min(frame.width, frame.width / ratioOf(frame.shape)); reshape(frame, { shape, width: side * Math.max(1, ratioOf(shape)) }); }}>{SHAPES.map((s) => <option key={s}>{s}</option>)}</select></label>
                <label>Photo width in cm<input key={frame.id + cm(frame.width)} type="number" step="0.5" min={smallestWidth(frame.shape)} defaultValue={cm(frame.width)} onBlur={(e) => { const width = Number(e.target.value); if (width > 0 && Math.abs(width - frame.width) > 0.05) reshape(frame, { width }); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} /></label>
              </div>
              <Colors name="Frame" table={BARS} value={frame.color} onPick={(color) => edit(frame.id, { color: color! }, 'color' + frame.id)} />
              <Colors name="Mat" none="None" table={MATS} value={frame.mat} onPick={(mat) => (!mat === !frame.mat ? edit(frame.id, { mat }, 'mat' + frame.id) : reshape(frame, { mat, width: widthFor({ shape: frame.shape, mat }, boxOf(frame).w) }))} />
              <fieldset className={styles.group}>
                <legend>Line up with the wall</legend>
                {lineUpButtons}
              </fieldset>
              <fieldset className={styles.label}>
                <legend>Label, all of it optional</legend>
                <label>Title<input value={frame.title ?? ''} maxLength={120} onChange={(e) => edit(frame.id, { title: e.target.value }, 'title' + frame.id)} /></label>
                <label>Caption, a sentence or two<textarea rows={3} value={frame.caption ?? ''} maxLength={400} onChange={(e) => edit(frame.id, { caption: e.target.value }, 'caption' + frame.id)} /></label>
                <div className={styles.fields}>
                  <label>Place<input value={frame.place ?? ''} maxLength={120} onChange={(e) => edit(frame.id, { place: e.target.value }, 'place' + frame.id)} /></label>
                  <label>Year<input inputMode="numeric" key={frame.id + fresh} defaultValue={frame.year ?? ''} maxLength={4} onChange={(e) => { const year = Number(e.target.value); if (!e.target.value || (year >= 1800 && year <= 2100)) edit(frame.id, { year: year || undefined }, 'year' + frame.id); }} /></label>
                </div>
                <label>Camera<input value={frame.camera ?? ''} maxLength={80} onChange={(e) => edit(frame.id, { camera: e.target.value }, 'camera' + frame.id)} /></label>
                {frame.photo && (frame.year === undefined || !frame.camera) && (
                  <div className={styles.row}>
                    <button type="button" onClick={() => void fillIn(frame)}>Fill in from the photo</button>
                    <small>Reads the year and the camera from the photo&apos;s own data, into the fields that are empty. It never reads where the photo was taken.</small>
                  </div>
                )}
              </fieldset>
            </>
          ) : chosen.length > 1 ? (
            <>
              <h2>{chosen.length} frames chosen</h2>
              <p>Drag one of them to move them all, or use the arrow keys. Shift and click adds a frame or takes it away, and so does Shift-Space on a frame the keyboard is on.</p>
              <fieldset className={styles.group}>
                <legend>Line up with each other</legend>
                {lineUpButtons}
              </fieldset>
              <fieldset className={styles.group}>
                <legend>Space evenly</legend>
                <div className={styles.ways}>
                  <button type="button" disabled={chosen.length < 3} onClick={() => line('across')}>Across</button>
                  <button type="button" disabled={chosen.length < 3} onClick={() => line('down')}>Down</button>
                </div>
                {chosen.length < 3 && <small>Choose three frames or more to space them evenly.</small>}
              </fieldset>
              <fieldset className={styles.group}>
                <legend>Photos</legend>
                <div className={styles.ways}><button type="button" disabled={chosen.length !== 2 || !chosen.some((f) => f.photo)} onClick={swap}>Swap the two photos</button></div>
                <small>{chosen.length === 2 ? 'Each photo moves to the other frame and takes its label along. The frames keep their places, sizes, shapes and colours.' : 'Choose exactly two frames to swap their photos.'}</small>
              </fieldset>
              <div className={styles.row}>
                <button type="button" onClick={() => setPicked([])}>Choose none</button>
                <button type="button" onClick={() => remove(picked)}>Take these {chosen.length} frames down</button>
              </div>
            </>
          ) : <p>{wall.frames.length ? 'Choose a frame to change its colours, its photo and its label. Choose several to line them up, space them evenly or swap two photos.' : 'The wall is empty.'}</p>}
        </aside>
      </div>

      {walk.length > 1 && (
        <section className={styles.order}>
          <h2>The order of the walk</h2>
          <p>{wall.order ? 'Your own order. ' : 'Left to right, until you change it. '}Drag a photo to another place.{' '}
            {wall.order && <button type="button" onClick={() => { const { order: _own, ...rest } = latest.current; change(rest); }}>Left to right again</button>}</p>
          <ol>
            {walk.map((f, i) => (
              <li key={f.id} draggable data-held={held === f.id || undefined} data-picked={picked.includes(f.id) || undefined} onDragStart={() => setHeld(f.id)} onDragEnd={() => setHeld(null)} onDragOver={(e) => { if (held) e.preventDefault(); }} onDrop={(e) => { if (held) { e.preventDefault(); e.stopPropagation(); if (held !== f.id) place(held, i); setHeld(null); } }}>
                <button type="button" aria-pressed={picked.includes(f.id)} onClick={(e) => (e.shiftKey ? toggle(f.id) : setPicked([f.id]))}>
                  <span className={styles.thumb} style={{ aspectRatio: ratioOf(f.shape) }}>{f.photo && <img src={FILES + f.photo.small} alt="" draggable={false} style={cropped(f.photo, f.shape)} />}</span>
                  <span>{i + 1}. {nameOf(f, i + 1)}</span>
                </button>
                <span className={styles.row}><button type="button" disabled={i === 0} aria-label={`Earlier: ${nameOf(f, i + 1)}`} onClick={() => place(f.id, i - 1)}>Earlier</button><button type="button" disabled={i === walk.length - 1} aria-label={`Later: ${nameOf(f, i + 1)}`} onClick={() => place(f.id, i + 1)}>Later</button></span>
              </li>
            ))}
          </ol>
        </section>
      )}
      <p className={styles.foot}>{wall.frames.length} of {MOST} frames{empty ? `, ${empty} without a photo` : ''}{waiting ? `, ${several(waiting, 'photo', 'photos')} not uploaded yet` : ''}{picked.length > 1 ? `, ${picked.length} chosen` : ''}.</p>
    </main>
  );
}
