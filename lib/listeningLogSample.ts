// Made-up releases, shown only on the Mac (`npm run dev`) while the real log is still empty, so that
// the page can be looked at. Never part of the published site. They have no covers: each shows its
// name plate, in its two colours.
import type { Kind, Log, Release } from './listeningLog.ts';

const ARTISTS = ['Mira Vale', 'Low Tide Choir', 'Okonkwo & Reyes', 'Paper Lanterns', 'Tessellate', 'Juno Harrow', 'The Night Bus', 'Salt Meridian', 'Kito', 'Brass Garden', 'Odile', 'Faraway Rooms'];
const TITLES = ['Slow Weather', 'Glass Hours', 'Nine Rivers', 'Soft Machines', 'Tangerine Static', 'Borrowed Light', 'Small Hours Radio', 'Copper Sun', 'Waves for No One', 'Paper Moons', 'The Long Yes', 'Underwater Sunday', 'Field of Antennas', 'Saffron', 'Night Swimmers', 'Hollow Bells', 'Kind Engines', 'Ultramarine', 'A Year Indoors', 'Morning Signal', 'Velvet Arithmetic', 'Low Sun', 'Distant Kitchens', 'Good Ghosts'];
const GENRES = ['Ambient', 'House', 'Jazz', 'Indie', 'R&B and Soul', 'Electronic', 'Folk', 'Hip-hop'];
const KINDS: Kind[] = ['album', 'album', 'ep', 'album', 'single', 'album'];
const THOUGHTS = ['The second half is where it opens up. I keep going back to the closing track.', 'Short, and nothing wasted. Best heard in one sitting.', 'A grower. The first listen did little for me, the fifth did a lot.', ''];
const hsl = (h: number, s: number, l: number) => {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100), f = (n: number) => { const k = (n + h / 30) % 12; return Math.round(255 * (l / 100 - a * Math.max(Math.min(k - 3, 9 - k, 1), -1))).toString(16).padStart(2, '0'); };
  return `#${f(0)}${f(8)}${f(4)}`;
};

const releases: Release[] = TITLES.map((title, i) => {
  const year = i < 14 ? 2026 : 2025, month = 12 - Math.floor((i < 14 ? i : i - 14) / 2), day = 28 - ((i * 5) % 27);
  const rating = Math.round((5.6 + ((i * 37) % 43) / 10) * 10) / 10, h = (i * 47) % 360;
  return {
    id: `sample-${i}`, title, artist: ARTISTS[(i * 5) % ARTISTS.length], kind: KINDS[i % KINDS.length], genres: i % 4 === 1 ? [GENRES[(i * 3) % GENRES.length], GENRES[(i * 3 + 5) % GENRES.length]] : [GENRES[(i * 3) % GENRES.length]], year, rating,
    ...(rating >= 9 ? { heart: true } : {}), rated: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    ...(THOUGHTS[i % 4] ? { thoughts: THOUGHTS[i % 4] } : {}), colors: [hsl(h, 55, 46), hsl((h + 40 + (i % 5) * 35) % 360, 60, 30)] as [string, string],
    links: { bandcamp: 'https://bandcamp.com', spotify: 'https://open.spotify.com' },
  };
});
export const SAMPLE: Log = { releases, tops: { 2026: { albums: ['sample-11', 'sample-9', 'sample-2', 'sample-7', 'sample-0'], singles: ['sample-4', 'sample-10'] } } };
