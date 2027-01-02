// The track that goes with a photobook: from a pasted link to the other site's own small player.
import type { Track } from './model.ts';

export type Wanted = { service: Track['service']; page: string; player?: string; title?: string };

// What a pasted link (or a pasted piece of embed code) points to. Null when it is none of the three.
export function readLink(pasted: string): Wanted | null {
  const text = pasted.trim().replace(/&amp;/g, '&');
  const address = text.startsWith('<') ? text.match(/src="([^"]+)"/)?.[1] : text;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//.test(address ?? '') ? address! : `https://${address}`);
  } catch {
    return null;
  }
  const { hostname: host, pathname: path } = url;
  if (host === 'bandcamp.com' && path.startsWith('/EmbeddedPlayer/')) {
    const id = path.match(/\/(track|album)=(\d+)/g)?.pop()?.slice(1).split('=');
    const page = text.match(/href="(https:\/\/[a-z0-9-]+\.bandcamp\.com\/[^"]+)"/)?.[1];
    const title = text.match(/<a [^>]*>([^<]+)<\/a>/)?.[1].trim();
    return id && page ? { service: 'bandcamp', page, title, player: bandcampPlayer(id[0], id[1]) } : null;
  }
  if (host.endsWith('.bandcamp.com') && /^\/(track|album)\/[^/]+/.test(path)) return { service: 'bandcamp', page: `https://${host}${path}` };
  if (host === 'w.soundcloud.com') {
    const inner = url.searchParams.get('url');
    return inner && /^https:\/\/(api\.)?soundcloud\.com\//.test(inner) ? { service: 'soundcloud', page: inner, player: soundcloudPlayer(inner) } : null;
  }
  if (/^((www|m|on)\.)?soundcloud\.com$/.test(host) && path.length > 1) return { service: 'soundcloud', page: `https://${host.replace(/^(www|m)\./, '')}${path}` };
  const spotify = host === 'open.spotify.com' && path.match(/\/(track|album|playlist)\/([A-Za-z0-9]+)/);
  if (spotify) return { service: 'spotify', page: `https://open.spotify.com/${spotify[1]}/${spotify[2]}`, player: `https://open.spotify.com/embed/${spotify[1]}/${spotify[2]}` };
  return null;
}

export const bandcampPlayer = (kind: string, id: string) => `https://bandcamp.com/EmbeddedPlayer/${kind}=${id}/size=small/bgcol=15171c/linkcol=f4f4f1/transparent=true/`;
export const soundcloudPlayer = (link: string) => `https://w.soundcloud.com/player/?url=${encodeURIComponent(link)}&color=%23999999&auto_play=true&hide_related=true&show_comments=false&show_reposts=false&show_teaser=false&visual=false`;

// The Bandcamp page says what it holds in its head.
export function bandcampId(html: string): { kind: string; id: string; title: string } | null {
  const plain = (text: string) => text.replace(/&quot;/g, '"').replace(/&#0?39;|&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const meta = (name: string) => plain(html.match(new RegExp(`<meta (?:name|property)="${name}"\\s+content="([^"]*)"`))?.[1] ?? '');
  const found = meta('bc-page-properties').match(/"item_type":"([ta])".*?"item_id":(\d+)/);
  return found ? { kind: found[1] === 't' ? 'track' : 'album', id: found[2], title: meta('og:title').replace(', by ', ' by ') } : null;
}

export const SERVICES: Record<Track['service'], { name: string; height: number; starts: string }> = {
  bandcamp: { name: 'Bandcamp', height: 42, starts: 'https://bandcamp.com/EmbeddedPlayer/' },
  soundcloud: { name: 'SoundCloud', height: 20, starts: 'https://w.soundcloud.com/player/?' },
  spotify: { name: 'Spotify', height: 80, starts: 'https://open.spotify.com/embed/' },
};

// A Bandcamp player saved with a book before the players were small is shown small too.
export const smallPlayer = (track: Track) => (track.service === 'bandcamp' ? track.player.replace('/size=large/', '/size=small/').replace('/artwork=small/', '/') : track.player);

// Only the three services' own players are ever put on a page.
export const canPlay = (track: Track | undefined): track is Track => Boolean(track && SERVICES[track.service] && track.player.startsWith(SERVICES[track.service].starts) && /^https:\/\//.test(track.link));
