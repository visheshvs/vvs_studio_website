import { refuseOutsiders } from '@/lib/photobook/guard';
import type { Track } from '@/lib/photobook/model';
import { bandcampId, bandcampPlayer, readLink, soundcloudPlayer } from '@/lib/photobook/track';

const ask = (url: string) => fetch(url, { signal: AbortSignal.timeout(12000), headers: { 'user-agent': 'Mozilla/5.0 (Macintosh) photobook-designer' } });
const no = (why: string, status = 400) => new Response(why, { status });

// Looks a pasted link up at the site it points to: its name, and the address of its player.
export async function POST(request: Request) {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  const { link } = await request.json();
  const wanted = typeof link === 'string' ? readLink(link) : null;
  if (!wanted) return no('Paste a link to a track or album on Bandcamp, SoundCloud or Spotify');
  try {
    let found: Track;
    if (wanted.service === 'bandcamp') {
      // The embed code says it all. A plain link has to be looked up, and Bandcamp often shows a program
      // a page that asks for a person instead. Then it takes the code, which a person copies there.
      const res = wanted.player ? null : await ask(wanted.page);
      if (res?.status === 404) return no('Bandcamp did not know that track', 404);
      const item = res?.ok ? bandcampId(await res.text()) : null;
      if (!wanted.player && !item) return no('Bandcamp does not answer a plain link here. On the track’s page, press Share / Embed, then Embed this track, choose any style, and paste the code it gives you.', 404);
      found = { service: 'bandcamp', title: wanted.title ?? item?.title ?? 'A track', link: wanted.page, player: wanted.player ?? bandcampPlayer(item!.kind, item!.id) };
    } else {
      const at = wanted.service === 'soundcloud' ? 'https://soundcloud.com/oembed?format=json&url=' : 'https://open.spotify.com/oembed?url=';
      const res = await ask(at + encodeURIComponent(wanted.page));
      if (!res.ok) return no(wanted.service === 'soundcloud' ? 'SoundCloud did not know that track, or its owner does not let it play on other sites' : 'Spotify did not know that track', 404);
      const card = await res.json();
      // SoundCloud's own code holds the lasting address, also behind a short on.soundcloud.com link.
      const lasting = wanted.service === 'soundcloud' ? String(card.html).match(/[?&]url=([^&"]+)/)?.[1] : null;
      found = { service: wanted.service, title: String(card.title ?? 'A track'), link: wanted.page, player: lasting ? soundcloudPlayer(decodeURIComponent(lasting)) : wanted.player ?? soundcloudPlayer(wanted.page) };
    }
    return Response.json(found);
  } catch {
    return no('That site did not answer. Try again in a moment.', 502);
  }
}
