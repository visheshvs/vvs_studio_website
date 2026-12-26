'use client';

// The dip to dark between the studio room and a page. The room asks to leave, the veil
// closes while the camera pushes in, the page changes behind it, then the veil lifts.
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

export const LEAVE_ROOM = 'studio:leave-room';
// a little shorter than the camera push in studio-room.module.css, so the page changes in the dark
const PUSH_IN = 560;
// how long to wait for the page to change before giving up and showing the room again
export const GIVE_UP = 5000;

export default function RoomVeil() {
  const pathname = usePathname();
  const router = useRouter();
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    let timer: number | undefined;
    let giveUp: number | undefined;
    const leave = (event: Event) => {
      const href = (event as CustomEvent<string>).detail;
      setClosed(true);
      window.clearTimeout(timer);
      window.clearTimeout(giveUp);
      // only if the visitor is still where they clicked (they may have gone Back meanwhile)
      const from = window.location.pathname;
      timer = window.setTimeout(() => window.location.pathname === from && router.push(href), PUSH_IN);
      // never leave the screen dark if the page did not change
      giveUp = window.setTimeout(() => setClosed(false), GIVE_UP);
    };
    window.addEventListener(LEAVE_ROOM, leave);
    return () => {
      window.removeEventListener(LEAVE_ROOM, leave);
      window.clearTimeout(timer);
      window.clearTimeout(giveUp);
    };
  }, [router]);

  // arrived (or went back): lift the veil
  useEffect(() => setClosed(false), [pathname]);

  return <div className="room-veil" data-closed={closed} aria-hidden="true" />;
}
