// What can be open in the 3D room, and the address of each. An open thing has an id; its address
// is the part after the # sign. Plain functions, so `npm test` can check them.
import { hashForSection, sectionForHash, sectionsAtStop, stopIndex } from './roomRoute.ts';

// desk                    the computer, filling the window (however many windows are open on it)
// journal                 the notebook with its list, journal/<slug> one entry in it
// shelf                   the photobooks close up, photobooks/<slug> one of them open
// photobooks/none         the "Coming Soon" card, while there is no book
// music/<name>            a page over the room: all (the Music page), now-playing (the turntable), dj-sets, or any post
// photos/<id>             one frame on the gallery wall, close up; photos/none the card while no photo hangs there
// films                   the projector's picture, filling the window
export type OpenId = string;
export type DeskWindow = 'about' | 'projects';
export type CloseLook = 'screen' | 'journal' | 'shelf' | 'projection' | 'frame';
export type OpenInfo = {
  stop: number;               // the stop it belongs to
  kind: 'close' | 'panel';    // close: the camera moves in. panel: it lies over the picture
  look: CloseLook | null;     // which close look the camera takes; null leaves it where it is
  parent: OpenId | null;      // what Back returns to: null is the stop
};

const NO_BOOKS = 'photobooks/none', NO_PHOTOS = 'photos/none';
const KNOWN: Record<OpenId, OpenInfo> = {
  desk: { stop: 1, kind: 'close', look: 'screen', parent: null },
  journal: { stop: 2, kind: 'close', look: 'journal', parent: null },
  shelf: { stop: 3, kind: 'close', look: 'shelf', parent: null },
  [NO_BOOKS]: { stop: 3, kind: 'panel', look: null, parent: null },
  [NO_PHOTOS]: { stop: 5, kind: 'panel', look: null, parent: null },
  films: { stop: 6, kind: 'close', look: 'projection', parent: null },
};
const SLUG = /^(journal|photobooks|music|photos)\/([a-z0-9][a-z0-9-]*)$/;

export function openInfo(id: OpenId): OpenInfo | null {
  if (Object.hasOwn(KNOWN, id)) return KNOWN[id];
  const section = SLUG.exec(id)?.[1];
  if (section === 'journal') return { stop: 2, kind: 'close', look: 'journal', parent: 'journal' };
  if (section === 'photobooks') return { stop: 3, kind: 'panel', look: null, parent: 'shelf' };
  if (section === 'music') return { stop: 4, kind: 'panel', look: null, parent: null };
  if (section === 'photos') return { stop: 5, kind: 'close', look: 'frame', parent: null };
  return null;
}

// The thing in the room that opens it, where a stop has more than one: the one the keyboard goes
// back to when it closes. (These are the ids of the room's targets.)
export function targetOf(id: OpenId | undefined): 'deck' | 'turntable' | 'musicBooks' | null {
  if (!id?.startsWith('music/')) return null;
  return id === 'music/dj-sets' ? 'deck' : id === 'music/now-playing' ? 'turntable' : 'musicBooks';
}

// Everything that has to be open for this to be open, the outermost first. Each is one step for
// Back. A music page opened from the Music page goes back to that list.
export function openChain(id: OpenId, now: OpenId[] = []): OpenId[] {
  const info = openInfo(id);
  if (!info) return [];
  if (now.length === 1 && now[0] === 'music/all' && id.startsWith('music/') && id !== 'music/all') return ['music/all', id];
  return info.parent ? [...openChain(info.parent), id] : [id];
}

// The close look the camera takes for what is open: the innermost one that has a look.
export function lookOf(chain: OpenId[]): CloseLook | null {
  for (let i = chain.length - 1; i >= 0; i--) { const look = openInfo(chain[i])?.look; if (look) return look; }
  return null;
}

// The address of a stop, or of something open at it. Nothing at the wide view. The computer's
// address follows the window in front.
export function hashOf(stop: number, open: OpenId | null, window: DeskWindow | null = null): string {
  if (open === 'desk') return window ? window + '/open' : 'about/desk';
  if (open === 'journal') return 'journal/open';
  if (open === 'shelf') return 'photobooks/shelf';
  if (open === 'films') return 'moving-images/screen';
  if (open) return open;
  const section = sectionsAtStop(stop)[0];
  return section ? hashForSection(section) : '';
}

// What an address asks for. One that names nothing is the wide view.
export function parseHash(hash: string): { stop: number; open: OpenId | null; window?: DeskWindow } {
  const [name, rest] = hash.replace(/^#/, '').toLowerCase().split('/', 2);
  const section = sectionForHash(name);
  if (!section) return { stop: 0, open: null };
  const stop = stopIndex(section.stop);
  if (!rest) return { stop, open: null };
  if (name === 'about' && rest === 'desk') return { stop, open: 'desk' };
  if ((name === 'about' || name === 'projects') && rest === 'open') return { stop, open: 'desk', window: name };
  if (name === 'journal' && rest === 'open') return { stop, open: 'journal' };
  if (name === 'photobooks' && rest === 'shelf') return { stop, open: 'shelf' };
  if (name === 'moving-images' && rest === 'screen') return { stop, open: 'films' };
  if (rest !== 'open' && openInfo(name + '/' + rest)) return { stop, open: name + '/' + rest };
  return { stop, open: null };
}
