'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type DragEvent, type PointerEvent as ReactPointerEvent } from 'react';
import {
  applyPreset, changeShape, newPage, newPhoto, newText, PRESETS, snap, spineWidth, spreads, updatePage,
  type Element, type Page, type Photo, type Photobook,
} from '@/lib/photobook/model';
import { ElementView, PageView, SpineView, type Side } from './PageView';
import Inspector from './Inspector';
import PrintExport from './PrintExport';
import PublishButtons from './PublishButtons';
import ShapePicker from './ShapePicker';
import { useDraft } from './useDraft';
import { webCopy } from './webCopy';
import styles from './designer.module.css';

const COVER = -1;
const MARGIN = 0.06;
const PHOTO = 'application/x-photo-id';
const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const;
const SAVE_TEXT = {
  idle: '',
  saving: 'Saving…',
  saved: 'Saved and backed up',
  'not-set-up': 'Saved on this Mac (backup not set up)',
  failed: 'Saved on this Mac, but the backup failed',
  offline: 'NOT SAVED: is the site still running?',
};

export default function Designer({ initial, publishedAt }: { initial: Photobook; publishedAt: string | null }) {
  const { book, change, undo, canUndo, save } = useDraft(initial);
  const [view, setView] = useState(COVER);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string>(initial.front.id);
  const [guides, setGuides] = useState<{ x: number | null; y: number | null }>({ x: null, y: null });
  const [busy, setBusy] = useState('');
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
  const selected = items.find((i) => i.element.id === selectedId);
  const activeSlot = slots.find((s) => s.page.id === (selected?.pageId ?? activeId)) ?? slots[slots.length - 1];

  const editElement = (pageId: string, id: string, edit: (e: Element) => Element, key = '') =>
    change((b) => updatePage(b, pageId, (p) => ({ ...p, elements: p.elements.map((e) => (e.id === id ? edit(e) : e)) })), key);

  const addElement = (element: Element, pageId = activeSlot.page.id) => {
    change((b) => updatePage(b, pageId, (p) => ({ ...p, elements: [...p.elements, element] })));
    setSelectedId(element.id);
  };

  const removeSelected = () => {
    if (!selected) return;
    change((b) => updatePage(b, selected.pageId, (p) => ({ ...p, elements: p.elements.filter((e) => e.id !== selectedId) })));
    setSelectedId(null);
  };

  const show = (next: number) => {
    setView(next);
    setSelectedId(null);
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

  const placePhoto = (photo: Photo) => {
    if (selected?.element.type === 'photo') editElement(selected.pageId, selected.element.id, (e) => ({ ...e, photoId: photo.id }) as Element);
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
    setSelectedId(element.id);
    setActiveId(pageId);

    const box = canvas.current!.getBoundingClientRect();
    const pageWidth = box.width / units;
    const tolerance = { x: 7 / pageWidth, y: 7 / box.height };
    const start = { x: element.x + offset, y: element.y, w: element.w, h: element.h };
    const others = items.filter((i) => i.element.id !== element.id);
    const targetsX = [
      ...slots.flatMap((s) => [0, MARGIN, 0.5, 1 - MARGIN, 1].map((v) => v + s.offset)),
      ...others.flatMap((i) => [i.element.x + i.offset, i.element.x + i.offset + i.element.w]),
    ];
    const targetsY = [0, MARGIN, 0.5, 1 - MARGIN, 1, ...others.flatMap((i) => [i.element.y, i.element.y + i.element.h])];
    const step = `drag-${element.id}-${Date.now()}`;
    let latest = start;
    let moved = false;

    const move = (e: PointerEvent) => {
      const dx = (e.clientX - event.clientX) / pageWidth;
      const dy = (e.clientY - event.clientY) / box.height;
      if (!moved && Math.hypot(e.clientX - event.clientX, e.clientY - event.clientY) < 3) return;
      moved = true;
      const guide = { x: null as number | null, y: null as number | null };
      const stick = (value: number, offsets: number[], axis: 'x' | 'y') => {
        if (e.altKey) return value;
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
      latest = { x, y, w, h };
      setGuides(guide);
      editElement(pageId, element.id, (el) => ({ ...el, x: x - offset, y, w, h }), step);
    };

    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      setGuides({ x: null, y: null });
      // Hand the element to whichever page now holds its middle.
      const middle = latest.x + latest.w / 2;
      const home = slots.find((s) => middle > s.offset && middle < s.offset + 1);
      if (!moved || !home || home.page.id === pageId) return;
      change((b) => {
        const found = [b.front, b.back, ...b.pages].find((p) => p.id === pageId)?.elements.find((el) => el.id === element.id);
        if (!found) return b;
        const removed = updatePage(b, pageId, (p) => ({ ...p, elements: p.elements.filter((el) => el.id !== element.id) }));
        return updatePage(removed, home.page.id, (p) => ({ ...p, elements: [...p.elements, { ...found, x: latest.x - home.offset }] }));
      }, step);
      setActiveId(home.page.id);
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  function drop(event: DragEvent, item?: (typeof items)[number]) {
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer.files.length) return void upload([...event.dataTransfer.files]);
    const photo = book.photos.find((p) => p.id === event.dataTransfer.getData(PHOTO));
    if (!photo) return;
    if (item?.element.type === 'photo') return editElement(item.pageId, item.element.id, (e) => ({ ...e, photoId: photo.id }) as Element);
    const at = (event.clientX - canvas.current!.getBoundingClientRect().left) / (canvas.current!.getBoundingClientRect().width / units);
    const target = slots.find((s) => at >= s.offset && at <= s.offset + 1) ?? activeSlot;
    addElement(frameFor(photo), target.page.id);
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement).closest('input, textarea, select')) return;
      if ((event.metaKey || event.ctrlKey) && event.key === 'z') {
        event.preventDefault();
        return undo();
      }
      if (!selected) return;
      if (event.key === 'Backspace' || event.key === 'Delete') return removeSelected();
      if (event.key === 'Escape') return setSelectedId(null);
      const step = event.shiftKey ? 0.02 : 0.002;
      const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
      if (!by) return;
      event.preventDefault();
      editElement(selected.pageId, selected.element.id, (e) => ({ ...e, x: e.x + by[0], y: e.y + by[1] }), `nudge-${selectedId}`);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const addPages = () => {
    const at = cover ? book.pages.length : Math.max(...all[current].map((i) => (i === null ? -1 : i))) + 1;
    change((b) => ({ ...b, pages: [...b.pages.slice(0, at), newPage(), newPage(), ...b.pages.slice(at)] }));
  };

  const removePages = () => {
    const ids = slots.map((s) => s.page.id);
    if (cover || book.pages.length - ids.length < 1) return;
    if (items.length && !window.confirm('Remove these pages and what is on them? Undo can bring them back.')) return;
    change((b) => ({ ...b, pages: b.pages.filter((p) => !ids.includes(p.id)) }));
    setSelectedId(null);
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
        <button onClick={() => addElement(newText())}>Add text</button>
        <button onClick={() => addElement(newPhoto({ x: 0.2, y: 0.2, w: 0.6, h: 0.6 }))}>Add frame</button>
        <span className={styles.save} data-bad={save === 'offline' || save === 'failed'}>{SAVE_TEXT[save]}</span>
        <Link href={`/photobooks/${book.slug}`} target="_blank">Preview ↗</Link>
        <PrintExport book={book} />
        <PublishButtons book={book} initial={publishedAt} />
      </header>

      <aside className={styles.tray}>
        <label className={styles.upload}>
          Add photos
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            hidden
            onChange={(e) => {
              upload([...(e.target.files ?? [])]);
              e.target.value = '';
            }}
          />
        </label>
        <p>{busy || 'Or drop files anywhere. Click or drag a photo to place it.'}</p>
        {book.photos.map((photo) => (
          <button key={photo.id} title={photo.name} draggable onDragStart={(e) => e.dataTransfer.setData(PHOTO, photo.id)} onClick={() => placePhoto(photo)}>
            <img src={`${photoBase}/${photo.id}.jpg`} alt={photo.name} draggable={false} />
          </button>
        ))}
      </aside>

      <section className={styles.work} onPointerDown={() => setSelectedId(null)}>
        <div ref={canvas} className={styles.canvas} style={{ aspectRatio: ratio, width: `min(92cqw, ${ratio * 92}cqh)` }}>
          {/* Backgrounds first, then every element drawn exactly once, so a moving photo can never show twice. */}
          {slots.map((slot) => (
            <div
              key={slot.page.id}
              style={{ position: 'absolute', top: 0, bottom: 0, left: percent(slot.offset), width: percent(1), background: slot.page.background }}
              onPointerDown={() => setActiveId(slot.page.id)}
            >
              {activeSlot.page.id === slot.page.id && !selected && <div className={styles.active} />}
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
              data-selected={item.element.id === selectedId}
              style={{ left: percent(item.element.x + item.offset), top: `${item.element.y * 100}%`, width: percent(item.element.w), height: `${item.element.h * 100}%` }}
              onPointerDown={(e) => startDrag(e, item)}
              onDrop={(e) => drop(e, item)}
            >
              {item.element.id === selectedId &&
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
        onPreset={(id) => {
          const preset = PRESETS.find((p) => p.id === id)!;
          const index = typeof activeSlot.side === 'number' ? activeSlot.side : null;
          change((b) => updatePage(b, activeSlot.page.id, (p) => applyPreset(p, preset, index)));
          setSelectedId(null);
        }}
      />

      <nav className={styles.strip}>
        <button className={styles.thumb} data-current={cover} onClick={() => show(COVER)}>
          <span>{thumbnail('back')}{thumbnail('front')}</span>
          Cover
        </button>
        {all.map((pair, i) => (
          <button key={i} className={styles.thumb} data-current={current === i} onClick={() => show(i)}>
            <span>{thumbnail(pair[0])}{thumbnail(pair[1])}</span>
            {pair.filter((p) => p !== null).map((p) => p + 1).join('–')}
            {pair.some((p) => p !== null && book.checkPages.includes(book.pages[p].id)) && <b> • check</b>}
          </button>
        ))}
        <button onClick={addPages}>+ 2 pages</button>
        <button onClick={removePages} disabled={cover || book.pages.length <= slots.length}>Remove these pages</button>
      </nav>
    </div>
  );
}
