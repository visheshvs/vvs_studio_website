// The studio's published records, for the parts of the site that run only in the browser. (Pages made
// on the server ask lib/musicStore.ts, which on this Mac also knows what is not published yet.)
import kept from '@/content/music-tracks.json';
import { PUBLIC_MUSIC, type Playable, type Track } from './musicTracks';

export const records: Playable[] = (kept as Track[]).map((t) => ({ ...t, src: `${PUBLIC_MUSIC}/${t.file}`, artSrc: t.art && `${PUBLIC_MUSIC}/${t.art}` }));
