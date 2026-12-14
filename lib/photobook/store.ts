// Server only. Drafts live in photobook-drafts/ (outside git). Published designs
// will live in content/photobooks/ (publishing comes in the next stage).
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { isSlug, type Photobook } from './model.ts';
import { putPrivate, r2Ready } from './r2.ts';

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
  const dir = bookDir(book.slug);
  await fs.mkdir(dir, { recursive: true });
  const json = JSON.stringify(book, null, 2);
  const temp = path.join(dir, `book.json.${process.pid}.tmp`);
  await fs.writeFile(temp, json);
  await fs.rename(temp, path.join(dir, 'book.json'));
  if (!r2Ready()) return 'not-set-up';
  try {
    await backUpOriginals(book);
    await putPrivate(`photobooks/${book.slug}/book.json`, Buffer.from(json));
    return 'saved';
  } catch (error) {
    console.error(error);
    return 'failed';
  }
}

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
