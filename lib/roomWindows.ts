// The windows on the 3D room's full-window desktop, as plain data: where each is, how big, and
// which is in front. No page code here, so `npm test` can check it. components/room3d/Desk.tsx
// draws them.

export type WinId = 'about' | 'resume' | 'projects' | 'music' | 'now-playing' | 'journal' | 'photobooks' | 'moving-images' | 'bin' | 'terminal' | 'camera';
// Their names, in the order of the desktop's Window menu.
export const WIN_NAMES: Record<WinId, string> = { about: 'About', resume: 'Resume', projects: 'Projects', journal: 'Journal', photobooks: 'Photobooks', music: 'Music', 'now-playing': 'Now Playing', 'moving-images': 'Moving Images', terminal: 'Terminal', camera: 'Camera', bin: 'Bin' };
export const isWin = (id: string): id is WinId => Object.hasOwn(WIN_NAMES, id);
export type Win = { id: WinId; x: number; y: number; w: number; h: number; state: 'open' | 'minimized' | 'maximized'; want: Box };
// `want` is the place and size it was given; the rest is what fits in the browser window now.
type Box = { x: number; y: number; w: number; h: number };
export type Wins = Win[]; // the last one is in front
// The browser window, and how much of it the menu bar (top) and the dock (bottom) take.
export type Area = { w: number; h: number; top: number; bottom: number };

export const WINDOW = {
  size: { about: [860, 640], resume: [900, 720], projects: [860, 640], music: [860, 640], 'now-playing': [760, 640], journal: [900, 620], photobooks: [940, 640], 'moving-images': [980, 680], bin: [440, 330], terminal: [640, 420], camera: [720, 560] } as Record<WinId, [number, number]>,
  share: [0.72, 0.78],  // the most of the free space a new window takes, across and down
  step: 34,             // each new window opens this much further right and down than the last
  grip: 90,             // at least this much of a title bar stays inside, so it can be caught again
  titleBar: 40,         // its height
  small: 700,           // under this width there is no room for loose windows: each fills the space
};

const clamp = (x: number, a: number, b: number) => Math.min(Math.max(a, b), Math.max(a, x));
const room = (area: Area) => ({ w: area.w, h: Math.max(120, area.h - area.top - area.bottom) });

// Puts a window as near to where it is wanted as the space allows: its title bar can be reached
// and it is no bigger than the space. So a small browser window made large again gives it back.
function fit(win: Win, area: Area): Win {
  const free = room(area);
  const { want } = win, w = Math.min(want.w, free.w), h = Math.min(want.h, free.h);
  return {
    ...win, w, h,
    x: Math.round(clamp(want.x, WINDOW.grip - w, area.w - WINDOW.grip)),
    y: Math.round(clamp(want.y, area.top, area.top + free.h - WINDOW.titleBar)),
  };
}

export function openWin(all: Wins, id: WinId, area: Area): Wins {
  if (all.some((win) => win.id === id)) return focusWin(all, id);
  const free = room(area), [w0, h0] = WINDOW.size[id];
  const w = Math.round(Math.min(w0, free.w * WINDOW.share[0])), h = Math.round(Math.min(h0, free.h * WINDOW.share[1]));
  const step = WINDOW.step * all.length;
  const x = (area.w - w) / 2 - WINDOW.step + step, y = area.top + (free.h - h) * 0.32 + step;
  return [...all, fit({ id, x, y, w, h, state: 'open', want: { x, y, w, h } }, area)];
}

export const closeWin = (all: Wins, id: WinId): Wins => all.filter((win) => win.id !== id);

// Minimised, it lies under the others, so the next one is in front.
export function minimizeWin(all: Wins, id: WinId): Wins {
  const win = all.find((w) => w.id === id);
  return win ? [{ ...win, state: 'minimized' }, ...closeWin(all, id)] : all;
}

// A maximised window keeps its place and size, so it goes back to them.
export const toggleMax = (all: Wins, id: WinId): Wins =>
  focusWin(all, id).map((win) => (win.id === id ? { ...win, state: all.find((w) => w.id === id)!.state === 'maximized' ? 'open' : 'maximized' } : win));

// To the front, and out of the dock if it was there.
export function focusWin(all: Wins, id: WinId): Wins {
  const win = all.find((w) => w.id === id);
  if (!win) return all;
  return [...closeWin(all, id), win.state === 'minimized' ? { ...win, state: 'open' } : win];
}

export const moveWin = (all: Wins, id: WinId, x: number, y: number, area: Area): Wins =>
  all.map((win) => {
    if (win.id !== id) return win;
    const moved = fit({ ...win, want: { ...win.want, x, y } }, area);
    return { ...moved, want: { ...win.want, x: moved.x, y: moved.y } };
  });

export const fitWins = (all: Wins, area: Area): Wins => all.map((win) => fit(win, area));

export function frontWin(all: Wins): WinId | null {
  const last = all[all.length - 1];
  return last && last.state !== 'minimized' ? last.id : null;
}
