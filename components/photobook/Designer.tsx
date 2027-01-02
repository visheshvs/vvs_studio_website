'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type DragEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { align, autoLayout, editElements, keepRatio, pasted, rehome, removeElements, type Copied, type Pace, type Way } from '@/lib/photobook/layout';
import {
  applyPreset, changeShape, duplicatePage, fitToPhoto, goesWith, newPage, newPhoto, newText, photoRatio, PRESETS, removePages, sameDesign, snap, spineWidth, spreads, updatePage,
  type Element, type Page, type Photo, type Photobook,
} from '@/lib/photobook/model';
import Arrange from './Arrange';
import { ElementView, PageView, SpineView, type Side } from './PageView';
import Inspector from './Inspector';
import PdfExport from './PdfExport';
import PublishButtons from './PublishButtons';
import ShapePicker from './ShapePicker';
import Tray, { PHOTO } from './Tray';
import { useDraft } from './useDraft';
import { webCopy } from './webCopy';
import styles from './designer.module.css';

const COVER = -1;
const MARGIN = 0.06;
const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const;
const SAVE_TEXT = {
  idle: '',
  saving: 'Saving…',
  saved: 'Draft saved and backed up',
  'not-set-up': 'Draft saved on this Mac (backup not set up)',
  failed: 'Draft saved on this Mac, but the backup failed',
  offline: 'NOT SAVED: is the site still running?',
  elsewhere: 'NOT SAVED: this book was changed in another tab. Reload this page to get that version.',
};

export default function Designer({ initial, published }: { initial: Photobook; published: Photobook | null }) {
  const { book, change, undo, canUndo, save, saveNow } = useDraft(initial);
  const [view, setView] = useState(COVER);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [cropId, setCropId] = useState<string | null>(null); // the photo being moved inside its frame
  const copied = useRef<Copied>([]);
  const [canPaste, setCanPaste] = useState(false);
  const [activeId, setActiveId] = useState<string>(initial.front.id);
  const [guides, setGuides] = useState<{ x: number | null; y: number | null }>({ x: null, y: null });
  const [busy, setBusy] = useState('');
  const [arranging, setArranging] = useState(false);
  const canvas = useRef<HTMLDivElement>(null);
  const photoBase = `/api/photobooks/${book.slug}/photos`;

  const all = spreads(book.pages.length);
  const current = Math.min(view, all.length - 1);
  const cover = current === COVER;

  // The pages on screen, with where each sits in "page widths" from the left edge.
  const spine = spineWidth(book) / book.shape.w;
  const units = cover ? 2 + spine : 2;
  const slots = (cover
    ? [{ page: book.back, side: 'back' as Side, offset: 0 }, { page: book.front, side: 'front' as Side, offset: 1 + spine }]
    : all[current].flatMap((i, at) => (i === null ? [] : [{ page: book.pages[i], side: i as Side, offset: at }])));
  const items = slots.flatMap(({ page, offset }) => page.elements.map((element) => ({ element, offset, pageId: page.id })));
  const picked = items.filter((i) => selectedIds.includes(i.element.id));
  const selected = picked.length === 1 ? picked[0] : undefined;
  const cropping = selected && selected.element.id === cropId ? selected : undefined;
  const homes = slots.map((s) => ({ pageId: s.page.id, offset: s.offset }));
  const isRight = (pageId: string) => {
    const side = slots.find((s) => s.page.id === pageId)?.side;
    return typeof side === 'number' && side % 2 === 0;
  };
  const activeSlot = slots.find((s) => s.page.id === (picked[0]?.pageId ?? activeId)) ?? slots[slots.length - 1];

  const editElement = (pageId: string, id: string, edit: (e: Element) => Element, key = '') =>
    change((b) => updatePage(b, pageId, (p) => ({ ...p, elements: p.elements.map((e) => (e.id === id ? edit(e) : e)) })), key);

  const select = (ids: string[]) => {
    setSelectedIds(ids);
    setCropId(null);
  };

  const addElement = (element: Element, pageId = activeSlot.page.id) => {
    change((b) => updatePage(b, pageId, (p) => ({ ...p, elements: [...p.elements, element] })));
    select([element.id]);
  };

  const removeSelected = () => {
    if (!picked.length) return;
    change((b) => removeElements(b, selectedIds));
    select([]);
  };

  const copySelected = () => {
    if (!picked.length) return;
    // From two facing pages at once, all of them keep their places as seen from the first page.
    const first = picked[0];
    copied.current = picked.map(({ element, offset }) => ({ element: { ...element, x: element.x + offset - first.offset }, right: isRight(first.pageId) }));
    setCanPaste(true);
  };

  const paste = (from = copied.current) => {
    if (!from.length) return;
    const { page } = activeSlot;
    const fresh = pasted(from, page, isRight(page.id));
    change((b) => updatePage(b, page.id, (p) => ({ ...p, elements: [...p.elements, ...fresh] })));
    select(fresh.map((e) => e.id));
    setActiveId(page.id);
  };

  const duplicateSelected = () => {
    if (!picked.length) return;
    const first = picked[0];
    paste(picked.map(({ element, offset }) => ({ element: { ...element, x: element.x + offset - first.offset }, right: isRight(first.pageId) })));
  };

  // One thing alone lines up with its page, several with each other.
  const lineUp = (way: Way) => {
    const boxes = picked.map(({ element: e, offset }) => ({ x: e.x + offset, y: e.y, w: e.w, h: e.h }));
    const placed = align(boxes, way, { x: picked[0]?.offset ?? 0, y: 0, w: 1, h: 1 });
    change((b) => {
      const moved = editElements(b, selectedIds, (e) => {
        const at = picked.findIndex((i) => i.element.id === e.id);
        return at < 0 ? e : { ...e, x: placed[at].x - picked[at].offset, y: placed[at].y };
      });
      return rehome(moved, homes, selectedIds);
    });
  };

  const duplicateThisPage = () => {
    const made = typeof activeSlot.side === 'number' ? duplicatePage(book, activeSlot.side) : null;
    if (!made) return;
    change(() => made.book);
    openPage(made.book, made.id);
  };

  const layOut = (photoIds: string[], pace: Pace) => {
    const made = autoLayout(book, photoIds, pace);
    if (!made) return;
    change(() => made.book);
    openPage(made.book, made.firstId);
  };

  // For a book that was changed a moment ago and is not on screen yet.
  const openPage = (next: Photobook, id: string) => {
    setView(spreads(next.pages.length).findIndex((pair) => pair.some((i) => i !== null && next.pages[i].id === id)));
    setActiveId(id);
    select([]);
    setArranging(false);
  };

  const show = (next: number) => {
    setArranging(false);
    setView(next);
    select([]);
    const ids = next === COVER ? [book.front.id, book.back.id] : all[next]?.flatMap((i) => (i === null ? [] : [book.pages[i].id])) ?? [];
    setActiveId(ids[ids.length - 1] ?? book.front.id);
    if (book.checkPages.some((id) => ids.includes(id))) change((b) => ({ ...b, checkPages: b.checkPages.filter((id) => !ids.includes(id)) }), 'checked');
  };

  // A frame matching the photo's proportions, centred on the page.
  const frameFor = (photo: Photo) => {
    const ratio = (photo.width / photo.height) * (book.shape.h / book.shape.w);
    const w = Math.min(0.7, 0.7 * ratio);
    const h = w / ratio;
    return newPhoto({ photoId: photo.id, w, h, x: (1 - w) / 2, y: (1 - h) / 2 });
  };

  // Another photo in a frame starts uncropped; a locked frame takes its shape.
  const put = (pageId: string, id: string, photo: Photo) =>
    change((b) => updatePage(b, pageId, (p) => ({ ...p, elements: p.elements.map((e) => (e.id === id && e.type === 'photo' ? fitToPhoto(b, { ...e, photoId: photo.id, zoom: 1, focusX: 0.5, focusY: 0.5 }) : e)) })));

  const placePhoto = (photo: Photo) => {
    if (selected?.element.type === 'photo') put(selected.pageId, selected.element.id, photo);
    else addElement(frameFor(photo));
  };

  async function upload(files: File[]) {
    const skipped: string[] = [];
    for (const [n, file] of files.entries()) {
      setBusy(`Adding photo ${n + 1} of ${files.length}…`);
      try {
        const copy = await webCopy(file);
        const form = new FormData();
        form.set('original', file);
        form.set('web', copy.blob, 'web.jpg');
        form.set('width', String(copy.width));
        form.set('height', String(copy.height));
        const res = await fetch(photoBase, { method: 'POST', body: form });
        if (!res.ok) throw new Error(await res.text());
        const photo: Photo = await res.json();
        change((b) => ({ ...b, photos: [...b.photos, photo] }), 'upload');
      } catch {
        skipped.push(file.name);
      }
    }
    setBusy(skipped.length ? `Could not add: ${skipped.join(', ')}. Use JPEG, PNG or WebP.` : '');
  }

  // Moving (no handle) or resizing (a compass handle) the box under the pointer.
  function startDrag(event: ReactPointerEvent, item: (typeof items)[number], handle = '') {
    event.stopPropagation();
    event.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur();
    const { element, pageId, offset } = item;
    setActiveId(pageId);
    if (!handle && (event.shiftKey || event.metaKey)) {
      return select(selectedIds.includes(element.id) ? selectedIds.filter((id) => id !== element.id) : [...selectedIds, element.id]);
    }
    if (!handle && cropId === element.id) return startCrop(event, item);
    const several = !handle && picked.length > 1 && selectedIds.includes(element.id);
    if (!several) select([element.id]);
    const moving = several ? picked : [item];
    const movingIds = moving.map((i) => i.element.id);
    const ratio = element.type === 'photo' && element.locked ? photoRatio(book, element.photoId) : null;

    const box = canvas.current!.getBoundingClientRect();
    const pageWidth = box.width / units;
    const tolerance = { x: 7 / pageWidth, y: 7 / box.height };
    const start = { x: element.x + offset, y: element.y, w: element.w, h: element.h };
    const others = items.filter((i) => !movingIds.includes(i.element.id));
    const targetsX = [
      ...slots.flatMap((s) => [0, MARGIN, 0.5, 1 - MARGIN, 1].map((v) => v + s.offset)),
      ...others.flatMap((i) => [i.element.x + i.offset, i.element.x + i.offset + i.element.w]),
    ];
    const targetsY = [0, MARGIN, 0.5, 1 - MARGIN, 1, ...others.flatMap((i) => [i.element.y, i.element.y + i.element.h])];
    const step = `drag-${element.id}-${Date.now()}`;
    let moved = false;

    const move = (e: PointerEvent) => {
      const dx = (e.clientX - event.clientX) / pageWidth;
      const dy = (e.clientY - event.clientY) / box.height;
      if (!moved && Math.hypot(e.clientX - event.clientX, e.clientY - event.clientY) < 3) return;
      moved = true;
      const guide = { x: null as number | null, y: null as number | null };
      // In a locked frame one side leads and the other follows, so only the leading one sticks.
      const leads = !ratio || !handle ? null : handle === 'n' || handle === 's' ? 'y' : 'x';
      const stick = (value: number, offsets: number[], axis: 'x' | 'y') => {
        if (e.altKey || (leads && leads !== axis)) return value;
        const result = snap(value, offsets, axis === 'x' ? targetsX : targetsY, tolerance[axis]);
        guide[axis] ??= result.guide;
        return result.value;
      };
      let { x, y, w, h } = start;
      if (!handle) {
        x = stick(x + dx, [0, w / 2, w], 'x');
        y = stick(y + dy, [0, h / 2, h], 'y');
      } else {
        if (handle.includes('w')) {
          x = Math.min(stick(start.x + dx, [0], 'x'), start.x + start.w - 0.03);
          w = start.x + start.w - x;
        }
        if (handle.includes('e')) w = Math.max(0.03, stick(start.x + start.w + dx, [0], 'x') - start.x);
        if (handle.includes('n')) {
          y = Math.min(stick(start.y + dy, [0], 'y'), start.y + start.h - 0.03);
          h = start.y + start.h - y;
        }
        if (handle.includes('s')) h = Math.max(0.03, stick(start.y + start.h + dy, [0], 'y') - start.y);
      }
      if (handle && ratio) ({ x, y, w, h } = keepRatio(start, { x, y, w, h }, handle, ratio));
      setGuides(guide);
      if (handle) return editElement(pageId, element.id, (el) => ({ ...el, x: x - offset, y, w, h }), step);
      change((b) => editElements(b, movingIds, (el) => {
        const from = moving.find((i) => i.element.id === el.id)!.element;
        return { ...el, x: from.x + x - start.x, y: from.y + y - start.y };
      }), step);
    };

    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      setGuides({ x: null, y: null });
      if (!moved) {
        if (several) select([element.id]);
        return;
      }
      change((b) => rehome(b, homes, movingIds), step);
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  // Moves the photo behind its frame: the part under the pointer stays under it.
  function startCrop(event: ReactPointerEvent, { element, pageId }: (typeof items)[number]) {
    const photo = element.type === 'photo' && book.photos.find((p) => p.id === element.photoId);
    if (!photo || element.type !== 'photo') return;
    const box = canvas.current!.getBoundingClientRect();
    const frame = { w: (element.w * box.width) / units, h: element.h * box.height };
    const scale = Math.max(frame.w / photo.width, frame.h / photo.height) * (element.zoom ?? 1);
    const room = { x: photo.width * scale - frame.w, y: photo.height * scale - frame.h };
    const step = `crop-${element.id}-${Date.now()}`;
    const follow = (from: number, by: number, free: number) => (free < 1 ? from : Math.min(1, Math.max(0, from - by / free)));
    const move = (e: PointerEvent) =>
      editElement(pageId, element.id, (el) => ({ ...el, focusX: follow(element.focusX, e.clientX - event.clientX, room.x), focusY: follow(element.focusY, e.clientY - event.clientY, room.y) }) as Element, step);
    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  // Scrolling or pinching over the photo being cropped zooms it.
  const croppingPage = cropping?.pageId;
  useEffect(() => {
    const area = canvas.current;
    if (!area || !croppingPage || !cropId) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const by = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002));
      change((b) => editElements(b, [cropId], (el) => (el.type === 'photo' ? { ...el, zoom: Math.min(4, Math.max(1, (el.zoom ?? 1) * by)) } : el)), `zoom-${cropId}`);
    };
    area.addEventListener('wheel', onWheel, { passive: false });
    return () => area.removeEventListener('wheel', onWheel);
  }, [croppingPage, cropId, change]);

  function drop(event: DragEvent, item?: (typeof items)[number]) {
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer.files.length) return void upload([...event.dataTransfer.files]);
    const photo = book.photos.find((p) => p.id === event.dataTransfer.getData(PHOTO));
    if (!photo) return;
    if (item?.element.type === 'photo') return put(item.pageId, item.element.id, photo);
    const at = (event.clientX - canvas.current!.getBoundingClientRect().left) / (canvas.current!.getBoundingClientRect().width / units);
    const target = slots.find((s) => at >= s.offset && at <= s.offset + 1) ?? activeSlot;
    addElement(frameFor(photo), target.page.id);
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === 's') {
        event.preventDefault();
        return void saveNow();
      }
      if ((event.target as HTMLElement).closest('input, textarea, select')) return;
      if ((event.metaKey || event.ctrlKey) && event.key === 'z') {
        event.preventDefault();
        return undo();
      }
      if (arranging) return;
      if (event.metaKey || event.ctrlKey) {
        const act = {
          c: copySelected,
          x: () => { copySelected(); removeSelected(); },
          v: () => paste(),
          d: duplicateSelected,
          a: () => select(items.map((i) => i.element.id)),
        }[event.key];
        if (!act || ((event.key === 'c' || event.key === 'x') && !picked.length)) return;
        event.preventDefault();
        return act();
      }
      if (!picked.length) return;
      if (event.key === 'Backspace' || event.key === 'Delete') return removeSelected();
      if (event.key === 'Escape') return cropId ? setCropId(null) : select([]);
      const step = event.shiftKey ? 0.02 : 0.002;
      const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
      if (!by) return;
      event.preventDefault();
      change((b) => editElements(b, selectedIds, (e) => ({ ...e, x: e.x + by[0], y: e.y + by[1] })), `nudge-${selectedIds.join()}`);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const addPages = () => {
    const at = cover ? book.pages.length : Math.max(...all[current].map((i) => (i === null ? -1 : i))) + 1;
    change((b) => ({ ...b, pages: [...b.pages.slice(0, at), newPage(), newPage(), ...b.pages.slice(at)] }));
  };

  // Asks first when something is on them. Photos stay in the tray, and Undo brings the pages back.
  const takeOut = (ids: string[]) => {
    const going = goesWith(book.pages, ids);
    if (removePages(book, ids) === book) return false;
    const numbers = going.map((id) => book.pages.findIndex((p) => p.id === id) + 1).join(', ');
    const filled = book.pages.some((p) => going.includes(p.id) && p.elements.length > 0);
    const why = going.length > ids.length ? ' Facing pages that share a photo go together.' : '';
    if (filled && !window.confirm(`Remove page${going.length > 1 ? 's' : ''} ${numbers} and what is on ${going.length > 1 ? 'them' : 'it'}?${why} Your photos stay in the book, and Undo brings this back.`)) return false;
    change((b) => removePages(b, ids));
    select([]);
    return true;
  };

  const ratio = (units * book.shape.w) / book.shape.h;
  const percent = (value: number) => `${(value / units) * 100}%`;
  const thumbnail = (side: Side) => (
    <span style={{ display: 'block', width: 48 * Math.min(1.6, book.shape.w / book.shape.h), aspectRatio: book.shape.w / book.shape.h, visibility: side === null ? 'hidden' : 'visible' }}>
      <PageView book={book} side={side} photoBase={photoBase} designing />
    </span>
  );

  return (
    <div className={styles.designer} onDragOver={(e) => e.preventDefault()} onDrop={(e) => drop(e)}>
      <header className={styles.top}>
        <Link href="/designer">← All books</Link>
        <input
          aria-label="Title"
          value={book.title}
          onChange={(e) => change((b) => ({ ...b, title: e.target.value }), 'title')}
        />
        <ShapePicker value={book.shape} onChange={(shape) => change((b) => changeShape(b, shape))} />
        <button onClick={undo} disabled={!canUndo}>Undo</button>
        <button disabled={arranging} onClick={() => addElement(newText())}>Add text</button>
        <button disabled={arranging} onClick={() => addElement(newPhoto({ x: 0.2, y: 0.2, w: 0.6, h: 0.6 }))}>Add frame</button>
        <button onClick={() => { select([]); setArranging(!arranging); }} aria-pressed={arranging}>Arrange pages</button>
        <span className={styles.save} data-bad={save === 'offline' || save === 'failed' || save === 'elsewhere'} role="status">{SAVE_TEXT[save]}</span>
        <strong>{!published ? 'Draft' : sameDesign(book, published) ? 'Published' : 'Published, with draft changes'}</strong>
        <button onClick={() => void saveNow()} disabled={save === 'saving'} title="Changes also save on their own. Nothing here is public until you publish.">Save draft</button>
        <Link href={`/photobooks/${book.slug}`} target="_blank">Preview ↗</Link>
        <PdfExport book={book} />
        <PublishButtons book={book} initial={published?.updatedAt ?? null} saveFirst={saveNow} onGo={(where) => show(typeof where === 'number' ? all.findIndex((pair) => pair.includes(where)) : COVER)} />
      </header>

      {arranging ? <Arrange book={book} onDuplicate={(page) => { const made = duplicatePage(book, page); if (made) change(() => made.book); return made?.id ?? null; }} photoBase={photoBase} change={change} onRemove={takeOut} onOpen={(page) => show(all.findIndex((pair) => pair.includes(page)))} onDone={() => setArranging(false)} /> : <>
      <Tray book={book} photoBase={photoBase} busy={busy} onUpload={upload} onPlace={placePhoto} onLayOut={layOut} />

      <section className={styles.work} onPointerDown={() => select([])}>
        <div ref={canvas} className={styles.canvas} style={{ aspectRatio: ratio, width: `min(92cqw, ${ratio * 92}cqh)` }}>
          {/* Backgrounds first, then every element drawn exactly once, so a moving photo can never show twice. */}
          {slots.map((slot) => (
            <div
              key={slot.page.id}
              style={{ position: 'absolute', top: 0, bottom: 0, left: percent(slot.offset), width: percent(1), background: slot.page.background }}
              onPointerDown={() => setActiveId(slot.page.id)}
            >
              {activeSlot.page.id === slot.page.id && !picked.length && <div className={styles.active} />}
            </div>
          ))}
          {/* Covers clip to their own page. An inside spread clips only at its outer edges. */}
          {(cover ? slots.map((s) => [s]) : [slots]).map((group) => {
            const from = group[0].offset;
            const span = group[group.length - 1].offset + 1 - from;
            return (
              <div key={group[0].page.id} className={styles.art} style={{ left: percent(from), width: percent(span) }}>
                {items
                  .filter((i) => group.some((s) => s.page.id === i.pageId))
                  .map(({ element, offset }) => (
                    <ElementView
                      key={element.id}
                      element={{ ...element, x: (element.x + offset - from) / span, w: element.w / span }}
                      photos={book.photos}
                      photoBase={photoBase}
                      designing
                    />
                  ))}
              </div>
            );
          })}
          {cover && (
            <div style={{ position: 'absolute', top: 0, bottom: 0, left: percent(1), width: percent(spine) }}>
              <SpineView spine={book.spine} />
            </div>
          )}
          {!cover && <div className={styles.gutter} title="The binding hides roughly this zone" />}
          {items.map((item) => (
            <div
              key={item.element.id}
              className={styles.box}
              data-selected={selectedIds.includes(item.element.id)}
              data-crop={item === cropping || undefined}
              onDoubleClick={() => item.element.type === 'photo' && item.element.photoId && setCropId(item.element.id)}
              style={{ left: percent(item.element.x + item.offset), top: `${item.element.y * 100}%`, width: percent(item.element.w), height: `${item.element.h * 100}%` }}
              onPointerDown={(e) => startDrag(e, item)}
              onDrop={(e) => drop(e, item)}
            >
              {item === selected && item !== cropping &&
                HANDLES.map((h) => <span key={h} className={`${styles.handle} ${styles[h]}`} onPointerDown={(e) => startDrag(e, item, h)} />)}
            </div>
          ))}
          {guides.x !== null && <div className={styles.guideX} style={{ left: percent(guides.x) }} />}
          {guides.y !== null && <div className={styles.guideY} style={{ top: `${guides.y * 100}%` }} />}
        </div>
      </section>

      <Inspector
        book={book}
        cover={cover}
        page={activeSlot.page}
        selected={selected ? { element: selected.element, pageId: selected.pageId } : null}
        change={change}
        editElement={editElement}
        onRemove={removeSelected}
        count={picked.length}
        cropping={Boolean(cropping)}
        onCrop={(on) => setCropId(on && selected ? selected.element.id : null)}
        onAlign={lineUp}
        onDuplicate={duplicateSelected}
        onDuplicatePage={cover ? null : duplicateThisPage}
        onPaste={canPaste ? () => paste() : null}
        onRemovePage={cover || book.pages.length < 2 ? null : () => takeOut([activeSlot.page.id])}
        onPreset={(id) => {
          const preset = PRESETS.find((p) => p.id === id)!;
          const index = typeof activeSlot.side === 'number' ? activeSlot.side : null;
          change((b) => updatePage(b, activeSlot.page.id, (p) => applyPreset(p, preset, index)));
          select([]);
        }}
      />
      </>}

      <nav className={styles.strip}>
        <button className={styles.thumb} data-current={cover && !arranging} onClick={() => show(COVER)}>
          <span>{thumbnail('back')}{thumbnail('front')}</span>
          Cover
        </button>
        {all.map((pair, i) => (
          <button key={i} className={styles.thumb} data-current={current === i && !arranging} onClick={() => show(i)}>
            <span>{thumbnail(pair[0])}{thumbnail(pair[1])}</span>
            {pair.filter((p) => p !== null).map((p) => p + 1).join('–')}
            {pair.some((p) => p !== null && book.checkPages.includes(book.pages[p].id)) && <b> • check</b>}
          </button>
        ))}
        <div className={styles.stripEnd}>
        <button onClick={addPages} disabled={arranging}>+ 2 pages</button>
        <button onClick={() => takeOut(slots.map((s) => s.page.id))} disabled={arranging || cover || book.pages.length <= slots.length}>{slots.length > 1 ? 'Remove both pages' : 'Remove this page'}</button>
        </div>
      </nav>
    </div>
  );
}
