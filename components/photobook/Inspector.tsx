'use client';

import { FONTS, PRESETS, spineWidth, updatePage, type Element, type FontId, type Page, type Photobook, type TextElement } from '@/lib/photobook/model';
import styles from './designer.module.css';

type Props = {
  book: Photobook;
  cover: boolean;
  page: Page;
  selected: { element: Element; pageId: string } | null;
  change: (edit: (book: Photobook) => Photobook, key?: string) => void;
  editElement: (pageId: string, id: string, edit: (e: Element) => Element, key?: string) => void;
  onRemove: () => void;
  onPreset: (id: string) => void;
};

export default function Inspector({ book, cover, page, selected, change, editElement, onRemove, onPreset }: Props) {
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
      {FONTS.map((f) => (
        <option key={f.id} value={f.id}>{f.label}</option>
      ))}
    </select>
  );

  const slider = (label: string, value: number, min: number, max: number, step: number, onChange: (v: number) => void) => (
    <label>
      {label}
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );

  const text = element?.type === 'text' ? (element as TextElement) : null;
  const points = (size: number) => Math.round(size * book.shape.h * 72);

  return (
    <aside className={styles.inspector}>
      {element ? (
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
              {slider('Crop: left ↔ right', element.focusX, 0, 1, 0.01, (focusX) => set({ focusX }))}
              {slider('Crop: up ↔ down', element.focusY, 0, 1, 0.01, (focusY) => set({ focusY }))}
              <button onClick={() => set({ photoId: null })}>Empty the frame</button>
            </>
          )}
          <button onClick={() => toEdge(true)}>Bring to front</button>
          <button onClick={() => toEdge(false)}>Send to back</button>
          <button onClick={onRemove}>Delete</button>
          <p>Hold Option while dragging to turn snapping off. Arrow keys nudge.</p>
        </>
      ) : (
        <>
          <h2>Page</h2>
          <label>
            Background
            <input type="color" value={page.background} onChange={(e) => change((b) => updatePage(b, page.id, (p) => ({ ...p, background: e.target.value })), `bg-${page.id}`)} />
          </label>
          <h2>Layout presets</h2>
          {PRESETS.filter((p) => !cover || p.id !== 'spread').map((p) => (
            <button key={p.id} onClick={() => onPreset(p.id)}>{p.label}</button>
          ))}
          {cover && (
            <>
              <h2>Kind of cover</h2>
              <label>
                Cover
                <select value={book.cover ?? 'hard'} onChange={(e) => change((b) => ({ ...b, cover: e.target.value === 'soft' ? 'soft' : 'hard' }), 'cover')}>
                  <option value="hard">Hard: stiff boards</option>
                  <option value="soft">Soft: bends like the pages</option>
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
