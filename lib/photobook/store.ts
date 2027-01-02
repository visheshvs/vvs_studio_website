// Server only. Drafts live in photobook-drafts/ (outside git). Published designs
// live in content/photobooks/, which is part of the public repo.
import { execFile } from 'node:child_process';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { isSlug, publicPhotoBase, publishedDesign, sameDesign, type Photobook } from './model.ts';
import { deletePublic, getPrivate, putPrivate, putPublic, r2Ready } from './r2.ts';

const DRAFTS = path.join(process.cwd(), 'photobook-drafts');
const PUBLISHED = path.join(process.cwd(), 'content', 'photobooks');

export function bookDir(slug: string): string {
  if (!isSlug(slug)) throw new Error('Bad photobook name');
  return path.join(DRAFTS, slug);
}

async function readJson(file: string): Promise<Photobook | null> {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

export const readDraft = (slug: string) => readJson(path.join(bookDir(slug), 'book.json'));

export async function listDrafts(): Promise<Photobook[]> {
  const names = await fs.readdir(DRAFTS).catch(() => [] as string[]);
  const books = await Promise.all(names.filter(isSlug).map(readDraft));
  return books.filter((b): b is Photobook => b !== null);
}

export async function listPublished(): Promise<Photobook[]> {
  const names = await fs.readdir(PUBLISHED).catch(() => [] as string[]);
  const books = await Promise.all(names.filter((n) => n.endsWith('.json')).map((n) => readJson(path.join(PUBLISHED, n))));
  return books.filter((b): b is Photobook => b !== null);
}

export type Backup = 'saved' | 'not-set-up' | 'failed';

// Writes to the Mac first, so a failed or missing backup never loses work.
export async function saveDraft(book: Photobook): Promise<Backup> {
  await writeDraft(book);
  return backUp(book);
}

async function writeDraft(book: Photobook): Promise<void> {
  const dir = bookDir(book.slug);
  await fs.mkdir(dir, { recursive: true });
  const json = JSON.stringify(book, null, 2);
  const temp = path.join(dir, `book.json.${process.pid}.tmp`);
  await fs.writeFile(temp, json);
  await fs.rename(temp, path.join(dir, 'book.json'));
}

// Copies the design and any new originals to the private bucket, and notes which version got there.
export async function backUp(book: Photobook): Promise<Backup> {
  if (!r2Ready()) return 'not-set-up';
  try {
    await backUpOriginals(book);
    await putPrivate(`photobooks/${book.slug}/book.json`, Buffer.from(JSON.stringify(book, null, 2)));
    await fs.writeFile(path.join(bookDir(book.slug), 'backed-up'), book.updatedAt);
    return 'saved';
  } catch (error) {
    console.error(error);
    return 'failed';
  }
}

export const isBackedUp = async (book: Photobook) =>
  (await fs.readFile(path.join(bookDir(book.slug), 'backed-up'), 'utf8').catch(() => '')) === book.updatedAt;

// Uploads any original that has not reached the private bucket yet.
async function backUpOriginals(book: Photobook) {
  const dir = bookDir(book.slug);
  for (const photo of book.photos) {
    const marker = path.join(dir, 'originals', `${photo.original}.backed-up`);
    if (await fs.access(marker).then(() => true, () => false)) continue;
    const data = await fs.readFile(path.join(dir, 'originals', photo.original));
    await putPrivate(`photobooks/${book.slug}/originals/${photo.original}`, data);
    await fs.writeFile(marker, '');
  }
}

export const readPublished = async (slug: string) => (isSlug(slug) ? readJson(path.join(PUBLISHED, `${slug}.json`)) : null);

// Uploads the web copies first, so the design never points at a missing photo.
export async function publish(book: Photobook): Promise<void> {
  if (!r2Ready()) throw new Error('Cloudflare is not set up in .env.local');
  const design = publishedDesign(book);
  // The private bucket also keeps exactly what went public, with the file names.
  if ((await backUp(book)) !== 'saved') throw new Error('The private backup failed, so nothing was published. Try again.');
  await putPrivate(`photobooks/${book.slug}/published.json`, Buffer.from(JSON.stringify(book, null, 2)));
  const before = await readPublished(book.slug);
  for (const photo of design.photos) {
    const data = await fs.readFile(path.join(bookDir(book.slug), 'web', `${photo.id}.jpg`));
    await putPublic(`photobooks/${book.slug}/${photo.id}.jpg`, data);
  }
  await fs.mkdir(PUBLISHED, { recursive: true });
  await fs.writeFile(path.join(PUBLISHED, `${book.slug}.json`), JSON.stringify(design, null, 2) + '\n');
  // Photos taken out of the book since last time come off the public bucket.
  const kept = new Set(design.photos.map((p) => p.id));
  for (const photo of before?.photos ?? []) {
    if (!kept.has(photo.id)) await deletePublic(`photobooks/${book.slug}/${photo.id}.jpg`);
  }
}

// Makes a published book editable on a Mac (or in a folder) that has no draft of it. The private
// backup comes first: it holds the latest draft and the originals. Without one, the published
// design and its web copies are used. Nothing is uploaded or changed online.
export async function openPublished(slug: string): Promise<Photobook | null> {
  const here = await readDraft(slug);
  if (here) return here;
  const published = await readPublished(slug);
  if (!published) return null;
  const key = `photobooks/${slug}`;
  const backup = r2Ready() ? await getPrivate(`${key}/book.json`) : null;
  const book: Photobook = backup ? JSON.parse(backup.toString('utf8')) : published;
  if (book.slug !== slug || !Array.isArray(book.pages)) throw new Error('The private backup of this photobook cannot be read');

  const { default: sharp } = await import('sharp'); // only here, so the site's build never needs it
  const dir = bookDir(slug);
  await fs.mkdir(path.join(dir, 'originals'), { recursive: true });
  await fs.mkdir(path.join(dir, 'web'), { recursive: true });
  const photos: Photobook['photos'] = [];
  for (const photo of book.photos) {
    const original = backup && photo.original ? await getPrivate(`${key}/originals/${photo.original}`) : null;
    const there = await fetch(`${publicPhotoBase(slug)}/${photo.id}.jpg`).catch(() => null);
    // A photo that was never published has no web copy online. Redrawing it drops the camera data, as in webCopy.ts.
    const web = there?.ok
      ? Buffer.from(await there.arrayBuffer())
      : original && (await sharp(original).rotate().resize(2400, 2400, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 86 }).toBuffer());
    if (!web) throw new Error('A photo of this book could not be fetched. Check the connection and try again.');
    // Without an original, the web copy stands in for it, and is marked so that it is never backed up as one.
    const file = original ? photo.original : `${photo.id}.jpg`;
    await fs.writeFile(path.join(dir, 'originals', file), original ?? web);
    await fs.writeFile(path.join(dir, 'originals', `${file}.backed-up`), '');
    await fs.writeFile(path.join(dir, 'web', `${photo.id}.jpg`), web);
    photos.push({ ...photo, original: file });
  }
  const draft = { ...book, photos };
  if (backup) await fs.writeFile(path.join(dir, 'backed-up'), draft.updatedAt);
  await writeDraft(draft); // last, so a half-fetched book never counts as a draft
  return draft;
}

export async function unpublish(slug: string): Promise<void> {
  const book = await readPublished(slug);
  if (!book) return;
  for (const photo of book.photos) await deletePublic(`photobooks/${slug}/${photo.id}.jpg`);
  await fs.rm(path.join(PUBLISHED, `${slug}.json`));
}

export type Status = {
  slug: string;
  title: string;
  draft: Photobook | null;
  published: Photobook | null;
  unpublishedChanges: boolean;
  site: 'live' | 'waiting-for-push' | 'removal-waiting-for-push' | 'not-on-site';
  backedUp: boolean;
};

// What GitHub last received is what the live site is built from.
async function onGitHub(slug: string): Promise<string | null> {
  return new Promise((resolve) =>
    execFile('git', ['show', `origin/master:content/photobooks/${slug}.json`], (error, out) => resolve(error ? null : out)),
  );
}

export async function listStatuses(): Promise<Status[]> {
  const drafts = await listDrafts();
  const published = await listPublished();
  const slugs = [...new Set([...drafts, ...published].map((b) => b.slug))].sort();
  return Promise.all(
    slugs.map(async (slug) => {
      const draft = drafts.find((b) => b.slug === slug) ?? null;
      const design = published.find((b) => b.slug === slug) ?? null;
      const remote = await onGitHub(slug);
      const site = design
        ? remote && sameDesign(JSON.parse(remote), design) ? 'live' : 'waiting-for-push'
        : remote ? 'removal-waiting-for-push' : 'not-on-site';
      return {
        slug,
        title: (draft ?? design)!.title,
        draft,
        published: design,
        unpublishedChanges: Boolean(draft && design && !sameDesign(draft, design)),
        site,
        backedUp: draft ? await isBackedUp(draft) : true,
      };
    }),
  );
}
