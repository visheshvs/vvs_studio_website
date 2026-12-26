'use client';
// The Camera on the studio computer. It shows what the monitor's own camera would see: the room,
// from the monitor's side (a picture taken there, day and evening). A visitor can turn on their own
// camera in its place and take a photo of themselves. The photo is made in this browser and goes
// nowhere: the website keeps nothing. It can be downloaded to the device (`onSaved` lets the desktop
// say so), and is gone when the window is closed.
import { useCallback, useEffect, useRef, useState } from 'react';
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

  const take = () => {
    const el = video.current;
    if (!el || !el.videoWidth) return;
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    canvas.width = el.videoWidth; canvas.height = el.videoHeight;
    if (!ctx) return;
    // As in a mirror, the way it was seen while posing.
    ctx.translate(canvas.width, 0); ctx.scale(-1, 1);
    ctx.drawImage(el, 0, 0);
    canvas.toBlob((blob) => { if (blob) setPhoto(URL.createObjectURL(blob)); }, 'image/jpeg', 0.92);
  };

  return (
    <div className={styles.camera}>
      <div className={styles.finder}>
        {photo
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={photo} alt="The photo you took" />
          : live ? <video ref={video} muted playsInline aria-label="Your camera" />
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
            <button type="button" className={styles.pill} onClick={stop}>Turn camera off</button>
          </>
        ) : able ? <button type="button" className={styles.pill} disabled={asking} onClick={start}>{asking ? 'Waiting for the camera' : 'Use my camera'}</button>
          : <p>This browser has no camera to offer.</p>}
        <p className={styles.fine} role="status">{trouble ?? (photo ? 'This website saves nothing. Save photo downloads it to your device.' : able ? 'This website saves nothing: your photo is made on your device, and you can download it there.' : '')}</p>
      </div>
    </div>
  );
}
