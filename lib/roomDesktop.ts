// The desktop on the 3D room's monitor, as one table of places. The room paints it into the
// screen's picture (scene/room.js) and the page draws its own, real desktop from the same
// table when the visitor opens the computer, so both hold the same things in the same order.
// Every number is a fraction of the screen: u across from the left edge, v down from the top.
// `size` is the height of an icon's picture as a fraction of the screen's height; the screen
// is 16 wide and 9 tall, so the same picture is size * 9 / 16 of its width.

export type AppKind = 'profile' | 'resume' | 'folder' | 'bin' | 'journal' | 'photobooks' | 'music' | 'films' | 'substack' | 'mail' | 'terminal' | 'camera';
export type DesktopApp = { id: string; label: string; kind: AppKind };
export type DesktopIcon = DesktopApp & { u: number; v: number; size: number };
export type DesktopLayout = {
  menuBar: number;
  dock: { u0: number; u1: number; v0: number; v1: number };
  icons: DesktopIcon[];
  apps: DesktopApp[]; // the dock's small icons, left to right; the bin stands apart at the end
};
export type IconBox = { name: string; u0: number; u1: number; v0: number; v1: number };

export const SCREEN_ASPECT = 16 / 9;

// How far below an icon's middle its name is written, and how tall the name is, both as
// multiples of the icon's size. (The names are large: they are read from across the room.)
export const ICON_LABEL = { drop: 0.76, height: 0.4 };

// The icons run down the left edge: About, the resume, Projects, the music, the bin.
export const DESKTOP: DesktopLayout = {
  menuBar: 0.062,
  dock: { u0: 0.2, u1: 0.84, v0: 0.858, v1: 0.968 },
  icons: [
    { id: 'about', label: 'About', kind: 'profile', u: 0.105, v: 0.136, size: 0.115 },
    { id: 'resume', label: 'Resume', kind: 'resume', u: 0.105, v: 0.318, size: 0.115 },
    { id: 'projects', label: 'Projects', kind: 'folder', u: 0.105, v: 0.5, size: 0.115 },
    { id: 'music', label: 'Music', kind: 'folder', u: 0.105, v: 0.682, size: 0.115 },
    { id: 'bin', label: 'Bin', kind: 'bin', u: 0.105, v: 0.864, size: 0.115 },
  ],
  apps: [
    { id: 'about', label: 'About', kind: 'profile' },
    { id: 'projects', label: 'Projects', kind: 'folder' },
    { id: 'journal', label: 'Journal', kind: 'journal' },
    { id: 'photobooks', label: 'Photobooks', kind: 'photobooks' },
    { id: 'now-playing', label: 'Now Playing', kind: 'music' },
    { id: 'moving-images', label: 'Moving Images', kind: 'films' },
    { id: 'terminal', label: 'Terminal', kind: 'terminal' },
    { id: 'camera', label: 'Camera', kind: 'camera' },
    { id: 'substack', label: 'Substack', kind: 'substack' },
    { id: 'mail', label: 'Mail', kind: 'mail' },
    { id: 'bin', label: 'Bin', kind: 'bin' },
  ],
};

// The part of the screen an icon and its name cover, for telling which icon a click landed on.
export function iconBox(icon: DesktopIcon): IconBox {
  const halfWide = (icon.size / SCREEN_ASPECT) * 0.76; // wider than the picture: the name can be
  return {
    name: icon.id,
    u0: icon.u - halfWide, u1: icon.u + halfWide,
    v0: icon.v - icon.size * 0.56,
    v1: icon.v + icon.size * (ICON_LABEL.drop + ICON_LABEL.height / 2 + 0.04),
  };
}

// Where each of the dock's small icons stands, evenly spaced, and the thin line that sets the
// last one (the bin) apart. `size` is a share of the screen's height, as for the icons.
export function dockPlaces(layout: DesktopLayout): { apps: (DesktopApp & { u: number; v: number; size: number })[]; divider: number } {
  const { dock, apps } = layout;
  const size = (dock.v1 - dock.v0) * 0.74, v = (dock.v0 + dock.v1) / 2;
  const pad = 0.012, gap = 0.4;                          // gap: the divider's room, as a share of one place
  const step = (dock.u1 - dock.u0 - pad * 2) / (apps.length + gap);
  const u = (i: number) => dock.u0 + pad + step * (i + 0.5 + (i === apps.length - 1 ? gap : 0));
  return { apps: apps.map((app, i) => ({ ...app, u: u(i), v, size })), divider: dock.u0 + pad + step * (apps.length - 1 + gap / 2) };
}
