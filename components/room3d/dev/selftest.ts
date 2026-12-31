// test=1 (development only): a short script that does what a visitor would (turns the wheel,
// presses keys, clicks things in the room, the bar and the windows, drags a finger,
// opens each thing and goes Back) through the page's own listeners, and logs what the
// page did. It is a checking tool: the page works without it.
import * as THREE from 'three';
import { DESKTOP } from '../../../lib/roomDesktop.ts';
import { LEGS, SCROLL } from '../../../lib/roomRoute.ts';
import type { TargetId } from '../scene/room.js';
import type { DevApi } from '../engine';

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
type Say = (ok: boolean, what: string) => void;
const STOP = { room: 0, computer: 1, notebook: 2, shelf: 3, turntable: 4, gallery: 5, projector: 6 };

export async function run(api: DevApi) {
  const { camera, room, canvas, elements } = api;
  let passed = 0, failed = 0;
  const say: Say = (ok, what) => { if (ok) passed++; else failed++; console.log('test ' + (ok ? 'ok  ' : 'FAIL') + ' ' + what + ' | ' + JSON.stringify(api.state())); };
  const key = (k: string, more: KeyboardEventInit = {}) => { const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...more }); window.dispatchEvent(e); return e; };
  const wheel = (deltaY: number, more: WheelEventInit = {}) => { const e = new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true, ...more }); canvas.dispatchEvent(e); return e; };
  // A made-up trackpad flick: a short rise, then a long tail of events each smaller than the last.
  const flick = async (peak: number, way = 1) => {
    let held = 0, count = 0;
    for (let size = peak / 2; size > 0.6; size = count < 3 ? size * 1.26 : size * 0.95) { count++; if (wheel(way * size).defaultPrevented) held++; await wait(8); }
    return held === count;
  };
  const near = (a: number, b: number, by = 0.003) => Math.abs(a - b) < by;
  const view = (index: number) => { const wide = api.views[index]; return api.state().tall && wide.portrait ? wide.portrait : wide; };
  const atView = (index: number) => camera.position.distanceTo(new THREE.Vector3(...view(index).position)) < 0.005;
  // At a stop: the camera stands there, the goal is that stop exactly, and nothing moves.
  const at = (index: number, lap = 0) => { const s = api.state(); return s.stop === index && s.lap === lap && s.p === s.goal && !s.tweening && near(((s.p % 1) + 1) % 1 * LEGS % LEGS, index % LEGS) && atView(index); };
  const until = async (ok: () => boolean, ms = 6000) => { for (let t = 0; t < ms && !ok(); t += 40) await wait(40); await wait(120); return ok(); };
  const pageOf = (point: [number, number, number]) => {
    const q = new THREE.Vector3(...point).project(camera), box = canvas.getBoundingClientRect();
    return { x: box.left + (q.x + 1) / 2 * box.width, y: box.top + (1 - q.y) / 2 * box.height };
  };
  const clickAt = (p: { x: number; y: number }) => canvas.dispatchEvent(new MouseEvent('click', { clientX: p.x, clientY: p.y, bubbles: true }));
  const { desk, fader, journal, dock, films, panel, shelf, frame } = elements;
  const find = (selector: string) => document.querySelector<HTMLElement>(selector)!;
  const win = (id: string) => desk.querySelector<HTMLElement>('[data-window="' + id + '"]');
  const depth = () => (history.state && history.state.roomOpen ? [].concat(history.state.roomOpen).length : 0);
  const back = document.getElementById('room-back')!;
  const name = (id: string) => dock.querySelector<HTMLElement>('[data-section="' + id + '"]')!;
  const button = (id: TargetId) => document.getElementById('room-target-' + id)!;
  const marked = () => [...dock.querySelectorAll('[aria-current="true"]')].map((a) => a.textContent).join();
  const seen = () => [...document.querySelectorAll<HTMLElement>('[data-target][data-seen="true"]')].map((b) => b.dataset.target);
  const liveLine = document.querySelector('[aria-live="polite"]')!;

  await wait(600);
  say(at(0), 'starts at the wide view');
  if (api.calm()) return runCalm({ api, say, key, flick, at, done: () => console.log('test done (less motion): ' + passed + ' ok, ' + failed + ' failed') });

  // 0. What is on the page.
  const narrow = innerWidth < 900, places = document.querySelector<HTMLElement>('#room-steps [aria-expanded]')!;
  if (narrow) { places.click(); await wait(400); }
  const links = [...dock.querySelectorAll<HTMLAnchorElement>('a[href]')];
  say(links.length === 7 && links.every((a) => a.tabIndex === 0 && a.getClientRects().length > 0), 'the bar has seven real links the Tab key reaches: ' + links.map((a) => a.getAttribute('href')).join(' '));
  say(!document.querySelector('[data-dot], [data-note], [data-stop]'), 'no pulsing dots and no notes');
  const all = [...document.querySelectorAll<HTMLElement>('[data-target]')];
  say(all.length === 9 && all.every((b) => b.tagName === 'BUTTON' && !!b.getAttribute('aria-label')), 'nine things to click, each a real button with a name: ' + all.map((b) => b.getAttribute('aria-label')).join(' / '));
  const bar = document.getElementById('room-bar')!.getBoundingClientRect(), round = [...document.querySelectorAll<HTMLElement>('#room-bar button')].filter((b) => b.getClientRects().length > 0 && !b.closest('[data-player]'));
  const lying = [...document.querySelectorAll<HTMLElement>('#room-bar [data-player] button')].filter((b) => b.getClientRects().length > 0).map((b) => b.textContent || b.getAttribute('aria-label'));
  say(lying.length === 0 || (['Play', 'Pause'].includes(lying[0] ?? '') && !!lying[1]), lying.length ? 'a record is on the player: ' + lying[1] : 'no music yet: no player in the bar');
  say(bar.top >= 0 && bar.right <= innerWidth && bar.left >= 0 && dock.scrollWidth <= dock.clientWidth, 'the bar is inside the window (' + Math.round(bar.left) + ' to ' + Math.round(bar.right) + ' of ' + innerWidth + ') and no name is cut off');
  say(round.map((b) => b.getAttribute('aria-label') ?? '').join() === 'Studia Medio: the whole room,' + (narrow ? 'The place before,,The next place,Evening light,Menu' : 'Day,Evening,Sound,Pages view') && round.every((b) => b.getBoundingClientRect().width >= 24 && b.getBoundingClientRect().height >= 24), 'the bar\'s buttons have names: ' + round.map((b) => b.getAttribute('aria-label')).join(', '));

  if (narrow) {
    places.click(); await wait(400);
    const arrow = (label: string) => document.querySelector<HTMLElement>('#room-steps [aria-label="' + label + '"]')!;
    const shut = getComputedStyle(dock).visibility === 'hidden', first = places.textContent;
    arrow('The next place').click(); await until(() => at(1)); const second = places.textContent;
    arrow('The next place').click(); await wait(200); arrow('The next place').click(); await until(() => api.state().stop === 3 && atView(3)); const third = places.textContent;
    for (let i = 0; i < 3; i++) { arrow('The place before').click(); await wait(200); } // back the way it came: the next checks count the laps
    await until(() => at(0));
    say(shut && first === 'The whole room7 places' && second === 'About and Projects1 and 2 of 7' && third === 'Photobooks4 of 7', 'the strip: ' + [first, second, third].join(' > ') + ', two quick taps go two places on');
  }

  // 1. The wheel: held at a stop, one stop for one push, never past it.
  const small = wheel(60);
  wheel(30); await wait(500);
  say(small.defaultPrevented && at(0), 'a small push (90) at a stop moves nothing, and the page does not scroll by itself');
  const pinch = wheel(120, { ctrlKey: true });
  say(!pinch.defaultPrevented, 'pinch to zoom is left to the browser');
  let furthest = 0;
  const watchFar = setInterval(() => { furthest = Math.max(furthest, api.state().p * LEGS); }, 8);
  const taken = await flick(110);
  await until(() => at(1));
  clearInterval(watchFar);
  say(taken && at(1) && api.state().held === 1 && furthest <= 1.0004, 'one hard flick: at the computer, held, never past it (furthest ' + furthest.toFixed(4) + ' legs)');
  say(location.hash === '#about' && marked() === 'About,Projects', 'the address says ' + location.hash + ' and the bar marks ' + marked());
  let last = 9, back1 = 0;
  await wait(500);
  const target = new THREE.Vector3(...view(2).position);
  const watchBack = setInterval(() => { const s = api.state(); if (s.held !== 2) { last = 9; return; } const d = camera.position.distanceTo(target); if (d > last + 1e-4) back1 = Math.max(back1, d - last); last = d; }, 16);
  await flick(120); await until(() => at(2)); await wait(400);
  clearInterval(watchBack);
  say(at(2) && back1 < 0.002, 'once caught by the notebook the camera only gets closer to it (most it moved away: ' + back1.toFixed(4) + ' m)');

  // Slow notches of a mouse wheel, and a drag that stops half way: never left between two stops.
  wheel(120); await wait(450);
  const one = at(2);
  wheel(120); await until(() => at(3));
  say(one && at(3), 'a mouse wheel one notch at a time: the first stays at the notebook, the second goes to the shelf');
  await wait(300); for (let i = 0; i < 9; i++) { wheel(-40); await wait(12); } await until(() => at(2));
  say(at(2), 'a drag that stops part of the way goes on to the next stop');
  key('ArrowUp'); await wait(1700); await flick(90, -1); await wait(2500);
  say(at(1), 'an arrow key and then a flick that begins on the way: still at the stop the key asked for');
  key('ArrowDown'); await wait(900); await flick(90, -1); await wait(2500);
  say(at(1), 'a clear flick the other way turns the glide round');
  key('ArrowDown'); await until(() => at(2));

  // 2. Round and round.
  for (const stop of [3, 4, 5, 6]) { await wait(300); await flick(110); await until(() => at(stop)); say(at(stop), 'next flick: stop ' + stop + ', the bar marks ' + marked() + ', the address says ' + location.hash); }
  await wait(300); await flick(110); await until(() => at(0, 1));
  say(at(0, 1) && marked() === '' && location.hash === '', 'and on: back out at the wide view, one lap further, nothing marked');
  await wait(300); await flick(110, -1); await until(() => at(6));
  await wait(300); await flick(110); await until(() => at(0, 1));
  say(at(0, 1), 'up goes backwards to the projector, down comes back');
  window.scrollTo(0, api.yOf(12 + 2 / LEGS)); await until(() => api.state().stop === 2 && api.state().p < 1);
  const moved = api.state();
  say(moved.lap === 12 && near(moved.p, 2 / LEGS) && atView(2), 'thrown 12 laps on: quietly moved back to the middle of the page, and the lap still counts ' + moved.lap);
  const place = camera.position.clone(), looks = camera.quaternion.clone(), before = window.scrollY;
  await flick(110, -1); await wait(100); // away from the stop and back into another lap, then move the page by hand
  await until(() => at(1, 12));
  key('ArrowDown'); await until(() => at(2, 12));
  say(camera.position.distanceTo(place) < 1e-6 && Math.abs(camera.quaternion.dot(looks)) > 1 - 1e-9 && Math.abs(window.scrollY - before) < 1.5, 'the same stop after leaving and coming back: the same picture to a millionth');
  key('Home'); await until(() => at(0, 12));

  // 3. Keys.
  let spoken = 0;
  const listener = new MutationObserver(() => { spoken++; });
  key('ArrowDown'); await wait(300);
  const moving = api.state();
  say(moving.tweening && await until(() => at(1, 12)), 'arrow down: one glide to the next stop');
  listener.observe(liveLine, { childList: true, characterData: true, subtree: true });
  key('3'); await until(() => at(2, 12)); await wait(500);
  listener.disconnect();
  say(spoken >= 1 && spoken <= 2 && /^Journal: /.test(liveLine.textContent || ''), 'key 3: a screen reader heard the arrival: "' + liveLine.textContent + '"');
  say(document.activeElement === button('notebook'), 'key 3 put the keyboard on the notebook\'s button');
  let covered = false, between = 0;
  const watchJump = setInterval(() => { if (fader.style.opacity === '1') covered = true; if (api.state().stop === -1) between++; }, 8);
  key('7'); await wait(900);
  clearInterval(watchJump);
  say(api.state().stop === 6 && atView(6) && covered && between === 0 && back.dataset.on === 'true', 'key 7 from four legs away: cross-faded straight there, and the way back to the room shows');
  const from6 = api.state().p;
  key('0'); await wait(400);
  const pulling = api.state();
  await until(() => api.state().stop === 0 && api.state().p === api.state().goal && !api.state().tweening);
  say(pulling.tweening && pulling.p > from6 && at(0, api.state().lap), 'key 0 from the projector: pulled back out, one leg forwards');
  key('ArrowUp'); await until(() => api.state().stop === 6);
  say(api.state().stop === 6, 'arrow up from the wide view: backwards to the projector');
  back.querySelector('button')!.click(); await until(() => api.state().stop === 0 && atView(0));
  say(api.state().stop === 0 && atView(0), 'the "Back to the room" button');
  key('e'); await wait(2500);
  say(api.state().light === 'evening' && document.querySelector('#room-bar [data-light="evening"]')!.getAttribute('aria-pressed') === 'true', 'key E: evening, and the moon is the pressed one');
  document.querySelector<HTMLElement>('#room-bar [data-light="day"]')!.click(); await wait(2500);
  say(api.state().light === 'day', 'the sun button: day');
  say(document.documentElement.dataset.light === 'day' && sessionStorage.getItem('studio-light') === 'day', 'the chosen light holds for this visit, and the pages follow it');

  // 4. The things to click. At every stop: the keyboard reaches that stop's own and no other's.
  const own: Record<number, string> = { 1: 'screen', 2: 'notebook', 3: 'photobooks', 4: 'turntable,deck,records,musicBooks', 5: 'gallery', 6: 'projector' };
  for (const [stop, ids] of Object.entries(own)) {
    key(stop === '1' ? 'ArrowDown' : String(+stop + 1)); await until(() => api.state().stop === +stop && atView(+stop) && !api.state().tweening); await wait(200);
    const tabs = all.filter((b) => b.tabIndex === 0 && getComputedStyle(b).visibility === 'visible').map((b) => b.dataset.target).join();
    const picks = ids.split(',').map((id) => { const p = pageOf(room.handles.targets[id as TargetId].centre); const box = canvas.getBoundingClientRect(); return room.pick({ x: (p.x - box.left) / box.width * 2 - 1, y: 1 - (p.y - box.top) / box.height * 2 }, camera)?.target; }).join();
    say(tabs === ids && picks === ids, 'stop ' + stop + ': the Tab key reaches ' + tabs + ', and a click on each chooses ' + picks);
  }
  key('Escape'); await until(() => api.state().stop === 0 && atView(0)); await wait(200);
  // An upright window stands closer: the computer and the notebook, the rest by scrolling.
  say(api.state().tall ? ['screen', 'notebook'].every((id) => seen().includes(id as never)) : seen().length >= 6, 'at the wide view the things in sight can all be reached: ' + seen().join(', '));
  button('notebook').focus({ focusVisible: true } as FocusOptions); await until(() => api.state().stop === 2 && atView(2));
  say(api.state().stop === 2 && document.activeElement === button('notebook'), 'the Tab key on the notebook\'s button takes the camera there');
  key('0'); await until(() => api.state().stop === 0 && atView(0));
  clickAt(pageOf(room.handles.targets.projector.centre)); await until(() => api.state().stop === 6 && atView(6));
  say(api.state().stop === 6 && api.state().open === null, 'a click on the projector from the wide view goes to its stop');
  key('0'); await until(() => api.state().stop === 0 && atView(0));

  // 5. A click on the About icon, from the wide view: walks to the computer and opens it.
  const icon = DESKTOP.icons.find((i) => i.id === 'about')!;
  clickAt(pageOf(room.handles.screen.point(icon.u, icon.v)));
  if (api.state().tall) {
    // On a phone the icons on the monitor are too small to be meant: the tap walks to the computer,
    // a second one opens the desktop with nothing open, and About is opened from the desktop itself.
    await until(() => api.state().stop === 1 && atView(1));
    say(api.state().open === null, 'on a phone, a tap on the About icon from the wide view only walks to the computer');
    clickAt(pageOf(room.handles.screen.point(icon.u, icon.v)));
    await until(() => api.state().zoom === 1 && api.state().open === 'desk');
    await wait(300);
    say(api.state().open === 'desk' && api.state().window === null && !desk.querySelector('[data-window]'), 'on a phone, a tap on the monitor opens the desktop with nothing open, ' + location.hash);
    desk.querySelector<HTMLElement>('[data-icon="about"]')!.click();
    await until(() => api.state().window === 'about');
  }
  await until(() => api.state().zoom === 1 && api.state().stop === 1);
  let s = api.state();
  say(s.open === 'desk' && s.window === 'about' && s.zoom === 1 && !desk.hidden && +desk.style.opacity > 0.99 && location.hash === '#about/open', 'a click on the About icon: open and close, the address says ' + location.hash);
  say(win('about')?.dataset.front === 'true' && desk.querySelector('a[href="/about"]') !== null && desk.contains(document.activeElement), 'it has a real link to /about, and the keyboard is inside it');
  say(journal.inert && !desk.inert && seen().length === 0, 'the closed journal and the room\'s buttons take no Tab, the open window does');
  let lowest = 1;
  const watch = setInterval(() => { lowest = Math.min(lowest, api.state().zoom); }, 30);
  key('2'); await wait(900);
  clearInterval(watch);
  s = api.state();
  say(s.window === 'projects' && lowest === 1 && desk.querySelector('a[href="/projects"]') !== null && location.hash === '#projects/open', 'key 2 while close: Projects shown with its link, the camera stayed close, ' + location.hash);
  const at0 = api.state().p;
  await flick(110); await wait(300);
  say(api.state().open === 'desk' && api.state().p === at0, 'the wheel does nothing to the computer: it stays open');
  // The windows: both open, one in front; the coloured buttons; the dock; the menu; the clock.
  say(!!win('about') && win('projects')?.dataset.front === 'true' && win('about')?.dataset.front === 'false', 'two windows are open at once, Projects in front');
  const x0 = win('projects')!.getBoundingClientRect(), title = win('projects')!.querySelector<HTMLElement>('header')!;
  const drag = (type: string, x: number, y: number) => title.dispatchEvent(new PointerEvent(type, { pointerId: 1, pointerType: 'mouse', button: 0, clientX: x, clientY: y, bubbles: true }));
  title.setPointerCapture = () => {}; // a made-up pointer cannot be captured
  drag('pointerdown', x0.left + 200, x0.top + 10); drag('pointermove', x0.left + 260, x0.top + 50); drag('pointerup', x0.left + 260, x0.top + 50); await wait(400);
  const x1 = win('projects')!.getBoundingClientRect();
  say(innerWidth < 700 ? near(x1.left, x0.left, 1) : near(x1.left - x0.left, 60, 1) && near(x1.top - x0.top, 40, 1), 'dragged by its title bar: moved by ' + Math.round(x1.left - x0.left) + ', ' + Math.round(x1.top - x0.top));
  win('projects')!.querySelector<HTMLElement>('[data-light-button="minimize"]')!.click(); await wait(400);
  say(win('projects')?.inert === true && api.state().window === 'about' && location.hash === '#about/open', 'yellow: Projects is in the dock, About is in front, ' + location.hash);
  desk.querySelector<HTMLElement>('[data-app="projects"]')!.click(); await wait(400);
  say(api.state().window === 'projects', 'its icon in the dock brings it back');
  const files = [...win('projects')!.querySelectorAll('ul[aria-label="In this folder"] button')].map((b) => b.textContent), listedAll = win('projects')!.querySelectorAll('[data-project]').length;
  win('projects')!.querySelector<HTMLElement>('ul li:last-child button')!.click(); await wait(1200);
  const group = win('projects')!.querySelector<HTMLElement>('[data-group="Research"]')!.getBoundingClientRect(), pane = win('projects')!.querySelector('[data-scrolls]')!.getBoundingClientRect();
  say(files.join() === 'Studia Medio,ConTech Landscape,Nexportify,Research' && listedAll === 12 && group.top >= pane.top - 2 && group.top < pane.bottom, 'the folder: ' + files.join(', ') + '; Research goes to its part of the page, of ' + listedAll + ' projects');
  win('projects')!.querySelector<HTMLElement>('[data-light-button="close"]')!.click(); await wait(300);
  say(!win('projects') && api.state().window === 'about', 'red: closed');
  // The rest of the site as windows of the computer: the dock, the Music folder, the Window menu.
  const dockApp = async (id: string) => { desk.querySelector<HTMLElement>('[data-app="' + id + '"]')!.click(); await wait(350); };
  await dockApp('journal');
  const notes = win('journal'), first = notes?.querySelector('h3')?.textContent;
  notes?.querySelectorAll<HTMLElement>('nav button')[9]?.click(); await wait(200);
  say(!!notes && api.state().open === 'desk' && !!first && notes.querySelector('h3')?.textContent !== first && !!notes.querySelector('article p'), 'the Journal in the dock opens as notes on the desktop: "' + first + '", then "' + notes?.querySelector('h3')?.textContent + '"');
  await dockApp('photobooks');
  const shots = win('photobooks')?.querySelectorAll('li img').length ?? 0;
  win('photobooks')?.querySelector<HTMLElement>('li button[aria-label]')?.click(); await wait(200);
  say(shots > 0 ? !!win('photobooks')?.querySelector('img[alt^="Photo 1 of"]') : !!win('photobooks'), 'Photos opens as a photo library: ' + shots + ' photos, and one opens large');
  await dockApp('moving-images');
  say((win('moving-images')?.querySelectorAll('iframe').length ?? 0) > 2, 'Moving Images opens as a browser window with the films');
  desk.querySelector<HTMLElement>('[data-icon="music"]')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); await wait(350);
  const inMusic = win('music')?.querySelector('h1')?.textContent;
  win('music')?.querySelector<HTMLElement>('a[href="/music/digging"]')?.click(); await wait(300);
  const inPost = win('music')?.querySelector('h1')?.textContent, same = api.state().open;
  [...(win('music')?.querySelectorAll('button') ?? [])].find((b) => b.textContent === 'All music')?.click(); await wait(300);
  say(inMusic === 'Music' && inPost === 'Digging' && same === 'desk' && win('music')?.querySelector('h1')?.textContent === 'Music', 'the Music folder opens the Music page in a window; Digging opens in it, and "All music" goes back');
  win('music')?.querySelector<HTMLElement>('a[href="/music/now-playing"]')?.click(); await wait(350);
  await dockApp('now-playing');
  say(win('now-playing')?.dataset.front === 'true' && !!win('now-playing')?.querySelector('h2'), 'the record in the dock opens Now Playing on the desktop: ' + win('now-playing')?.querySelector('h2')?.textContent);
  [...desk.querySelectorAll<HTMLElement>('[aria-haspopup]')].find((b) => b.textContent === 'Window')!.click(); await wait(100);
  const listed = [...desk.querySelectorAll('[role="menu"] button')].map((b) => b.firstChild?.textContent);
  [...desk.querySelectorAll<HTMLElement>('[role="menu"] button')].find((b) => b.textContent === 'Close all')!.click(); await wait(300);
  desk.querySelector<HTMLElement>('[data-icon="about"]')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); await wait(300);
  say(['About', 'Projects', 'Journal', 'Photos', 'Music', 'Now Playing', 'Moving Images'].every((n) => listed.includes(n)) && !win('music') && api.state().window === 'about', 'the Window menu lists them all, and Close all closes them');
  say(/\d/.test(find('#desk-clock').textContent || ''), 'the clock says ' + find('#desk-clock').textContent);
  desk.querySelector<HTMLElement>('[aria-haspopup]')!.click(); await wait(100);
  const menu = desk.querySelector('[role="menu"]');
  document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); await wait(200);
  say(!!menu && !desk.querySelector('[role="menu"]') && api.state().open === 'desk', 'Esc with a menu open closes the menu only');
  [...desk.querySelectorAll<HTMLElement>('[aria-haspopup]')].find((b) => b.textContent === 'Socials')!.click(); await wait(100);
  const social = [...desk.querySelectorAll<HTMLAnchorElement>('[role="menu"] a')], listBox = desk.querySelector('[role="menu"]')!.getBoundingClientRect();
  say(social.length >= 5 && social.filter((a) => /^https:/.test(a.href)).every((a) => a.target === '_blank') && ['SoundCloud', 'Letterboxd'].every((n) => social.some((a) => a.textContent === n)) && listBox.left >= 0 && listBox.right <= innerWidth, 'Socials: ' + social.map((a) => a.textContent).join(', '));
  document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); await wait(200);
  [...desk.querySelectorAll<HTMLElement>('[aria-haspopup]')].find((b) => b.textContent === 'Socials')!.click(); await wait(100);
  [...desk.querySelectorAll<HTMLElement>('[role="menu"] button')].find((b) => b.textContent === 'Resume')!.click(); await wait(400);
  const resume = win('resume');
  say(resume?.dataset.front === 'true' && /\/ebd\//.test(resume.querySelector('iframe')?.src ?? '') && resume.querySelector('header a')?.textContent === 'Open in Notion', 'Resume in the Socials menu opens it in a window, with a link to Notion');
  resume?.querySelector<HTMLElement>('[data-light-button="close"]')!.click(); await wait(300);
  const drawn = api.state().pictures; await wait(1200);
  say(api.state().covered && api.state().pictures === drawn, 'the desktop covers the window: the room is not drawn behind it (' + (api.state().pictures - drawn) + ' in 1.2 s)');

  // Its sounds: counted, not heard.
  let played = 0;
  const source = AudioContext.prototype.createBufferSource;
  AudioContext.prototype.createBufferSource = function () { played++; return source.call(this); };
  const press = (type: string) => desk.dispatchEvent(new PointerEvent(type, { pointerId: 1, pointerType: 'mouse', bubbles: true }));
  const heard = api.state().open;
  const wasOn = find('#room-sound').getAttribute('aria-pressed') === 'true';
  if (!wasOn) { find('#room-sound').click(); await wait(100); }
  press('pointerdown'); press('pointerup'); const click = played; key('x'); const tap = played - click;
  find('#room-sound').click(); await wait(100); played = 0; press('pointerdown'); press('pointerup'); key('x');
  const muted = played; if (wasOn) { find('#room-sound').click(); await wait(100); }
  say(heard === 'desk' && click === 2 && tap === 1 && muted === 0, 'a click makes 2 sounds and a key 1; switched off, ' + muted);
  const leave = find('#desk-leave'); leave.focus(); leave.click(); await until(() => api.state().zoom === 0);
  say(api.state().open === null && atView(1) && document.activeElement === button('screen') && location.hash === '#about', 'Back to the room: closed, the camera pulled back, the keyboard on the computer\'s button, ' + location.hash);
  played = 0; press('pointerdown'); press('pointerup');
  say(played === 0, 'away from the computer a click makes no sound');
  AudioContext.prototype.createBufferSource = source;
  key('1'); await until(() => api.state().zoom === 1);
  key('Escape'); await until(() => api.state().zoom === 0); await wait(300);
  say(api.state().open === null && api.state().stop === 1 && location.hash === '#about', 'Esc with something open only closes it');
  key('1'); await until(() => api.state().zoom === 1);
  name('photobooks').click(); await until(() => api.state().stop === 3 && atView(3) && api.state().zoom === 0);
  say(api.state().open === null && api.state().stop === 3 && atView(3) && marked() === 'Photobooks', 'Photobooks in the bar with the computer open: closed it and went to the shelf');

  // 6. The journal: Enter steps in, Back steps out, and a clear push of the wheel does too.
  key('3'); await until(() => api.state().stop === 2 && atView(2)); await wait(300);
  key('Enter'); await until(() => api.state().zoom === 1);
  const sheet = journal.getBoundingClientRect();
  say(api.state().open === 'journal' && !journal.hidden && sheet.width > 300 && sheet.left >= 0 && sheet.right <= innerWidth + 1 && sheet.top >= 0 && sheet.bottom <= innerHeight + 1 && sheet.height > 300 && location.hash === '#journal/open', 'Enter at the notebook: stepped in (' + Math.round(sheet.width) + ' by ' + Math.round(sheet.height) + ' px), ' + location.hash);
  say(depth() === 1, 'stepping in added an entry to the history');
  history.back(); await until(() => api.state().zoom === 0); await wait(200);
  say(api.state().open === null && atView(2) && !!journal.hidden && location.hash === '#journal', 'Back: stepped out, at the notebook, ' + location.hash);
  key('Enter'); await until(() => api.state().zoom === 1);
  const rows = [...journal.querySelectorAll<HTMLAnchorElement>('[data-entry]')], here = rows.find((a) => a.target !== '_blank')!;
  say(rows.length > 0 && rows.filter((a) => a.target === '_blank').every((a) => /^https:/.test(a.href)) && !!journal.querySelector('a[href="https://visheshvsingh.substack.com"][target="_blank"]'), 'the list has ' + rows.length + ' entries, the outside ones open a new tab, and there is a button to Substack');
  const slug = here.dataset.entry!;
  here.click(); await wait(200);
  const turning = !!journal.querySelector('[data-forward="true"], [data-next]'); // the flat leaf, or the paper's page being reached
  await until(() => !!journal.querySelector('[data-live] [data-heading]') && !journal.querySelector('[data-next]'), 3000);
  say(api.state().open === 'journal/' + slug && (turning || innerWidth < innerHeight) && location.hash === '#journal/' + slug && depth() === 2 && !!journal.querySelector('[data-live] [data-heading]')?.contains(document.activeElement), 'an entry of this site: the page turns, the entry is on it, the keyboard is on its heading, ' + location.hash);
  history.back(); await until(() => api.state().open === 'journal' && !!journal.querySelector('[data-live] [data-entry]'), 2500);
  say(api.state().open === 'journal' && api.state().zoom === 1 && (document.activeElement as HTMLElement).dataset.entry === slug, 'Back: the page turns back to the list, the keyboard is on the entry it came from');
  journal.querySelector<HTMLElement>(`[data-live] [data-entry="${slug}"]`)!.click(); await until(() => !!journal.querySelector('[data-live] [data-heading]') && !journal.querySelector('[data-next]'), 3000);
  const flow = journal.querySelector<HTMLElement>('[data-live] [data-flow]')!, box = flow.closest('[data-live]')!.getBoundingClientRect();
  const tapPage = (share: number) => flow.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: box.left + box.width * share, clientY: box.top + box.height * 0.6, detail: 1 }));
  tapPage(0.2); await until(() => api.state().open === 'journal' && !!journal.querySelector('[data-live] [data-entry]') && !journal.querySelector('[data-next]'), 3000);
  say(api.state().open === 'journal' && !!journal.querySelector('[data-live] [data-entry]'), 'a click on the left page of an entry turns back to the list');
  wheel(50); await wait(200);
  const stayed = api.state().open === 'journal';
  await flick(110); await until(() => api.state().zoom === 0); await wait(500);
  say(stayed && api.state().open === null && api.state().stop === 2 && atView(2), 'the wheel: a small push leaves the journal open, a clear one closes it, and the rest of that push does not leave the notebook');

  // The shelf: close, then a book, then the way back a step at a time.
  key('4'); await until(() => api.state().stop === 3 && atView(3)); await wait(200);
  key('Enter'); await until(() => api.state().zoom === 1);
  const books = [...shelf.querySelectorAll<HTMLElement>('[data-book]')];
  if (books.length) {
    say(api.state().open === 'shelf' && books.every((b) => b.getBoundingClientRect().width > 20) && location.hash === '#photobooks/shelf', 'Enter at the shelf: close to ' + books.length + ' photobook(s), each with a button on it, ' + location.hash);
    books[0].click(); await wait(700);
    if (api.state().open !== 'shelf') {
      say(api.state().open === 'photobooks/' + books[0].dataset.book && !!panel.querySelector('[role="dialog"]') && panel.contains(document.activeElement), 'a click on a book opens it, ' + location.hash);
      key('Escape'); await wait(400);
    }
    say(api.state().open === 'shelf' && !panel.firstElementChild, 'Esc: back at the shelf');
    key('Escape'); await until(() => api.state().zoom === 0);
    say(api.state().open === null && atView(3), 'and once more: a step back');
  } else {
    say(api.state().open === 'photobooks/none' && !!panel.firstElementChild, 'no photobooks: the page says so over the room');
    key('Escape'); await wait(400);
  }

  // The gallery wall: in at the first frame, round by the arrows, and out again.
  key('6'); await until(() => api.state().stop === 5 && atView(5)); await wait(200);
  const hung = room.handles.gallery;
  if (hung.length > 1) {
    // (The real shapes are asked, not the simple boxes of room.hidden: up close those hide what can be seen.)
    const looker = new THREE.Raycaster();
    const inTheWay = (point: [number, number, number]) => {
      const to = new THREE.Vector3(...point), far = camera.position.distanceTo(to) - 0.04;
      looker.set(camera.position, to.sub(camera.position).normalize()); looker.camera = camera; looker.near = 0; looker.far = far;
      return looker.intersectObjects(room.scene.children, true).find((h) => { const m = (h.object as THREE.Mesh).material as THREE.Material; return h.object.visible && m && !m.transparent; })?.object.name ?? '';
    };
    const blocked = new Set<string>();
    const inFront = () => { // the whole frame in the window, square on, with nothing of the room before it
      const now = hung.find((f) => 'photos/' + f.id === api.state().open), box = canvas.getBoundingClientRect();
      if (!now) return false;
      const [tl, tr, br, bl] = now.corners.map(pageOf);
      const by = now.corners.map(inTheWay).filter(Boolean);
      if (by.length) blocked.add(now.id + ' by ' + by[0]);
      return !by.length && Math.abs(tl.y - tr.y) < 1 && Math.abs(tl.x - bl.x) < 1 && tl.x > 8 && tl.y > 8 && br.x < box.width - 8 && br.y < Math.min(box.height, innerHeight) - 60;
    };
    const there = (i: number) => api.state().open === 'photos/' + hung[i].id && api.state().zoom === 1 && !api.state().walking && location.hash === '#photos/' + hung[i].id;
    const last = hung.length - 1, entriesBefore = history.length, right = new Set<number>();
    key('Enter'); await until(() => there(0));
    say(there(0) && inFront() && depth() === 1 && !frame.hidden && frame.contains(document.activeElement), 'Enter at the gallery wall: in front of the first frame, ' + location.hash);
    const label = frame.querySelector<HTMLElement>('[data-label]'); await wait(200);
    if (label) { const l = label.getBoundingClientRect(), f = pageOf(hung[0].corners[2]); say(label.dataset.on === 'true' && l.right <= innerWidth && l.bottom <= innerHeight - 60 && (l.left >= f.x - 1 || l.top >= f.y - 1), 'its label is beside or under it: ' + label.textContent); }
    for (let i = 0; i < hung.length; i++) { await until(() => there(i)); if (there(i) && inFront()) right.add(i); key('ArrowRight'); }
    await until(() => there(0));
    say(right.size === hung.length && there(0), 'the right arrow walks to each of the ' + hung.length + ' frames, every one whole and in clear view (' + [...right].join(' ') + (blocked.size ? '; hidden: ' + [...blocked].join(', ') : '') + '), and round to the first');
    key('ArrowLeft'); await until(() => there(last));
    say(there(last), 'the left arrow goes round the other way');
    frame.querySelector<HTMLElement>('[aria-label="The next photo"]')!.click(); await until(() => there(0));
    say(there(0), 'the arrow on the screen');
    const swipe = async (dx: number, dy: number) => {
      const touch = (x: number, y: number) => [new Touch({ identifier: 1, target: canvas, clientX: x, clientY: y })];
      canvas.dispatchEvent(new TouchEvent('touchstart', { touches: touch(200, 300), bubbles: true }));
      for (let i = 1; i <= 5; i++) { canvas.dispatchEvent(new TouchEvent('touchmove', { touches: touch(200 + dx * i / 5, 300 + dy * i / 5), bubbles: true, cancelable: true })); await wait(16); }
      canvas.dispatchEvent(new TouchEvent('touchend', { touches: [], bubbles: true }));
    };
    await swipe(-120, 20); await until(() => there(1)); const swiped = there(1);
    await swipe(120, 20); await until(() => there(0));
    say(swiped && there(0), 'a swipe goes to the next frame, and the other way back');
    for (let i = 0, size = 30; size > 1; i++, size *= 0.93) { canvas.dispatchEvent(new WheelEvent('wheel', { deltaX: size, deltaY: 1, bubbles: true, cancelable: true })); await wait(8); }
    await until(() => there(1));
    say(there(1), 'a trackpad swipe sideways: one frame on, and no further');
    say(history.length - entriesBefore <= 1 && depth() === 1, 'walking the wall adds no steps to the browser\'s history');
    history.back(); await until(() => api.state().zoom === 0 && atView(5));
    say(api.state().open === null && atView(5) && location.hash === '#photos' && !!frame.hidden, 'Back: out at the whole wall again');
    clickAt(pageOf([hung[last].corners[0][0], (hung[last].corners[0][1] + hung[last].corners[2][1]) / 2, (hung[last].corners[0][2] + hung[last].corners[1][2]) / 2])); await until(() => there(last));
    say(there(last), 'a click on one frame goes straight to it');
    key('Escape'); await until(() => api.state().zoom === 0 && atView(5));
    say(api.state().open === null && atView(5) && document.activeElement === button('gallery'), 'Esc: out again, the keyboard on the wall\'s button');
  } else if (!hung.length) {
    key('Enter'); await wait(600);
    say(api.state().open === 'photos/none' && !!panel.firstElementChild, 'no photos: the page says so over the room');
    key('Escape'); await wait(400);
  }

  // The music corner: each thing opens its own page over the room.
  key('5'); await until(() => api.state().stop === 4 && atView(4)); await wait(200);
  for (const [id, page] of [['deck', 'music/dj-sets'], ['turntable', 'music/now-playing'], ['records', 'music/all'], ['musicBooks', 'music/all']] as const) {
    clickAt(pageOf(room.handles.targets[id].centre)); await wait(400);
    const open = api.state().open, text = panel.querySelector('h1, h2')?.textContent;
    const link = panel.querySelector('a[data-full]')?.getAttribute('href');
    key('Escape'); await wait(400);
    say(open === page && !!link && api.state().open === null && !panel.firstElementChild && atView(4) && document.activeElement === button(id), id + ': opens "' + text + '" over the room (full page ' + link + '), Esc closes it, the keyboard is back on it');
  }

  // From the turntable to the Music page, by the button at the foot, and on to an entry.
  clickAt(pageOf(room.handles.targets.turntable.centre)); await wait(400);
  const foot = [...panel.querySelectorAll<HTMLElement>('a[href="/music"]')].pop(), low = foot?.getBoundingClientRect();
  foot?.click(); await wait(400);
  const allMusic = api.state().open, entry = panel.querySelector<HTMLElement>('a[href="/music/digging"]');
  entry?.click(); await wait(400);
  const inside = api.state().open;
  key('Escape'); await wait(400); const backAt = api.state().open;
  key('Escape'); await wait(400);
  say(!!low && low.left < 40 && innerHeight - low.bottom < 40 && allMusic === 'music/all' && inside === 'music/digging' && backAt === 'music/all' && api.state().open === null, 'Now Playing: the button at the bottom left opens Music, Digging opens from it, and Esc goes back one at a time');

  // Every page of the music has the way to all of it.
  location.hash = 'music/hifi-bars'; await until(() => api.state().open === 'music/hifi-bars'); await wait(300);
  const toAll = [...panel.querySelectorAll<HTMLElement>('a[href="/music"]')].pop();
  toAll?.click(); await wait(400);
  const went = api.state().open;
  key('Escape'); await wait(400);
  say(toAll?.textContent === 'All music' && went === 'music/all', 'a music post has the "All music" button too, and it opens the Music page');

  // A click beside the page puts it away.
  clickAt(pageOf(room.handles.targets.deck.centre)); await wait(500);
  const dark = panel.querySelector<HTMLElement>('[data-scrolls]'), wasOpen = api.state().open;
  dark?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 3, clientY: 300 }));
  dark?.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 3, clientY: 300 })); await wait(500);
  say(wasOpen === 'music/dj-sets' && api.state().open === null && !panel.firstElementChild, 'a click beside the page closes it');

  // A flick inside a long page, and Esc while it still glides: the rest of it moves nothing.
  clickAt(pageOf(room.handles.targets.musicBooks.centre)); await wait(500);
  panel.querySelector<HTMLElement>('a[href="/music/digging"]')?.click(); await wait(600);
  const long = panel.querySelector<HTMLElement>('[data-scrolls]');
  if (long) for (let i = 0, size = 90; size > 0.6; i++, size *= 0.97) { (i < 40 ? long : canvas).dispatchEvent(new WheelEvent('wheel', { deltaY: size, bubbles: true, cancelable: true })); if (i === 39) { key('Escape'); setTimeout(() => key('Escape'), 60); } await wait(8); }
  await wait(1500);
  say(!!long && api.state().open === null && api.state().stop === 4 && atView(4), 'a flick in Digging, Esc half way through it: still at the turntable');

  // An address typed by hand: opens, and closes again without loading the page anew.
  (window as unknown as { __same?: boolean }).__same = true;
  location.hash = 'music/dj-sets'; await until(() => api.state().open === 'music/dj-sets'); await wait(300);
  key('Escape'); await wait(900);
  say((window as unknown as { __same?: boolean }).__same === true && api.state().open === null && location.hash === '#music' && document.activeElement === button('deck'), 'an address typed by hand: opened, and Esc closes it on the same page, the keyboard on the deck');

  // The projector: evening for the films, and the light that was there comes back.
  key('7'); await until(() => api.state().stop === 6 && atView(6));
  const lit = api.state().light;
  key('Enter'); await wait(500);
  const dimmed = api.state().light;
  await until(() => api.state().zoom === 1, 9000); await wait(300);
  say(dimmed === 'evening' && api.state().covered && !films.hidden && !!films.querySelector('h1, h2') && films.contains(document.activeElement) && location.hash === '#moving-images/screen', 'Enter at the projector: evening, the picture fills the window with Moving Images, ' + location.hash);
  const wall = (room.scene.getObjectByName('projection') as unknown as { material: { uniforms: Record<string, { value: number }> } }).material.uniforms;
  let flared = false, wentDark = false;
  const watching = setInterval(() => { if (wall.uWhite.value > 0.8 && wall.uGain.value > 0.3) flared = true; if (flared && wall.uGain.value < 0.05 && wall.uRest.value < 0.3) wentDark = true; }, 16);
  history.back(); await until(() => api.state().zoom === 0 && api.state().light === lit, 6000);
  await until(() => wall.uRest.value === 1, 3000); clearInterval(watching);
  say(flared && wentDark && wall.uRest.value === 1, 'closing it switches the projector off: the lamp flares, the wall goes dark, the leaves come back');
  say(api.state().open === null && api.state().light === lit && films.hidden && atView(6), 'Back: the picture is on the wall again and the light is ' + lit + ' as before');
  key('3'); await until(() => api.state().stop === 2 && atView(2)); await wait(300);

  // 7. The Pages view's card.
  if (narrow) {
    // On a phone there is the menu instead.
    const button = find('#phone-menu-button'), open = () => document.getElementById('phone-menu');
    button.click(); await wait(300);
    const menu = open()!, box = menu.getBoundingClientRect(), choices = [...menu.querySelectorAll<HTMLElement>('[data-view]')], rows = [...menu.querySelectorAll<HTMLElement>('[data-row]')];
    say(box.left >= 0 && box.right <= innerWidth && box.bottom <= innerHeight && menu.contains(document.activeElement) && choices.map((c) => c.textContent + (c.ariaCurrent ? '*' : '')).join() === 'Room view*,Between ideas and formPages view' && menu.querySelector('a')!.getAttribute('href') === '/?view=pages', 'the menu: ' + [...choices, ...rows].map((c) => c.textContent).join(', '));
    const was = rows[1].textContent; rows[1].click(); await wait(100); const then = rows[1].textContent; rows[1].click(); await wait(100);
    say(was !== then && rows[1].textContent === was, 'its sound switch: ' + was + ', ' + then + ', ' + rows[1].textContent);
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); await wait(200);
    say(!open() && document.activeElement === button && api.state().stop === 2, 'Esc closes the menu only');
    button.click(); await wait(200); open()!.querySelector<HTMLElement>('[data-row="music"]')!.click(); await wait(300);
    const strip = find('[data-strip]'), top = strip.getBoundingClientRect().top;
    say(!open() && Math.round(top) === 48 && !!strip.textContent, 'Music shows the record under the bar: ' + strip.textContent);
    strip.querySelector<HTMLElement>('[aria-label="Hide the music bar"]')!.click(); await wait(100);
    say(!document.querySelector('[data-strip]'), 'and its cross puts it away');
  } else {
  const plain = document.getElementById('room-pages')!;
  plain.click(); await wait(100);
  const card = document.getElementById('room-pages-card');
  say(!!card && card.contains(document.activeElement) && card.querySelector('a')!.getAttribute('href') === '/?view=pages', 'the Pages view button opens its card, with a real link to it');
  document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); await wait(300);
  say(!document.getElementById('room-pages-card') && document.activeElement === plain && api.state().stop === 2, 'Esc closes the card only');
  }

  find('#room-home').click(); await until(() => api.state().stop === 0 && atView(0));
  say(api.state().stop === 0 && atView(0), 'the mark and the name lead to the wide view');

  // 8. The projector at rest: light through leaves, and it moves.
  key('7'); await until(() => api.state().stop === 6 && atView(6));
  const leaves = (room.scene.getObjectByName('projection') as unknown as { material: { uniforms: Record<string, { value: number }> } }).material.uniforms;
  const swayed = leaves.uTime.value;
  await wait(1500);
  say(leaves.uRest.value === 1 && leaves.uTime.value > swayed, 'at the projector: no picture, only light through leaves, and the leaves move');

  // 9. A finger scrolls the page itself; let go near a stop, the camera is pulled in. (Desktop
  // Chrome may not allow made-up touches; then this is skipped.)
  try {
    const finger = (type: string, y: number) => {
      const t = new Touch({ identifier: 1, target: canvas, clientX: 200, clientY: y });
      const e = new TouchEvent(type, { touches: type === 'touchend' ? [] : [t], changedTouches: [t], bubbles: true, cancelable: true });
      canvas.dispatchEvent(e);
      return e;
    };
    const from = Math.round(api.state().p * LEGS);
    finger('touchstart', 400);
    window.scrollTo(0, api.yOf((from - 1 + SCROLL.capture - 0.02) / LEGS));
    const drag = finger('touchmove', 500);
    await wait(900);
    const underFinger = api.state().held === null;
    finger('touchend', 500);
    await until(() => api.state().stop === from % LEGS - 1 && atView(from % LEGS - 1));
    say(!drag.defaultPrevented && underFinger && api.state().stop === from % LEGS - 1 && atView(from % LEGS - 1), 'a finger: not held back, nothing moves while it is down, and pulled in to the stop before once it lets go');
  } catch (error) { console.log('test skip finger: ' + (error as Error).message); }

  // 10. Rest: with nobody touching the page, nothing is drawn. Nor while the tab is hidden.
  await wait(1500);
  api.sleepNow();
  await wait(700);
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

  // 11. Last, because it leaves the page: with a window open, its link opens the section's page.
  key('2'); await until(() => api.state().zoom === 1);
  const full = desk.querySelector<HTMLElement>('a[href="/projects"]');
  say(api.state().window === 'projects' && !!full, 'key 2: Projects open, with its link to /projects');
  console.log('test done: ' + passed + ' ok, ' + failed + ' failed (one more follows: the link)');
  full?.click();
  await wait(2500);
  console.log('test ' + (location.pathname === '/projects' ? 'ok  ' : 'FAIL') + ' the link: the page is now ' + location.pathname + ', scroll restoring is back to "' + history.scrollRestoration + '"');
}

// The same page for people who asked for less motion: no gliding, only cuts between stops.
async function runCalm({ api, say, key, flick, at, done }: { api: DevApi; say: Say; key: (k: string) => void; flick: (peak: number, way?: number) => Promise<boolean>; at: (index: number, lap?: number) => boolean; done: () => void }) {
  const { fader, desk } = api.elements;
  console.log('test: less motion is on (' + (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'the browser says so' : 'asked for with calm=1') + ')');
  const places = new Set<number>(), zooms = new Set<number>();
  let covered = false;
  const watch = setInterval(() => { const s = api.state(); places.add(+(s.p * LEGS).toFixed(2)); zooms.add(s.zoom); if (fader.style.opacity === '1') covered = true; }, 4);
  for (let i = 1; i <= LEGS; i++) { key('ArrowDown'); await wait(450); }
  say(at(0, 1) && covered, 'arrow down seven times: once round, back at the wide view');
  key('ArrowUp'); await wait(450);
  say(at(6), 'arrow up: one stop back, the projector');
  await flick(110); await wait(400);
  say(at(0, 1), 'one flick of the wheel: one stop on, and no further');
  key('5'); await wait(600);
  say(api.state().stop === 4, 'key 5: the turntable');
  key('1'); await wait(700);
  say(api.state().open === 'desk' && api.state().zoom === 1 && !desk.hidden, 'key 1: the close view with About open');
  document.getElementById('desk-leave')!.click(); await wait(700);
  say(api.state().zoom === 0 && api.state().stop === 1, 'Back to the room: at the stop');
  key('7'); await wait(700); key('Enter'); await wait(1200);
  say(api.state().open === 'films' && api.state().zoom === 1, 'the projector: straight to the films');
  key('Escape'); await wait(900);
  key('3'); await wait(700); key('Enter'); await wait(700);
  api.elements.journal.querySelector<HTMLElement>('[data-entry]:not([target])')?.click(); await wait(200);
  say(!!api.elements.journal.querySelector('[data-live] [data-heading]') && !api.elements.journal.querySelector('[data-forward]'), 'the journal: the entry is there at once, with no page turning');
  key('Escape'); await wait(400); key('Escape'); await wait(700);
  clearInterval(watch);
  say([...places].every((x) => Number.isInteger(x)) && [...zooms].every((z) => z === 0 || z === 1), 'no place between two stops and no half-way zoom was ever shown (' + [...places].join(', ') + '; ' + [...zooms].join(', ') + ')');
  api.sleepNow();
  await wait(700);
  const before = api.state().pictures;
  await wait(2000);
  say(api.state().pictures === before, 'at rest: no picture drawn in 2 s, so the glow holds still');
  done();
}
