// "Waiting to go live": everything the Designer holds that visitors do not see yet, each in one plain line.
// Things go live in two steps, which is why this list exists: Publish and Upload send files to Cloudflare,
// and the site itself changes only when the code is pushed and merged. Plain functions over plain data, so
// `npm test` can check them; lib/designerWaitingStore.ts does the reading of files and of git.
import type { Wall } from './galleryWall.ts';
import { shownOnSite, siteState, type Track } from './musicTracks.ts';
import type { Kept, Slot } from './roomPictures.ts';

// What the owner has to do next for a line to go live.
export type Step = 'publish' | 'upload' | 'push';
export const STEP_NAME: Record<Step, string> = { publish: 'Needs Publish', upload: 'Needs Upload', push: 'Needs a push' };

export type Waiting = {
  id: string;
  text: string;
  step: Step;
  href?: string;    // where the owner acts on it
  go?: string;      // that link's words
  more?: string[];  // a few lines of detail, shown folded away
};

const count = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;

type BookStatus = { slug: string; title: string; hasDraft: boolean; unpublishedChanges: boolean; site: 'live' | 'waiting-for-push' | 'removal-waiting-for-push' | 'not-on-site' };

export function bookItems(books: BookStatus[]): Waiting[] {
  return books.flatMap((b) => {
    const edit = { href: `/designer/${b.slug}`, go: 'Open the book' }, onShelf = { href: '/designer#photobooks', go: 'See it in Photobooks' };
    const items: Waiting[] = [];
    if (b.unpublishedChanges) items.push({ id: `book-draft-${b.slug}`, step: 'publish', text: `Photobook “${b.title}” has draft changes you have not published`, ...edit });
    if (b.site === 'not-on-site' && b.hasDraft) items.push({ id: `book-new-${b.slug}`, step: 'publish', text: `Photobook “${b.title}” is a draft that has never been published`, ...edit });
    if (b.site === 'waiting-for-push') items.push({ id: `book-push-${b.slug}`, step: 'push', text: `Photobook “${b.title}” is published, and shows on the site after the next push`, ...onShelf });
    if (b.site === 'removal-waiting-for-push') items.push({ id: `book-gone-${b.slug}`, step: 'push', text: `Photobook “${b.title}” is unpublished, and its page stays up until the next push`, ...onShelf });
    return items;
  });
}

export function wallItems(wall: Pick<Wall, 'frames' | 'remove'>): Waiting[] {
  const link = { href: '/designer/wall', go: 'Open the gallery wall' };
  const local = wall.frames.filter((f) => f.photo && !f.photo.up).length;
  const items: Waiting[] = [];
  if (local) items.push({ id: 'wall-upload', step: 'upload', text: `Gallery wall: ${count(local, 'photo is', 'photos are')} not uploaded yet`, ...link });
  if (wall.remove?.length) items.push({ id: 'wall-remove', step: 'upload', text: 'Gallery wall: photos you took off the wall are still online until the next upload', ...link });
  return items;
}

// A place as it is written down, whatever it holds, with its names in one order: the pictures' own builder
// may keep more about a place than its file and point, and a change to any of it is still a change.
const written = (value: unknown): string =>
  Array.isArray(value) ? `[${value.map(written).join()}]`
  : value && typeof value === 'object' ? `{${Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}:${written(v)}`).join()}}`
  : JSON.stringify(value) ?? '';
const samePoint = (a?: number[], b?: number[]) => (a?.[0] ?? 0.5) === (b?.[0] ?? 0.5) && (a?.[1] ?? 0.5) === (b?.[1] ?? 0.5);

// `kept` is what is chosen on this Mac, `shown` what was last uploaded.
export function roomItems(kept: Kept, shown: Kept, slots: Pick<Slot, 'id' | 'name'>[]): Waiting[] {
  return slots.flatMap(({ id, name }): Waiting[] => {
    const here = kept[id], there = shown[id];
    const what = here && !there ? 'has a photo that is not uploaded yet'
      : !here && there ? 'was emptied, and still shows its old photo until you upload'
      : here && there && here.file !== there.file ? 'has a new photo that is not uploaded yet'
      : here && there && !samePoint(here.at, there.at) ? 'was moved inside its frame, which is not uploaded yet'
      : here && there && written(here) !== written(there) ? 'was changed since the last upload'
      : null;
    return what ? [{ id: `room-${id}`, step: 'upload', text: `Pictures for the room: “${name}” ${what}`, href: `/designer/pictures#${id}`, go: 'Open the pictures' }] : [];
  });
}

// A recording hidden from the site is not uploaded and never waits; what counts as new or changed is what
// the music page itself says (siteState), so the two never disagree.
export function musicItems(tracks: Track[], published: Track[]): Waiting[] {
  const link = { href: '/designer/music', go: 'Open the music' };
  const shown = shownOnSite(tracks), here = new Set(shown.map((t) => t.file)), online = new Set(published.map((t) => t.file));
  const added = shown.filter((t) => siteState(t, published) === 'new'), changed = shown.filter((t) => siteState(t, published) === 'changed');
  const gone = published.filter((t) => !here.has(t.file));
  const both = shown.filter((t) => online.has(t.file)).map((t) => t.file).join('\n'), before = published.filter((t) => here.has(t.file)).map((t) => t.file).join('\n');
  const items: Waiting[] = [];
  if (added.length) items.push({ id: 'music-upload', step: 'upload', text: `Music for the studio: ${count(added.length, 'recording is', 'recordings are')} on this Mac but not uploaded`, more: added.map((t) => t.title), ...link });
  if (gone.length) items.push({ id: 'music-remove', step: 'upload', text: `Music for the studio: ${count(gone.length, 'recording you removed or hid is', 'recordings you removed or hid are')} still on the site until you upload`, more: gone.map((t) => t.title), ...link });
  if (changed.length) items.push({ id: 'music-details', step: 'upload', text: `Music for the studio: the details of ${count(changed.length, 'recording')} changed since the last upload`, more: changed.map((t) => t.title), ...link });
  else if (both !== before) items.push({ id: 'music-order', step: 'upload', text: 'Music for the studio: the order of the recordings changed since the last upload', ...link });
  return items;
}

// The content files whose change is not covered above (a photobook's own file is: see bookItems).
export const CONTENT: { file: string; text: string; href: string; go: string }[] = [
  { file: 'content/listening-log.json', text: 'Heard: your log has changes that are not live yet', href: '/designer/log', go: 'Open Heard' },
  { file: 'content/gallery-wall.json', text: 'Gallery wall: the wall has changes that are not live yet', href: '/designer/wall', go: 'Open the gallery wall' },
  { file: 'content/room-pictures.json', text: 'Pictures for the room: what you uploaded is not live yet', href: '/designer/pictures', go: 'Open the pictures' },
  { file: 'content/music-tracks.json', text: 'Music for the studio: what you uploaded is not live yet', href: '/designer/music', go: 'Open the music' },
];

// `changed` names the files that differ from what GitHub has.
export const contentItems = (changed: string[]): Waiting[] =>
  CONTENT.filter((c) => changed.includes(c.file)).map(({ file, ...rest }) => ({ id: `content-${file}`, step: 'push' as const, ...rest }));

// From `git status --porcelain`: each line is two letters, a space and a name ("R  old -> new" for a renamed file).
export function changedFiles(porcelain: string): { file: string; untracked: boolean }[] {
  return porcelain.split('\n').filter((line) => line.length > 3).map((line) => {
    const name = line.slice(3).split(' -> ').pop()!;
    return { file: name.replace(/^"|"$/g, ''), untracked: line.startsWith('??') };
  });
}
export const lines = (out: string) => out.split('\n').map((l) => l.trim()).filter(Boolean);

// Commits that GitHub's master does not have, and files changed since the last commit.
export function gitItems(ahead: string[], aheadCount: number, uncommitted: number): Waiting[] {
  const items: Waiting[] = [];
  if (aheadCount) {
    const rest = aheadCount - ahead.length;
    items.push({ id: 'git-ahead', step: 'push', text: `${count(aheadCount, 'commit is', 'commits are')} on this Mac but not on the live site’s code yet`, more: rest > 0 ? [...ahead, `and ${rest} more`] : ahead });
  }
  if (uncommitted) items.push({ id: 'git-uncommitted', step: 'push', text: `${count(uncommitted, 'file is', 'files are')} changed or new, and not committed yet` });
  return items;
}

// The files under content/ that differ from GitHub's: those git compares, and new ones it does not follow yet.
export const differing = (diffNames: string[], status: { file: string; untracked: boolean }[]) =>
  [...new Set([...diffNames, ...status.filter((s) => s.untracked && s.file.startsWith('content/')).map((s) => s.file)])];

// The order on screen: what the owner can do in the Designer first, what waits for a push after.
const ORDER: Step[] = ['publish', 'upload', 'push'];
export const inOrder = (items: Waiting[]) => ORDER.flatMap((step) => items.filter((i) => i.step === step));

export const summary = (n: number) => (n ? `${count(n, 'thing is', 'things are')} waiting to go live` : 'Nothing is waiting: everything here is live.');
