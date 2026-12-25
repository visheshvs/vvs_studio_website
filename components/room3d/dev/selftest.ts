// test=1 (development only): a short script that does what a visitor would (scrolls, presses
// keys, clicks the monitor, the dock and the minimize button, turns the wheel with a window
// open, drags a finger, steps into the journal and goes Back) through the page's own
// listeners, and logs what the page did. It is a checking tool: the page works without it.
import * as THREE from 'three';
import type { DevApi } from '../engine';

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
type Say = (ok: boolean, what: string) => void;

export async function run(api: DevApi) {
  const { camera, room, canvas, elements } = api;
  let passed = 0, failed = 0;
  const say: Say = (ok, what) => { if (ok) passed++; else failed++; console.log('test ' + (ok ? 'ok  ' : 'FAIL') + ' ' + what + ' | ' + JSON.stringify(api.state())); };
  const key = (k: string) => window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  const near = (a: number, b: number, by = 0.004) => Math.abs(a - b) < by;
  const atView = (index: number) => {
    const wide = api.views[index];
    const view = api.state().tall && wide.portrait ? wide.portrait : wide;
    return camera.position.distanceTo(new THREE.Vector3(...view.position)) < 0.01;
  };
  // Where a spot of the monitor's screen is on the page.
  const onPage = (u: number, v: number) => {
    const q = new THREE.Vector3(...room.handles.screen.point(u, v)).project(camera);
    const box = canvas.getBoundingClientRect();
    return { x: box.left + (q.x + 1) / 2 * box.width, y: box.top + (1 - q.y) / 2 * box.height };
  };
  const clickScreen = (u: number, v: number) => { const p = onPage(u, v); canvas.dispatchEvent(new MouseEvent('click', { clientX: p.x, clientY: p.y, bubbles: true })); };
  const { win, fader, journal, dock } = elements;
  const back = document.getElementById('room-back')!;
  const minimize = document.getElementById('room-minimize')!;
  const dockLink = (id: string) => dock.querySelector<HTMLElement>('[data-section="' + id + '"]')!;
  const spotLink = (id: string) => document.getElementById('room-spot-' + id)!;
  const spotOf = (id: string) => spotLink(id).parentElement!;
  const liveLine = document.querySelector('[aria-live="polite"]')!;

  await wait(600);
  say(api.state().p === 0 && atView(0), 'starts at the top, at the wide view');
  if (api.calm()) return runCalm({ api, say, key, atView, done: () => console.log('test done (less motion): ' + passed + ' ok, ' + failed + ' failed') });

  // 0. The page's own links.
  const links = [...dock.querySelectorAll<HTMLAnchorElement>('a[href]')];
  say(links.length === 6 && links.every((a) => a.tabIndex === 0 && a.getClientRects().length > 0), 'the dock has six real links the Tab key reaches: ' + links.map((a) => a.getAttribute('href')).join(' '));
  say(new Set(['computer', 'notebook', 'shelf', 'turntable', 'projector'].map((id) => spotLink(id).getAttribute('href'))).size === 5, 'every object has its own link');

  // 1. Scrolling the page moves the camera, and scrolling back retraces it.
  // (The camera has a top speed, so a leg and a half takes it about two seconds.)
  window.scrollTo(0, api.yOf(0.3));
  await wait(2800);
  const there = camera.position.clone();
  say(near(api.state().p, 0.3), 'scrolled to 0.3: the camera followed');
  // On the way between two stops no note shows, and a link behind the camera cannot be used.
  const hiddenOnes = ['computer', 'notebook', 'shelf', 'turntable', 'projector'].filter((id) => spotOf(id).dataset.seen !== 'true');
  const tried = hiddenOnes.map((id) => { spotLink(id).focus(); return document.activeElement === spotLink(id); });
  say(document.querySelectorAll('[data-stop][data-on="true"]').length === 0 && hiddenOnes.length > 0 && tried.every((took) => !took), 'between two stops: no note, and the ' + hiddenOnes.length + ' hidden links (' + hiddenOnes.join(', ') + ') cannot take the keyboard');
  window.scrollTo(0, api.yOf(0.4));
  await wait(1500);
  say(near(api.state().p, 0.4) && atView(2), 'scrolled to 0.4: at the notebook view');
  say(spotOf('notebook').dataset.on === 'true' && location.hash === '#journal', 'arrived: the notebook\'s note shows and the address says ' + location.hash);
  window.scrollTo(0, api.yOf(0.3));
  await wait(1500);
  say(camera.position.distanceTo(there) < 0.002, 'scrolled back to 0.3: the same place as before');

  // 2. Keys.
  // One leg away or less the camera glides; further than that the picture cross-fades.
  let spoken = 0;
  const listener = new MutationObserver(() => { spoken++; });
  listener.observe(liveLine, { childList: true, characterData: true, subtree: true });
  key('3');
  await wait(300);
  const moving = api.state();
  await wait(2600);
  say(moving.tweening && moving.p > 0.3 && moving.p < 0.4 && near(api.state().p, 0.4) && atView(2), 'key 3 from close by: glided to the notebook (was on its way after 0.3 s: ' + moving.p + ')');
  await wait(300);
  listener.disconnect();
  say(spoken === 1 && /^Journal: /.test(liveLine.textContent || ''), 'a screen reader heard the arrival once (' + spoken + '): "' + liveLine.textContent + '"');
  say(document.activeElement === spotLink('notebook'), 'key 3 put the keyboard on the notebook\'s link');
  let covered = false, between = 0;
  const watchJump = setInterval(() => { if (fader.style.opacity === '1') covered = true; const q = api.state().p; if (q > 0.45 && q < 0.95) between++; }, 8);
  key('6'); await wait(900);
  clearInterval(watchJump);
  say(api.state().p === 1 && atView(5) && covered && between === 0 && back.dataset.on === 'true', 'key 6 from three legs away: cross-faded straight to the projector (no place in between shown), "back to the room" is showing');
  let fastest = 0, lastP = api.state().p;
  const watchSpeed = setInterval(() => { const q = api.state().p; fastest = Math.max(fastest, Math.abs(q - lastP)); lastP = q; }, 50);
  key('5'); await wait(3600);
  clearInterval(watchSpeed);
  say(near(api.state().p, 0.8) && atView(4) && fastest < 0.9 / 5 * 0.05 * 1.6, 'key 5 from one leg away: glided to the turntable, never faster than the top speed (fastest step ' + fastest.toFixed(4) + ' of p in 50 ms)');
  window.scrollTo(0, api.yOf(0)); await wait(700);
  say(api.state().p === 0 && atView(0), 'the page thrown to the top (as Home does): cross-faded there, no race through the room');
  key('6'); await wait(700);
  back.querySelector('button')!.click(); await wait(900);
  say(api.state().p === 0 && atView(0), 'back to the room: at the top');
  key('e'); await wait(2500);
  say(api.state().light === 'evening', 'key E: evening');
  key('d'); await wait(2500);
  say(api.state().light === 'day', 'key D: day');

  // 3. A click on the About icon, from the wide view: walks to the computer and opens it.
  clickScreen(0.234, 0.45);
  await wait(5000);
  let s = api.state();
  say(s.opened === 'about' && s.zoom === 1 && near(s.p, 0.2) && !win.hidden && +win.style.opacity > 0.99, 'click on the About icon: window open, camera close');
  const box = win.getBoundingClientRect(), corners = [0, 1].map((u) => onPage(u, 0.5));
  say(box.left > corners[0].x && box.right < corners[1].x && box.width > 0.8 * (corners[1].x - corners[0].x), 'the window lies inside the monitor and covers most of it (' + Math.round(box.width) + ' of ' + Math.round(corners[1].x - corners[0].x) + ' px wide)');
  say(win.querySelector('a[href="/about"]') !== null && document.activeElement === win.querySelector('a[href="/about"]'), 'the window has a real link to /about, and the keyboard is on it (so Enter opens the page)');
  say(journal.inert && !win.inert, 'the closed journal takes no Tab, the open window does');

  // 4. Switching to Projects stays close.
  let lowest = 1;
  const watch = setInterval(() => { lowest = Math.min(lowest, api.state().zoom); }, 30);
  key('2'); await wait(900);
  clearInterval(watch);
  s = api.state();
  say(s.opened === 'projects' && lowest === 1 && document.getElementById('room-win-title')!.textContent === 'Projects' && win.querySelector('a[href="/projects"]') !== null, 'key 2 while close: Projects shown with its link, camera stayed close');

  // 5. The wheel is never held back. With a window open it also closes the window; pinching
  // to zoom (the wheel with ctrl) closes nothing.
  const pinch = new WheelEvent('wheel', { deltaY: 120, ctrlKey: true, bubbles: true, cancelable: true });
  canvas.dispatchEvent(pinch);
  say(!pinch.defaultPrevented && api.state().opened === 'projects', 'pinch to zoom with a window open: left to the browser, the window stays');
  const wheel = new WheelEvent('wheel', { deltaY: 120, bubbles: true, cancelable: true });
  canvas.dispatchEvent(wheel);
  say(!wheel.defaultPrevented && api.state().opened === null, 'wheel with a window open: the wheel is not held back, and the window is closing');
  await wait(1900);
  s = api.state();
  say(s.zoom === 0 && win.hidden && win.inert && atView(1), 'after it: camera back at the stop distance, window gone');
  say(location.hash === '#about', 'after the wheel closed Projects the address says where the camera is: ' + location.hash);

  // 6. Dock link, then the minimize button.
  dockLink('projects').click(); await wait(1800);
  say(api.state().opened === 'projects' && api.state().zoom === 1, 'dock link Projects: open and close');
  win.querySelector<HTMLElement>('[data-page="about"]')!.click(); await wait(300);
  say(api.state().opened === 'about' && api.state().zoom === 1, 'tab About inside the window: switched, still close');
  minimize.focus();
  minimize.click(); await wait(1800);
  say(api.state().opened === null && api.state().zoom === 0 && atView(1), 'minimize: closed, camera pulled back to the stop');
  say(document.activeElement === spotLink('computer'), 'the keyboard went back to the computer\'s link');
  say(location.hash === '#about', 'after Minimize the address says where the camera is: ' + location.hash);

  // 7. Esc closes a window first, and only then goes back to the room.
  key('1'); await wait(1800);
  key('Escape'); await wait(1800);
  s = api.state();
  say(s.opened === null && near(s.p, 0.2) && location.hash === '#about', 'Esc with a window open: only closes it, and the address says ' + location.hash);
  key('Escape'); await wait(4000);
  say(api.state().p === 0, 'Esc again: back to the wide view');

  // 8. A dock link for another stop while a window is open.
  key('1'); await wait(5000);
  dockLink('photobooks').click(); await wait(2500);
  s = api.state();
  say(s.opened === null && s.zoom === 0 && near(s.p, 0.6) && atView(3), 'dock Photobooks with About open: closed it and went to the shelf');
  const current = [...dock.querySelectorAll('[aria-current="true"]')].map((b) => (b.textContent || '').replace(/^\d/, ''));
  const shown = [...document.querySelectorAll<HTMLElement>('[data-stop][data-on="true"]')].map((n) => n.dataset.stop);
  say(current.join() === 'Photobooks' && shown.join() === 'shelf', 'the dock marks ' + current.join() + ' and the note that shows is the ' + shown.join() + '\'s');

  // 9. The journal: Enter steps in, the real entry lies on the notebook, Back steps out.
  key('3'); await wait(3500);
  key('Enter'); await wait(2500);
  s = api.state();
  const sheet = journal.getBoundingClientRect();
  say(s.opened === 'journal' && s.zoom === 1 && !journal.hidden && sheet.width > 300 && sheet.left >= 0 && sheet.right <= window.innerWidth + 1, 'Enter at the notebook: stepped in, the entry lies over the pages (' + Math.round(sheet.width) + ' by ' + Math.round(sheet.height) + ' px)');
  say(journal.querySelector('a[href^="/journal/"]') !== null && journal.querySelectorAll('a[target="_blank"]').length > 0 && getComputedStyle(journal).userSelect !== 'none' && (journal.textContent || '').length > 400, 'it is real text: an "open as page" link, links out to Substack, and it can be selected');
  say(!!history.state && history.state.roomIn === true, 'stepping in added an entry to the history');
  history.back(); await wait(2500);
  s = api.state();
  say(s.opened === null && s.zoom === 0 && atView(2) && !!journal.hidden && location.hash === '#journal', 'Back: stepped out, at the notebook stop, and the address says ' + location.hash);
  key('Enter'); await wait(2500);
  key('Escape'); await wait(2500);
  s = api.state();
  say(s.opened === null && near(s.p, 0.4) && atView(2), 'Enter then Esc: stepped in and out again, still at the notebook');

  // 10. The projector changes its card.
  key('6'); await wait(1200);
  const map = (room.scene.getObjectByName('projection') as unknown as { material: { map: { version: number } } }).material.map;
  const version = map.version;
  await wait(7000);
  say(map.version > version, 'at the projector for 7 s: the wall changed to another film\'s card');

  // 11. A finger. (Desktop Chrome may not allow made-up touches; then this is skipped.)
  try {
    key('1'); await wait(4500);
    const finger = (type: string, y: number) => {
      const t = new Touch({ identifier: 1, target: canvas, clientX: 200, clientY: y });
      const e = new TouchEvent(type, { touches: type === 'touchend' ? [] : [t], changedTouches: [t], bubbles: true, cancelable: true });
      canvas.dispatchEvent(e);
      return e;
    };
    finger('touchstart', 400);
    const drag = finger('touchmove', 360);
    finger('touchend', 360);
    say(!drag.defaultPrevented && api.state().opened === null, 'finger drag with a window open: not held back, window closing');
    await wait(1800);
  } catch (error) { console.log('test skip finger: ' + (error as Error).message); }

  // 12. Rest: with nobody touching the page, nothing is drawn. Nor while the tab is hidden.
  await wait(1500);
  api.sleepNow();
  await wait(400);
  const drawnBefore = api.state().pictures;
  await wait(2000);
  say(api.state().pictures === drawnBefore, 'at rest: no picture drawn in 2 s (' + (api.state().pictures - drawnBefore) + ')');
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
  key('e');
  await wait(300);
  const hiddenBefore = api.state().pictures;
  await wait(2000);
  const drawnHidden = api.state().pictures - hiddenBefore;
  delete (document as unknown as { hidden?: boolean }).hidden;
  await wait(600);
  say(drawnHidden === 0 && api.state().pictures > hiddenBefore, 'tab hidden for 2 s with the light changing: nothing drawn (' + drawnHidden + '); drawing again once it shows');

  // 13. A dock link at its own stop steps in, and the scroll keys' short lock runs out.
  key('4'); await wait(4500);
  say(document.querySelectorAll('[data-dot]:not([tabindex="-1"])').length === 1 && spotLink('shelf').tabIndex === 0, 'at a stop only that stop\'s link takes the Tab key');
  say(elements.root.dataset.locked === 'false', 'nothing is locked at a stop');

  // 14. Last, because it leaves the page: with a window open, Enter opens that section's page.
  key('2'); await wait(5000);
  const focused = document.activeElement as HTMLElement | null;
  say(api.state().opened === 'projects' && !!focused && focused.getAttribute('href') === '/projects', 'key 2: Projects open, the keyboard on its link to /projects');
  console.log('test done: ' + passed + ' ok, ' + failed + ' failed (one more follows: Enter)');
  focused?.click(); // what Enter does on a link
  await wait(2500);
  console.log('test ' + (location.pathname === '/projects' ? 'ok  ' : 'FAIL') + ' Enter with Projects open: the page is now ' + location.pathname + ', scroll restoring is back to "' + history.scrollRestoration + '"');
}

// The same page for people who asked for less motion: no gliding, only cuts between stops.
async function runCalm({ api, say, key, atView, done }: { api: DevApi; say: Say; key: (k: string) => void; atView: (index: number) => boolean; done: () => void }) {
  const { fader, win } = api.elements;
  console.log('test: less motion is on (' + (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'the browser says so' : 'asked for with calm=1') + ')');
  window.scrollTo(0, api.yOf(0.07));
  await wait(200);
  say(api.state().p === 0 && atView(0), 'scrolled a little (0.07): still the wide view, nothing moved');
  let covered = false, early: number | null = null;
  const watchFader = setInterval(() => { if (fader.style.opacity === '1') covered = true; if (!early && api.state().p === 0.2) early = performance.now(); }, 4);
  const asked = performance.now();
  window.scrollTo(0, api.yOf(0.13));
  await wait(800);
  clearInterval(watchFader);
  say(early !== null && early - asked < 60 && atView(1) && covered && fader.style.opacity === '0', 'scrolled past half way (0.13): cut straight to the computer, old picture laid over and faded out');
  // The wheel is never held back: the page scrolls as usual and the picture is the nearest stop.
  const turn = new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true });
  api.canvas.dispatchEvent(turn);
  say(!turn.defaultPrevented, 'the wheel is not held back');
  window.scrollTo(0, api.yOf(0.38)); await wait(500);
  say(api.state().p === 0.4 && atView(2), 'scrolled near the notebook (0.38): the picture is the notebook');
  window.scrollTo(0, api.yOf(0.6)); await wait(500);
  say(api.state().p === 0.6 && atView(3), 'scrolled to the shelf: the picture is the shelf');
  await wait(300);
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true })); await wait(500);
  say(api.state().p === 0.4 && atView(2), 'arrow up: one step back, to the notebook');
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true })); await wait(500);
  let seen = new Set<number>();
  const watch = setInterval(() => seen.add(api.state().p), 16);
  key('5'); await wait(600);
  clearInterval(watch);
  say(api.state().p === 0.8 && atView(4) && [...seen].every((p) => p === 0.2 || p === 0.8), 'key 5: cut to the turntable, no place in between was shown (' + [...seen].join(', ') + ')');
  seen = new Set();
  const watchZoom = setInterval(() => seen.add(api.state().zoom), 16);
  key('1'); await wait(700);
  say(api.state().opened === 'about' && api.state().zoom === 1 && !win.hidden, 'key 1: cut to the close view with About open');
  document.getElementById('room-minimize')!.click(); await wait(700);
  clearInterval(watchZoom);
  say(api.state().zoom === 0 && atView(1) && [...seen].every((z) => z === 0 || z === 1), 'minimize: cut back to the stop, no zoom in between (' + [...seen].join(', ') + ')');
  api.sleepNow();
  await wait(500);
  const before = api.state().pictures;
  await wait(2000);
  say(api.state().pictures === before, 'at rest: no picture drawn in 2 s');
  done();
}
