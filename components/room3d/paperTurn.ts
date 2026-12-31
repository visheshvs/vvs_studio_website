// Turns the notebook's pages as real paper, with the same engine as the photobooks (LeafThrough, in
// vendor/leafthrough). The notebook's pages are live text, so for the time of a turn they are drawn on
// two sheets that lie exactly over them; before and after it, the real pages are there.
import * as THREE from 'three';
import { LeafThrough } from '@/vendor/leafthrough/LeafThrough';
import type { LeafThroughOptions } from '@/vendor/leafthrough/options';
import { playTurn } from '@/lib/playPage';

export type PaperTurn = {
  // `from` and `to`: the two pages of a spread, or the one page there is room for. `begins` is called
  // when the paper lies over the page, and the promise ends when it has landed; hide() takes it away.
  turn: (from: HTMLCanvasElement[], to: HTMLCanvasElement[], forward: boolean) => Promise<void>;
  hide: () => void;
  dispose: () => void;
};

const frames = (n: number) => new Promise<void>((done) => { const step = () => (n-- > 0 ? requestAnimationFrame(step) : done()); step(); setTimeout(done, 400); });

export function createPaperTurn(host: HTMLElement, paper: string): PaperTurn {
  let magazine: LeafThrough | null = null, shape = '', landed = () => {}, down = () => {}, falling = Promise.resolve(), printed: THREE.Texture[] = [], gone = false;
  host.style.visibility = 'hidden';

  const print = (canvas: HTMLCanvasElement) => {
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace; texture.premultiplyAlpha = true; texture.anisotropy = 8;
    return texture;
  };
  const blank = () => { const canvas = document.createElement('canvas'); canvas.width = canvas.height = 4; const c = canvas.getContext('2d')!; c.fillStyle = paper; c.fillRect(0, 0, 4, 4); return canvas; };

  return {
    async turn(from, to, forward) {
      await falling; // the sheet before may still be on its way down
      if (gone) return;
      const single = from.length === 1, w = host.parentElement!.offsetWidth, h = host.parentElement!.offsetHeight;
      const aspect = single ? h / w : h / (w / 2);
      // One page at a time the engine wants room round the page: its own box, with the page's width as 1.
      if (single) { const tall = (2.4 * aspect / 1.377) * w; Object.assign(host.style, { left: -0.34 * w + 'px', width: 1.56 * w + 'px', top: (h - tall) / 2 + 'px', height: tall + 'px' }); }
      else Object.assign(host.style, { left: '0', top: '0', width: '100%', height: '100%' });
      const before = printed, [a, b] = forward ? [from, to] : [to, from];
      printed = (single ? [...a, ...b] : [blank(), ...a, ...b, blank()]).map(print);
      const start = single ? (forward ? 0 : 1) : forward ? 1 : 3;
      const options: LeafThroughOptions = {
        pages: printed, layout: single ? 'single' : 'spread', pageAspect: Math.round(aspect * 1000) / 1000, loop: false, startPage: start, label: 'A page turning',
        paper: { backColor: paper, grainStrength: 0.05, showThrough: single ? 0.12 : 0.05, inkGloss: 0.1, wrinkles: 0.35, bulge: 0.35, metalness: 0, shine: 0 },
        lighting: { ambient: { sky: '#ffffff', ground: '#dcdcdc', intensity: 2.1 }, floorShadow: 0.25, shadowMapSize: 1024 },
        interaction: { drag: false, click: false, hold: false, hover: false, keyboard: false },
        motion: { speed: single ? 1.2 : 0.9, cornerTilt: 24, drift: false, returnFrom: 0.48 }, maxPixelRatio: 2,
        onTurn: (detail) => { playTurn(detail); if (detail.phase === 'end') { down(); landed(); } else if (single && forward) setTimeout(landed, 700 * detail.seconds); },
        // (On a phone the sheet leaves to the side, so the page under it is free before the sheet is down.)
      };
      const now = options.layout + ':' + options.pageAspect;
      if (!magazine) {
        await new Promise<void>((ready) => { magazine = new LeafThrough(host, { ...options, onReady: ready }); setTimeout(ready, 1500); });
        if (magazine!.plain) throw new Error('This browser has no 3D');
      } else {
        if (now !== shape) magazine.update(options);
        else magazine.update({ pages: printed, onTurn: options.onTurn });
        magazine.goTo(start);
      }
      shape = now;
      await frames(2);
      before.forEach((texture) => texture.dispose());
      if (gone) return;
      host.style.visibility = 'visible'; host.style.opacity = '1';
      falling = new Promise((done) => { down = done; setTimeout(done, 3000); });
      await new Promise<void>((done) => {
        landed = done;
        setTimeout(done, 3000); // in a hidden tab nothing moves, and nobody is kept waiting
        if (!(forward ? magazine!.next() : magazine!.prev())) { down(); done(); }
      });
    },
    hide() { host.style.opacity = '0'; host.style.visibility = 'hidden'; }, // (it fades: journal.module.css)
    dispose() { gone = true; down(); landed(); magazine?.dispose(); magazine = null; printed.forEach((texture) => texture.dispose()); printed = []; },
  };
}
