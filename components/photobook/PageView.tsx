import type { CSSProperties } from 'react';
import { FONTS, visibleElements, type Element, type Page, type Photo, type Photobook, type Spine } from '@/lib/photobook/model';

// `photoBase` is the folder the web copies are served from.
type Art = { photos: Photo[]; photoBase: string };

export const fontCss = (id: string) => FONTS.find((f) => f.id === id)?.css ?? FONTS[0].css;

export function ElementView({ element: e, photos, photoBase, designing }: { element: Element; designing?: boolean } & Art) {
  const box: CSSProperties = {
    position: 'absolute',
    left: `${e.x * 100}%`,
    top: `${e.y * 100}%`,
    width: `${e.w * 100}%`,
    height: `${e.h * 100}%`,
    overflow: 'hidden',
  };
  if (e.type === 'text') {
    return (
      <div
        style={{
          ...box,
          fontFamily: fontCss(e.font),
          fontSize: `${e.size * 100}cqh`,
          color: e.color,
          textAlign: e.align,
          lineHeight: e.lineHeight,
          letterSpacing: `${e.letterSpacing}em`,
          whiteSpace: 'pre-wrap',
          overflowWrap: 'break-word',
        }}
      >
        {e.text}
      </div>
    );
  }
  const photo = photos.find((p) => p.id === e.photoId);
  if (!photo) return designing ? <div style={{ ...box, background: '#d6d3d1' }} /> : null;
  return (
    <div style={box}>
      <img
        src={`${photoBase}/${photo.id}.jpg`}
        alt=""
        draggable={false}
        style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: `${e.focusX * 100}% ${e.focusY * 100}%`, ...(e.zoom && e.zoom > 1 ? { transform: `scale(${e.zoom})`, transformOrigin: `${e.focusX * 100}% ${e.focusY * 100}%` } : {}) }}
      />
    </div>
  );
}

export type Side = 'front' | 'back' | 'inside' | number | null; // a number is an interior page

// One page, filling its parent. Text sizes follow the page height.
export function PageView({ book, side, photoBase, designing }: { book: Photobook; side: Side; photoBase: string; designing?: boolean }) {
  let page: Page | null = null;
  let elements: Element[] = [];
  if (side === 'inside') {
    page = { id: 'inside', background: book.insideColor ?? book.front.background, elements: [] };
  } else if (side === 'front' || side === 'back') {
    page = book[side];
    elements = page.elements;
  } else if (typeof side === 'number' && book.pages[side]) {
    page = book.pages[side];
    elements = visibleElements(book.pages, side);
  }
  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden', containerType: 'size', background: page?.background ?? '#e7e5e4' }}>
      {elements.map((e) => (
        <ElementView key={e.id} element={e} photos={book.photos} photoBase={photoBase} designing={designing} />
      ))}
    </div>
  );
}

export function SpineView({ spine }: { spine: Spine }) {
  return (
    <div style={{ width: '100%', height: '100%', background: spine.background, color: spine.color, fontFamily: fontCss(spine.font), containerType: 'size', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <span style={{ writingMode: 'vertical-rl', fontSize: '62cqw', whiteSpace: 'nowrap', lineHeight: 1 }}>{spine.text}</span>
    </div>
  );
}
