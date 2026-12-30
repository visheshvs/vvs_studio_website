// Is a release in Heard already? Asked before anything is added, by hand or from a playlist.
import { appleId, type Kind, type Release } from './listeningLog.ts';

const MARK = /\s+-\s+(Single|EP)$/i;
const EDITION = /\s*[([][^)\]]*\b(deluxe|edition|expanded|bonus|remaster(ed)?|anniversary|extended|complete|special|reissue)\b[^)\]]*[)\]]/gi;
const GUESTS = /\s*[([]\s*(feat\.?|featuring|with|ft\.?)\s[^)\]]*[)\]]/gi;
// A release's title without what marks an edition of it ("(Deluxe)", "(10th Anniversary Edition)").
export const baseTitle = (title: string) => title.replace(MARK, '').replace(EDITION, '').replace(/\s+-\s+(deluxe|expanded|remaster(ed)?)\b.*$/i, '').trim() || title.trim();

// The same without its guests either.
export const plainTitle = (title: string) => baseTitle(title.replace(GUESTS, ''));

// A name as it is compared: letters and numbers of any script, or the signs themselves when it has none.
export const key = (text: string | undefined) => {
  const name = (text ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  return name.replace(/&/g, 'and').replace(/[^\p{L}\p{N}]+/gu, '') || name;
};
const address = (url: string | undefined) => (url ?? '').trim().split(/[?#]/)[0].replace(/\/+$/, '');

export type Asked = { id?: string; artist?: string; title?: string; kind?: Kind; links?: Release['links'] };

// The release in the log that this one would repeat, or null. The same store link is the same release.
// So is the same first artist and title, whatever the edition; but a single and an album that share a
// name are two releases. A release is never its own repeat, so it can be changed.
export function alreadyThere(asked: Asked, releases: Release[]): Release | null {
  const artist = key(asked.artist), title = key(plainTitle(asked.title ?? ''));
  const apple = appleId(asked.links?.apple ?? '');
  return releases.find((r) => {
    if (asked.id && r.id === asked.id) return false;
    if (apple && appleId(r.links.apple ?? '') === apple) return true;
    if ((['spotify', 'bandcamp'] as const).some((p) => address(asked.links?.[p]) && address(asked.links?.[p]) === address(r.links[p]))) return true;
    return Boolean(artist && title) && key(r.artist) === artist && key(plainTitle(r.title)) === title && (r.kind === 'single') === (asked.kind === 'single');
  }) ?? null;
}
