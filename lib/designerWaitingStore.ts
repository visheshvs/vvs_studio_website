// Server only. Reads what lib/designerWaiting.ts needs: the Designer's stores, and git. Nothing here
// writes, and git is only ever asked questions: it is never told to fetch, so "what GitHub has" is what
// this Mac last saw of it.
import { execFile } from 'node:child_process';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { bookItems, changedFiles, contentItems, differing, gitItems, inOrder, lines, musicItems, roomItems, wallItems, type Waiting } from './designerWaiting.ts';
import { readWall } from './galleryWallStore.ts';
import { readPublished as readUploadedTracks, readTracks } from './musicStore.ts';
import { listStatuses } from './photobook/store.ts';
import { SLOTS } from './roomPictures.ts';
import { readKept, readPublished as readUploadedPictures } from './roomPictureStore.ts';

// One question to git. It answers with what it printed, or null when it could not say.
// GIT_OPTIONAL_LOCKS=0 keeps `git status` from touching the index while something else uses it.
const ask = (args: string[]) => new Promise<string | null>((resolve) =>
  execFile('git', args, { env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' }, maxBuffer: 8 * 1024 * 1024 }, (error, out) => resolve(error ? null : out)));

export type Git = {
  known: boolean;       // whether this Mac knows GitHub's master at all
  seen: string | null;  // when the newest change it knows there was made
};

async function readGit(): Promise<{ git: Git; items: Waiting[] }> {
  const seen = await ask(['for-each-ref', '--format=%(committerdate:iso-strict)', 'refs/remotes/origin/master']);
  // Only the site's own files count: working notes and mockups in the folder never go live.
  const status = changedFiles((await ask(['status', '--porcelain', '--untracked-files=all'])) ?? '').filter(({ file }) => !/^(\.claude\/|mockups\/|AGENTS\.md$)/.test(file));
  if (!seen?.trim()) return { git: { known: false, seen: null }, items: gitItems([], 0, status.length) };
  const [count, subjects, diff] = await Promise.all([
    ask(['rev-list', '--count', 'origin/master..HEAD']),
    ask(['log', '--format=%s', '--max-count=8', 'origin/master..HEAD']),
    ask(['diff', '--name-only', 'origin/master', '--', 'content']),
  ]);
  return {
    git: { known: true, seen: seen.trim() },
    items: [...contentItems(differing(lines(diff ?? ''), status)), ...gitItems(lines(subjects ?? ''), Number(count) || 0, status.length)],
  };
}

// Until a first picture is chosen on this Mac there is no list of its own, and the uploaded one stands (as in getRoomPhotos).
const pictures = async () => {
  const uploaded = await readUploadedPictures();
  const chosen = await fs.access(path.join(process.cwd(), 'room-pictures', 'pictures.json')).then(() => true, () => false);
  return { kept: chosen ? await readKept() : uploaded, uploaded };
};

export async function readWaiting(): Promise<{ items: Waiting[]; git: Git }> {
  const [books, wall, room, tracks, uploadedTracks, { git, items }] = await Promise.all([listStatuses(), readWall(), pictures(), readTracks(), readUploadedTracks(), readGit()]);
  return {
    git,
    items: inOrder([
      // Without GitHub's master to compare with, no book can be said to wait for a push.
      ...bookItems(books.map((b) => ({ slug: b.slug, title: b.title, hasDraft: Boolean(b.draft), unpublishedChanges: b.unpublishedChanges, site: b.site })))
        .filter((item) => git.known || item.step !== 'push'),
      ...wallItems(wall),
      ...roomItems(room.kept, room.uploaded, SLOTS),
      ...musicItems(tracks, uploadedTracks),
      ...items,
    ]),
  };
}
