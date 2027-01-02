'use client';

import { FONT_GROUPS, FONTS, fitToPhoto, PRESETS, spineWidth, updatePage, type Element, type FontId, type Page, type Photobook, type TextElement } from '@/lib/photobook/model';
import type { Way } from '@/lib/photobook/layout';
import TrackPicker from './TrackPicker';
import styles from './designer.module.css';

type Props = {
  book: Photobook;
  cover: boolean;
  page: Page;
  selected: { element: Element; pageId: string } | null;
  change: (edit: (book: Photobook) => Photobook, key?: string) => void;
  editElement: (pageId: string, id: string, edit: (e: Element) => Element, key?: string) => void;
  onRemove: () => void;
  count: number; // how many things are selected
  cropping: boolean;
  onCrop: (on: boolean) => void;
  onAlign: (way: Way) => void;
  onDuplicate: () => void;
  onDuplicatePage: (() => void) | null;
  onPaste: (() => void) | null;
  onRemovePage: (() => void) | null; // null where the page has to stay
  onPreset: (id: string) => void;
};

export default function Inspector({ book, cover, page, selected, change, editElement, onRemove, count, cropping, onCrop, onAlign, onDuplicate, onDuplicatePage, onPaste, onRemovePage, onPreset }: Props) {
  const element = selected?.element;
  const set = (values: Partial<Element>) => selected && editElement(selected.pageId, selected.element.id, (e) => ({ ...e, ...values }) as Element, `${selected.element.id}-${Object.keys(values)}`);

  // Layer order is the order in the page's list.
  const toEdge = (front: boolean) =>
    selected &&
    change((b) =>
      updatePage(b, selected.pageId, (p) => {
        const rest = p.elements.filter((e) => e.id !== selected.element.id);
        return { ...p, elements: front ? [...rest, selected.element] : [selected.element, ...rest] };
      }),
    );

  const fontSelect = (value: FontId, onChange: (font: FontId) => void) => (
    <select value={value} onChange={(e) => onChange(e.target.value as FontId)}>
      {FONT_GROUPS.map((group) => (
        <optgroup key={group} label={group}>
          {FONTS.filter((f) => f.group === group).map((f) => (
            <option key={f.id} value={f.id}>{f.label}</option>
          ))}
        </optgroup>
      ))}
    </select>
  );

  const slider = (label: string, value: number, min: number, max: number, step: number, onChange: (v: number) => void) => (
    <label>
      {label}
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );

  const ways: [Way, string][] = [['left', 'Left'], ['centre', 'Centre'], ['right', 'Right'], ['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']];
  const lineUp = (
    <>
      <h2>{count > 1 ? 'Line up with each other' : 'Line up with the page'}</h2>
      <div className={styles.ways}>{ways.map(([way, label]) => <button key={way} onClick={() => onAlign(way)}>{label}</button>)}</div>
      {count > 2 && (
        <>
          <h2>Space evenly</h2>
          <div className={styles.ways}><button onClick={() => onAlign('across')}>Across</button><button onClick={() => onAlign('down')}>Down</button></div>
        </>
      )}
    </>
  );

  const text = element?.type === 'text' ? (element as TextElement) : null;
  const points = (size: number) => Math.round(size * book.shape.h * 72);

  return (
    <aside className={styles.inspector}>
      {count > 1 ? (
        <>
          <h2>{count} selected</h2>
          {lineUp}
          <button onClick={onDuplicate}>Duplicate</button>
          <button onClick={onRemove}>Delete</button>
          <p>Shift-click adds or takes away. Drag any one to move them all.</p>
        </>
      ) : element ? (
        <>
          <h2>{element.type === 'text' ? 'Text' : 'Photo frame'}</h2>
          {text && (
            <>
              <textarea aria-label="Text" rows={4} value={text.text} onChange={(e) => set({ text: e.target.value })} />
              <label>Font {fontSelect(text.font, (font) => set({ font }))}</label>
              <label>
                Size (points)
                <input type="number" min={4} max={500} value={points(text.size)} onChange={(e) => Number(e.target.value) > 0 && set({ size: Number(e.target.value) / 72 / book.shape.h })} />
              </label>
              <label>Colour <input type="color" value={text.color} onChange={(e) => set({ color: e.target.value })} /></label>
              <label>
                Align
                <select value={text.align} onChange={(e) => set({ align: e.target.value as TextElement['align'] })}>
                  <option value="left">Left</option>
                  <option value="center">Centre</option>
                  <option value="right">Right</option>
                </select>
              </label>
              {slider('Line spacing', text.lineHeight, 0.9, 2.2, 0.05, (lineHeight) => set({ lineHeight }))}
              {slider('Letter spacing', text.letterSpacing, -0.05, 0.4, 0.01, (letterSpacing) => set({ letterSpacing }))}
            </>
          )}
          {element.type === 'photo' && (
            <>
              <label>
                Keep original shape
                <input
                  type="checkbox"
                  checked={Boolean(element.locked)}
                  disabled={!element.photoId}
                  onChange={(e) => {
                    const locked = e.target.checked;
                    editElement(selected!.pageId, element.id, (el) => (el.type === 'photo' ? fitToPhoto(book, { ...el, locked, ...(locked ? { zoom: 1, focusX: 0.5, focusY: 0.5 } : {}) }, true) : el));
                  }}
                />
              </label>
              {element.photoId && <button aria-pressed={cropping} onClick={() => onCrop(!cropping)}>{cropping ? 'Done cropping' : 'Crop'}</button>}
              {cropping && <p>Drag the photo inside its frame. Scroll or pinch to zoom.</p>}
              {slider('Zoom', element.zoom ?? 1, 1, 4, 0.01, (zoom) => set({ zoom }))}
              {slider('Crop: left ↔ right', element.focusX, 0, 1, 0.01, (focusX) => set({ focusX }))}
              {slider('Crop: up ↔ down', element.focusY, 0, 1, 0.01, (focusY) => set({ focusY }))}
              <button onClick={() => set({ photoId: null, locked: false, zoom: 1 })}>Empty the frame</button>
            </>
          )}
          {lineUp}
          <h2>Arrange</h2>
          <button onClick={onDuplicate}>Duplicate</button>
          <button onClick={() => toEdge(true)}>Bring to front</button>
          <button onClick={() => toEdge(false)}>Send to back</button>
          <button onClick={onRemove}>Delete</button>
          <p>Hold Option while dragging to turn snapping off. Arrow keys nudge. Shift-click selects several. Command-C, X, V and D copy, cut, paste and duplicate, also onto another page.</p>
        </>
      ) : (
        <>
          <h2>Page</h2>
          <label>
            Background
            <input type="color" value={page.background} onChange={(e) => change((b) => updatePage(b, page.id, (p) => ({ ...p, background: e.target.value })), `bg-${page.id}`)} />
          </label>
          {onPaste && <button onClick={onPaste}>Paste here</button>}
          {onDuplicatePage && <button onClick={onDuplicatePage}>Duplicate this page</button>}
          {onRemovePage && <button onClick={onRemovePage}>Remove this page</button>}
          <h2>Layout presets</h2>
          {PRESETS.filter((p) => !cover || p.id !== 'spread').map((p) => (
            <button key={p.id} onClick={() => onPreset(p.id)}>{p.label}</button>
          ))}
          {cover && (
            <>
              <h2>Music to read with</h2>
              <TrackPicker track={book.track} change={change} />
              <h2>Kind of cover</h2>
              <label>
                Cover
                <select value={book.cover ?? 'hard'} onChange={(e) => change((b) => ({ ...b, cover: e.target.value === 'soft' ? 'soft' : 'hard' }), 'cover')}>
                  <option value="hard">Hard</option>
                  <option value="soft">Soft (bends)</option>
                </select>
              </label>
              <h2>Inside covers</h2>
              <label>
                Colour
                <input type="color" value={book.insideColor ?? book.front.background} onChange={(e) => change((b) => ({ ...b, insideColor: e.target.value }), 'inside-color')} />
              </label>
              <h2>Spine ({spineWidth(book).toFixed(2)} in)</h2>
              <input aria-label="Spine text" value={book.spine.text} onChange={(e) => change((b) => ({ ...b, spine: { ...b.spine, text: e.target.value } }), 'spine-text')} />
              <label>Font {fontSelect(book.spine.font, (font) => change((b) => ({ ...b, spine: { ...b.spine, font } })))}</label>
              <label>Text colour <input type="color" value={book.spine.color} onChange={(e) => change((b) => ({ ...b, spine: { ...b.spine, color: e.target.value } }), 'spine-color')} /></label>
              <label>Spine colour <input type="color" value={book.spine.background} onChange={(e) => change((b) => ({ ...b, spine: { ...b.spine, background: e.target.value } }), 'spine-bg')} /></label>
              <p>A short book has a very thin spine.</p>
            </>
          )}
        </>
      )}
    </aside>
  );
}
