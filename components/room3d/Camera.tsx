'use client';
// The Camera on the studio computer. It shows what the monitor's own camera would see: the room,
// from the monitor's side (a picture taken there, day and evening). A visitor can turn on their own
// camera in its place and take a photo of themselves. The photo is made in this browser and goes
// nowhere: the website keeps nothing. It can be downloaded to the device (`onSaved` lets the desktop
// say so), and is gone when the window is closed.
// While the camera is on, the visitor is taken out of their own background and stood in the room
// instead (cutout.ts), as the monitor's camera would see them. They can have their own background
// back, and get it anyway where the device cannot do the finding.
import { useCallback, useEffect, useRef, useState } from 'react';
import { loadCutout, type Cutout } from './cutout';
import styles from './apps.module.css';

const ROOM = { day: '/images/room/from-monitor-day.jpg', evening: '/images/room/from-monitor-evening.jpg' };

// `on`: the computer is open and this window is not put away. Otherwise the camera is let go of.
export default function Camera({ light, on, onSaved }: { light: 'day' | 'evening'; on: boolean; onSaved?: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [live, setLive] = useState(false);
  const [asking, setAsking] = useState(false);
  const [trouble, setTrouble] = useState<string | null>(null);
  const [photo, setPhoto] = useState<string | null>(null); // an address of the photo, in this browser only
  const [able, setAble] = useState(false);
  // The room behind the visitor: whether they want it, and how far the finding of them has got.
  const stage = useRef<HTMLCanvasElement>(null);
  const [inRoom, setInRoom] = useState(true);
  const [cut, setCut] = useState<'waiting' | 'ready' | 'failed'>('waiting');
  const cutout = useRef<Cutout | null>(null);
  useEffect(() => setAble(!!navigator.mediaDevices?.getUserMedia), []);

  const stop = useCallback(() => {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    setLive(false);
  }, []);
  useEffect(() => { if (!on) stop(); }, [on, stop]);
  useEffect(() => stop, [stop]);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);

  const start = async () => {
    setTrouble(null); setAsking(true);
    try {
      const got = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      stream.current = got;
      setLive(true);
    } catch (error) {
      const name = (error as Error).name;
      setTrouble(name === 'NotAllowedError' ? 'The camera was not allowed. Your browser\u2019s settings for this site can allow it.'
        : name === 'NotFoundError' ? 'No camera was found on this device.' : 'The camera could not be started.');
    } finally { setAsking(false); }
  };
  // The video element is only there once `live` is true: then it is given the camera.
  useEffect(() => {
    const el = video.current;
    if (!live || !el || !stream.current) return;
    el.srcObject = stream.current;
    el.play().catch(() => {});
  }, [live, photo]);

  // The finding is fetched the first time the camera is on with the room wanted.
  useEffect(() => {
    if (!live || !inRoom || cut !== 'waiting') return;
    let gone = false;
    loadCutout().then((found) => { if (!gone) { cutout.current = found; setCut('ready'); } }, () => { if (!gone) setCut('failed'); });
    return () => { gone = true; };
  }, [live, inRoom, cut]);
  const staged = live && inRoom && cut === 'ready';
  // Each new picture from the camera: the room, then the visitor over it, as in a mirror.
  useEffect(() => {
    const el = video.current, canvas = stage.current, find = cutout.current;
    if (!staged || photo || !el || !canvas || !find) return;
    const ctx = canvas.getContext('2d'), alone = document.createElement('canvas'), aloneCtx = alone.getContext('2d');
    if (!ctx || !aloneCtx) { setCut('failed'); return; }
    const room = new Image();
    room.src = ROOM[light];
    let frame = 0, last = -1;
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const w = el.videoWidth, h = el.videoHeight;
      if (!w || el.readyState < 2 || el.currentTime === last) return;
      last = el.currentTime;
      let mask: HTMLCanvasElement | null = null;
      try { mask = find(el, now); } catch { cancelAnimationFrame(frame); setCut('failed'); return; }
      if (!mask) return;
      if (canvas.width !== w || canvas.height !== h) { canvas.width = alone.width = w; canvas.height = alone.height = h; }
      aloneCtx.globalCompositeOperation = 'copy';
      aloneCtx.drawImage(el, 0, 0, w, h);
      aloneCtx.globalCompositeOperation = 'destination-in';
      aloneCtx.drawImage(mask, 0, 0, w, h);
      if (room.complete && room.naturalWidth) {
        const scale = Math.max(w / room.naturalWidth, h / room.naturalHeight), rw = room.naturalWidth * scale, rh = room.naturalHeight * scale;
        ctx.drawImage(room, (w - rw) / 2, (h - rh) / 2, rw, rh);
      } else { ctx.fillStyle = '#101114'; ctx.fillRect(0, 0, w, h); }
      ctx.save(); ctx.translate(w, 0); ctx.scale(-1, 1); ctx.drawImage(alone, 0, 0); ctx.restore();
      canvas.dataset.drawn = 'true';
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [staged, photo, light]);

  const take = () => {
    const el = video.current;
    if (!el || !el.videoWidth) return;
    const keep = (blob: Blob | null) => { if (blob) setPhoto(URL.createObjectURL(blob)); };
    if (staged && stage.current?.dataset.drawn) { stage.current.toBlob(keep, 'image/jpeg', 0.92); return; }
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    canvas.width = el.videoWidth; canvas.height = el.videoHeight;
    if (!ctx) return;
    // As in a mirror, the way it was seen while posing.
    ctx.translate(canvas.width, 0); ctx.scale(-1, 1);
    ctx.drawImage(el, 0, 0);
    canvas.toBlob(keep, 'image/jpeg', 0.92);
  };

  return (
    <div className={styles.camera}>
      <div className={styles.finder}>
        {photo
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={photo} alt="The photo you took" />
          : live ? <><video ref={video} muted playsInline aria-label="Your camera" />{staged && <canvas ref={stage} aria-label="You, in the studio" />}</>
          // eslint-disable-next-line @next/next/no-img-element
          : <img src={ROOM[light]} alt="The studio seen from the monitor: the gallery wall, the record shelf, the table and the blue sofa, and the kitchen at the far end" />}
        {!photo && !live && <p className={styles.caption}>The room, from where the monitor stands</p>}
      </div>
      <div className={styles.shutter}>
        {photo ? (
          <>
            <a className={styles.pill} href={photo} download="studia-medio-photo.jpg" onClick={onSaved}>Save photo</a>
            <button type="button" className={styles.pill} onClick={() => setPhoto(null)}>Take another</button>
          </>
        ) : live ? (
          <>
            <button type="button" className={styles.release} aria-label="Take photo" title="Take photo" onClick={take} />
            {cut !== 'failed' && <button type="button" className={styles.pill} aria-pressed={inRoom} onClick={() => setInRoom(!inRoom)}>{inRoom ? 'Show my own background' : 'Put the room behind me'}</button>}
            <button type="button" className={styles.pill} onClick={stop}>Turn camera off</button>
          </>
        ) : able ? <button type="button" className={styles.pill} disabled={asking} onClick={start}>{asking ? 'Waiting for the camera' : 'Use my camera'}</button>
          : <p>This browser has no camera to offer.</p>}
        <p className={styles.fine} role="status">{trouble ?? (photo ? 'This website saves nothing. Save photo downloads it to your device.'
          : live && inRoom && cut === 'waiting' ? 'Putting the room behind you. One moment.'
          : live && cut === 'failed' ? 'The room could not be put behind you on this device, so this is your camera as it is. This website saves nothing.'
          : able ? 'This website saves nothing: your photo is made on your device, and you can download it there.' : '')}</p>
      </div>
    </div>
  );
}
