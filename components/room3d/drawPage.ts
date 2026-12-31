// Draws a piece of the page to a canvas, so that it can be printed on a sheet of paper that bends
// (paperTurn.ts). It knows what the notebook has on it and nothing more: plain colours, the dot
// grid, a highlighter's stroke, lines, bullets, taped pictures and words. Every word is drawn where the
// browser has put it, so the sheet and the page it stands for look the same.

type Box = { x: number; y: number; w: number; h: number };
const seen = (colour: string) => colour !== 'transparent' && !/, 0\)$|\/ 0\)$/.test(colour);

export function drawPage(root: HTMLElement, ratio: number): HTMLCanvasElement {
  const width = root.offsetWidth, height = root.offsetHeight, base = root.getBoundingClientRect(), k = base.width / width || 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * ratio)); canvas.height = Math.max(1, Math.round(height * ratio));
  const c = canvas.getContext('2d')!;
  c.scale(ratio, ratio);
  const place = (r: DOMRect): Box => ({ x: (r.left - base.left) / k, y: (r.top - base.top) / k, w: r.width / k, h: r.height / k });

  function dots(box: Box, em: number) {
    const tile = document.createElement('canvas'), step = 1.05 * em, size = Math.max(2, Math.round(step * ratio));
    tile.width = tile.height = size;
    const t = tile.getContext('2d')!;
    t.fillStyle = 'rgba(29, 36, 64, 0.16)';
    t.beginPath(); t.arc(size / 2, size / 2, 0.8 * ratio, 0, 7); t.fill();
    const pattern = c.createPattern(tile, 'repeat');
    if (!pattern) return;
    c.save();
    c.beginPath(); c.rect(box.x, box.y, box.w, box.h); c.clip();
    c.translate(box.x, box.y); c.scale(step / size, step / size);
    c.fillStyle = pattern;
    c.fillRect(0, 0, (box.w * size) / step, (box.h * size) / step);
    c.restore();
  }

  // One line of words at a time: words are gathered while they stay on the same line.
  function words(node: Text, style: CSSStyleDeclaration, underline: boolean) {
    const range = document.createRange(), lines: { box: Box; text: string }[] = [];
    for (const found of node.data.matchAll(/\S+/g)) {
      const from = found.index, to = from + found[0].length;
      range.setStart(node, from); range.setEnd(node, to);
      const rects = [...range.getClientRects()].filter((r) => r.width > 0);
      // A word broken over two lines goes letter by letter.
      const pieces = rects.length > 1 ? [...found[0]].reduce<[number, number][]>((all, letter) => { const at = all.length ? all[all.length - 1][1] : from; return [...all, [at, at + letter.length]]; }, []) : [[from, to] as [number, number]];
      for (const [a, b] of pieces) {
        range.setStart(node, a); range.setEnd(node, b);
        const box = place(range.getBoundingClientRect()), line = lines[lines.length - 1];
        if (line && Math.abs(line.box.y - box.y) < 2 && box.x >= line.box.x + line.box.w - 1 && box.x - line.box.x - line.box.w < box.h) {
          line.text += (a === from && pieces[0][0] === a ? ' ' : '') + node.data.slice(a, b);
          line.box.w = box.x + box.w - line.box.x;
        } else lines.push({ box, text: node.data.slice(a, b) });
      }
    }
    if (!lines.length) return;
    c.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    c.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
    c.fillStyle = style.color;
    c.textBaseline = 'alphabetic';
    const m = c.measureText('x'), up = m.fontBoundingBoxAscent, down = m.fontBoundingBoxDescent;
    for (const { box, text } of lines) {
      const y = box.y + (box.h - up - down) / 2 + up;
      c.fillText(text, box.x, y, box.w + 2);
      if (underline) c.fillRect(box.x, y + 0.18 * parseFloat(style.fontSize), box.w, 1);
    }
  }

  // A picture held by tape. It lies a little askew, so it is drawn round its middle.
  function taped(el: HTMLElement, style: CSSStyleDeclaration) {
    const box = place(el.getBoundingClientRect()), w = el.offsetWidth, h = el.offsetHeight, turn = new DOMMatrix(style.transform), em = parseFloat(style.fontSize);
    c.save();
    c.translate(box.x + box.w / 2, box.y + box.h / 2);
    c.rotate(Math.atan2(turn.b, turn.a));
    c.translate(-w / 2, -h / 2);
    c.shadowColor = 'rgba(29, 36, 64, 0.25)'; c.shadowBlur = 12 * ratio; c.shadowOffsetY = 5 * ratio;
    c.fillStyle = style.backgroundColor; c.fillRect(0, 0, w, h);
    c.shadowColor = 'transparent';
    for (const img of el.querySelectorAll('img')) if (img.complete && img.naturalWidth) c.drawImage(img, img.offsetLeft, img.offsetTop, img.offsetWidth, img.offsetHeight);
    c.globalAlpha = 0.88; c.fillStyle = getComputedStyle(el, '::before').backgroundColor; c.fillRect(w / 2 - 3 * em, -0.8 * em, 6 * em, 1.6 * em);
    c.restore();
  }

  function walk(el: HTMLElement, underlined: boolean) {
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.clipPath !== 'none') return;
    const box = place(el.getBoundingClientRect()), em = parseFloat(style.fontSize), faint = Number(style.opacity);
    c.save();
    if (faint < 1) c.globalAlpha *= faint;
    if (style.transform !== 'none' && Math.abs(new DOMMatrix(style.transform).b) > 1e-4) { taped(el, style); c.restore(); return; }
    if (seen(style.backgroundColor)) {
      c.fillStyle = style.backgroundColor;
      c.beginPath(); c.roundRect(box.x, box.y, box.w, box.h, Math.min(parseFloat(style.borderTopLeftRadius) || 0, box.h / 2, box.w / 2)); c.fill();
    }
    if (style.backgroundImage.includes('radial-gradient')) dots(box, em);
    else if (style.backgroundImage.includes('linear-gradient')) { c.fillStyle = `rgb(${style.getPropertyValue('--pen')} / 0.62)`; c.fillRect(box.x, box.y + 0.14 * box.h, box.w, 0.76 * box.h); }
    // The shade in the fold: on the right edge of the left page and the left edge of the right one.
    const fold = style.boxShadow.includes('inset') && /\) (-?)\d/.exec(style.boxShadow);
    if (fold) {
      const atRight = fold[1] === '-', edge = atRight ? box.x + box.w : box.x, deep = (atRight ? -2 : 2) * em, shade = c.createLinearGradient(edge, 0, edge + deep, 0);
      for (const [at, dark] of [[0, 0.2], [0.1, 0.17], [0.3, 0.111], [0.5, 0.064], [0.7, 0.031], [1, 0]]) shade.addColorStop(at, `rgba(29, 36, 64, ${dark})`);
      c.fillStyle = shade; c.fillRect(Math.min(edge, edge + deep), box.y, Math.abs(deep), box.h);
    }
    if (parseFloat(style.borderBottomWidth) > 0) {
      c.strokeStyle = style.borderBottomColor; c.lineWidth = 1; c.setLineDash(style.borderBottomStyle === 'dashed' ? [3, 3] : []);
      c.beginPath(); c.moveTo(box.x, box.y + box.h - 0.5); c.lineTo(box.x + box.w, box.y + box.h - 0.5); c.stroke();
    }
    if (el instanceof HTMLImageElement) { if (el.complete && el.naturalWidth) c.drawImage(el, box.x, box.y, box.w, box.h); }
    else if (el.matches('iframe, video, audio')) { c.fillStyle = 'rgba(29, 36, 64, 0.12)'; c.fillRect(box.x, box.y, box.w, box.h); }
    if (style.display === 'list-item' && style.listStyleType !== 'none') {
      const first = el.getClientRects()[0], line = parseFloat(style.lineHeight) || 1.5 * em, at = first ? place(first) : box;
      c.fillStyle = style.color;
      if (el.parentElement?.tagName === 'OL') {
        c.font = `${style.fontSize} ${style.fontFamily}`; c.textAlign = 'right';
        c.fillText([...el.parentElement.children].indexOf(el) + 1 + '.', at.x - 0.4 * em, at.y + line / 2 + 0.34 * em);
        c.textAlign = 'left';
      } else { c.beginPath(); c.arc(at.x - 0.75 * em, at.y + line / 2 + 0.04 * em, 0.17 * em, 0, 7); c.fill(); }
    }
    if (style.overflowX !== 'visible') { c.beginPath(); c.rect(box.x, box.y, box.w, box.h); c.clip(); }
    const under = underlined || style.textDecorationLine.includes('underline');
    for (const child of el.childNodes) {
      if (child instanceof Text) words(child, style, under);
      else if (child instanceof HTMLElement) walk(child, under);
    }
    c.restore();
  }
  walk(root, false);
  return canvas;
}

// One half of an open spread, on a canvas of its own.
export function halfOf(spread: HTMLCanvasElement, right: boolean): HTMLCanvasElement {
  const canvas = document.createElement('canvas'), w = Math.floor(spread.width / 2);
  canvas.width = w; canvas.height = spread.height;
  canvas.getContext('2d')!.drawImage(spread, right ? spread.width - w : 0, 0, w, spread.height, 0, 0, w, spread.height);
  return canvas;
}
