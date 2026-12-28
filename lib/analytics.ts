// What visitors do on the site, told to Google Analytics as events: the one place that knows
// which tool listens. Everything else calls track(). Another tool later means changing this file
// and components/Analytics.tsx, nothing else.
//
// Never sent: anything from the Camera, what is typed in the Terminal, the email address itself,
// or anything else that says who the visitor is.

// The events, and what each is sent with.
export type SiteEvent =
  | 'stop_reached'   // the room's camera came to rest at a place: `stop`
  | 'opened'         // something opened in the room: `what`
  | 'view_changed'   // Room view or Pages view: `view`, and `why` (chosen, no_3d, room_stopped)
  | 'light_changed'  // Day or Evening was chosen: `light`
  | 'music_started'  // a track began: `title`, and `on_arrival` when it was not chosen
  | 'card'           // on the contact card: `action` (save_contact)
  | 'email_copied'   // the address was copied (the address is not sent)
  | 'left_site'      // a link to another site was followed: `site`
  | 'room_reading';  // how the 3D room ran on this device, once a visit: see roomReading()

export type EventParams = Record<string, string | number | boolean | null | undefined>;
type Sent = Record<string, string | number>;

const ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
const DEV = process.env.NODE_ENV !== 'production';
const LONGEST = 100; // Google Analytics cuts a longer value itself

// The values as they are sent: nothing empty, words no longer than the tool keeps, yes or no
// for a switch, and numbers without a tail of decimals.
export function eventParams(params: EventParams): Sent {
  const sent: Sent = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined || value === '') continue;
    if (typeof value === 'boolean') sent[key] = value ? 'yes' : 'no';
    else if (typeof value === 'number') { if (Number.isFinite(value)) sent[key] = Math.round(value * 100) / 100; }
    else sent[key] = value.length > LONGEST ? value.slice(0, LONGEST) : value;
  }
  return sent;
}

// The site a link leaves for (without "www."), or null when it stays here: a page of this site,
// a file of its own (media.visheshvs.com), a mail address, a place on the same page.
export function siteOf(href: string, here: string): string | null {
  let url: URL, own: URL;
  try { url = new URL(href, here); own = new URL(here); } catch { return null; }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  const bare = (host: string) => host.replace(/^www\./, '');
  const there = bare(url.hostname), home = bare(own.hostname);
  if (there === home || there.endsWith('.' + home)) return null;
  return there;
}

// What opened in the room, in words that read well in a report: the computer's windows by name
// ("computer/about"), a journal entry or a photobook by its own ("journal/agency").
export function openedName(open: string, window: string | null): string {
  if (open === 'desk') return window ? 'computer/' + window : 'computer';
  return open;
}

// How the 3D room ran, as one event. Times are in milliseconds.
export type RoomReading = {
  quality: string;            // high or low
  sharpness: number;          // the sharpness it ended at (1.5 means one and a half pixels a point)
  lowered: number;            // how many times sharpness was lowered
  buildMs: number;            // how long the room took to build
  firstPictureMs: number;     // from the start of building to the first picture (0: there was none)
  frameMs: number;            // the average time for a picture in the last speed check (0: none was made)
  gaveUp: string | null;      // why the room stopped, if it did: slow, context or error
  width: number; height: number; touch: boolean;
};
export function roomReading(r: RoomReading): EventParams {
  return {
    quality: r.quality, sharpness: r.sharpness, lowered: r.lowered,
    build_ms: Math.round(r.buildMs), first_picture_ms: Math.round(r.firstPictureMs), frame_ms: Math.round(r.frameMs * 10) / 10,
    stayed_3d: r.gaveUp === null, gave_up: r.gaveUp ?? 'no',
    window: Math.round(r.width) + 'x' + Math.round(r.height), touch: r.touch,
  };
}

// Tells the tool. It never throws and never waits: the event goes onto the tool's queue after
// the tap or the scroll that caused it has been answered. `now` is for a link that is about to
// leave the page, where "after" would be too late.
// Without the tool's ID (on this Mac, or with the secret not set) nothing leaves the page. In
// development the events are kept in window.__events, to be looked at.
export function track(name: SiteEvent, params: EventParams = {}, now = false) {
  if (typeof window === 'undefined') return;
  let sent: Sent;
  try { sent = eventParams(params); } catch { return; }
  if (DEV) ((window as unknown as { __events?: unknown[] }).__events ??= []).push({ name, ...sent });
  if (!ID) return;
  const push = () => {
    try {
      const queue = (window.dataLayer ??= []);
      // The tool reads its queue as `arguments` objects, not as arrays.
      (function (..._args: unknown[]) { queue.push(arguments); })('event', name, { ...sent, send_to: ID }); // eslint-disable-line prefer-rest-params, @typescript-eslint/no-unused-vars
    } catch { /* counting must never break the page */ }
  };
  if (now) push(); else window.setTimeout(push, 0);
}
