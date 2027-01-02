// Server only, and only on this Mac. Takes the still pictures of the 3D room again: the ones the site
// shows for the first moment, before the room runs, and in the Pages view (public/images/room). They are
// photographs of the room as it was, so a newly published book, a changed wall or a new picture in the
// room is missing from them until they are retaken. This opens the room in Google Chrome without a
// window, once for each picture, and saves what it draws.
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { drew, stillShots, type StillShot } from './roomStillShots.ts';

const FOLDER = path.join(process.cwd(), 'public', 'images', 'room');
const BROWSERS = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
];
const SETTLE = 12000;  // how long the room is given to load its photos and draw, in milliseconds
const AT_ONCE = 4;     // pictures taken at the same time
const PATIENCE = 60000; // the longest one picture may take before the run gives up

export type StillsState = {
  running: boolean;
  done: number; of: number;       // how far the run is
  finished: string | null;        // when the last run ended
  error: string | null;           // why the last run saved nothing, in words for the owner
};
const state: StillsState & { again: string | null } = { running: false, done: 0, of: stillShots.length, finished: null, error: null, again: null };
export const stillsState = (): StillsState => ({ running: state.running, done: state.done, of: state.of, finished: state.finished, error: state.error });

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const exists = (file: string) => fs.access(file).then(() => true, () => false);

// One picture: its own Chrome, so that each page is in front and draws at full speed.
async function take(browser: string, origin: string, shot: StillShot): Promise<Buffer> {
  const home = await fs.mkdtemp(path.join(os.tmpdir(), 'room-still-'));
  let gaveUp: (error: Error) => void = () => {};
  const given = new Promise<never>((_, reject) => { gaveUp = reject; });
  given.catch(() => {});
  const timer = setTimeout(() => gaveUp(new Error('The browser took too long')), PATIENCE);
  const chrome = spawn(browser, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${home}`, '--hide-scrollbars', '--mute-audio', '--use-angle=metal', '--enable-gpu', 'about:blank'], { stdio: 'ignore' });
  chrome.on('error', () => gaveUp(new Error('The browser did not start')));
  let socket: WebSocket | undefined;
  const work = async () => {
    let port = '';
    for (let i = 0; i < 80 && !port; i++) { await wait(250); port = (await fs.readFile(path.join(home, 'DevToolsActivePort'), 'utf8').catch(() => '')).split('\n')[0]; }
    if (!port) throw new Error('The browser did not start');
    const pages = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()) as { type: string; webSocketDebuggerUrl: string }[];
    socket = new WebSocket(pages.find((p) => p.type === 'page')!.webSocketDebuggerUrl);
    const open = socket;
    await new Promise((resolve, reject) => { open.onopen = resolve; open.onerror = () => reject(new Error('The browser did not answer')); });
    open.onclose = () => gaveUp(new Error('The browser stopped'));
    let sent = 0;
    const waiting = new Map<number, (result: { data?: string }) => void>();
    open.onmessage = (message) => { const data = JSON.parse(String(message.data)); waiting.get(data.id)?.(data.result ?? {}); waiting.delete(data.id); };
    const ask = (method: string, params: object = {}) => new Promise<{ data?: string }>((resolve) => { waiting.set(++sent, resolve); open.send(JSON.stringify({ id: sent, method, params })); });
    await ask('Page.enable');
    await ask('Emulation.setDeviceMetricsOverride', { width: shot.width, height: shot.height, deviceScaleFactor: 1, mobile: false });
    await ask('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: shot.light === 'evening' ? 'dark' : 'light' }] });
    await ask('Page.navigate', { url: origin + shot.address });
    await wait(SETTLE);
    // The development server's own badge sits in a corner of every page: it is not part of the room.
    await ask('Runtime.evaluate', { expression: "document.querySelectorAll('nextjs-portal').forEach((e) => e.remove())" });
    await wait(300);
    const { data } = await ask('Page.captureScreenshot', { format: 'png' });
    if (!data) throw new Error('The browser gave no picture');
    return Buffer.from(data, 'base64');
  };
  try {
    // Whatever happens to the browser, this ends: with the picture, or with the reason there is none.
    return await Promise.race([work(), given]);
  } finally {
    clearTimeout(timer);
    if (socket) { socket.onclose = null; try { socket.close(); } catch { /* it was never open */ } }
    chrome.kill();
    await wait(200);
    await fs.rm(home, { recursive: true, force: true }).catch(() => {});
  }
}

async function run(origin: string) {
  let browser = '';
  for (const candidate of BROWSERS) if (!browser && await exists(candidate)) browser = candidate;
  if (!browser) throw new Error('Google Chrome is needed to take the pictures, and it is not in the Applications folder');
  const { default: sharp } = await import('sharp');
  const taken = new Map<string, Buffer>();
  const queue = [...stillShots];
  const worker = async () => {
    for (let shot = queue.shift(); shot; shot = queue.shift()) {
     try {
      const picture = sharp(await take(browser, origin, shot));
      // A page that did not draw is one flat colour. Such a picture must never replace a good one.
      const { channels } = await picture.stats();
      if (!drew(channels.map((c) => c.stdev))) throw new Error(`The room did not draw for ${shot.file}, so the pictures were left as they were`);
      taken.set(shot.file, await picture.jpeg({ quality: 80, mozjpeg: true }).toBuffer());
      state.done = taken.size;
     } catch (error) { queue.length = 0; throw error; } // one failed: the others stop after the picture they are on
    }
  };
  const ended = await Promise.allSettled(Array.from({ length: AT_ONCE }, worker)); // every worker has stopped before the run ends
  const failed = ended.find((e) => e.status === 'rejected');
  if (failed) throw failed.reason;
  // Only when every one of them came out are the old ones replaced, so the set always matches.
  const fresh = [...taken.keys()].map((file) => path.join(FOLDER, file + '.new'));
  try {
    for (const [file, bytes] of taken) await fs.writeFile(path.join(FOLDER, file + '.new'), bytes);
    for (const file of taken.keys()) await fs.rename(path.join(FOLDER, file + '.new'), path.join(FOLDER, file));
  } finally {
    await Promise.all(fresh.map((file) => fs.rm(file, { force: true }))); // none is left after a good run
  }
}

// Starts a run and returns at once. While one runs, a second ask is remembered and run afterwards, since
// what was published in between is not in the pictures being taken.
export function retakeStills(origin: string): StillsState {
  if (state.running) { state.again = origin; return stillsState(); }
  Object.assign(state, { running: true, done: 0, error: null });
  run(origin).then(() => { state.error = null; }, (error) => { console.error(error); state.error = error instanceof Error ? error.message : 'Something went wrong'; })
    .finally(() => {
      state.running = false; state.finished = new Date().toISOString();
      const next = state.again; state.again = null;
      if (next) retakeStills(next);
    });
  return stillsState();
}

// The address this server answers at. The port is the server's own where it is known, not the request's,
// so that no request can point the browser at another program on this Mac.
export const originOf = (request: Request) => `http://localhost:${process.env.PORT || (request.headers.get('host') ?? '').split(':')[1] || 3000}`;
