'use client';

// The only door to three.js. RoomShell loads this file in the browser, and only after it has
// decided this device gets the 3D room, so no other page (and no device that stays on the
// picture) downloads the 3D code. It starts the room when it appears and undoes all of it
// when it goes.
import { useEffect, useRef, type RefObject } from 'react';
import { startRoom, type RoomElements, type RoomHandle, type RoomOptions } from './engine';

export type RoomCanvasProps = Omit<RoomOptions, 'elements' | 'params' | 'hash'> & {
  className: string;
  elements: () => Omit<RoomElements, 'mount'> | null;
  handle: RefObject<RoomHandle | null>;
};

export default function RoomCanvas({ className, elements, handle, ...options }: RoomCanvasProps) {
  const mount = useRef<HTMLDivElement>(null);
  // What the room is told when it starts. Later changes reach it through `handle`, not by
  // starting it again.
  const first = useRef(options);

  useEffect(() => {
    const rest = elements();
    if (!mount.current || !rest) return;
    let room: RoomHandle | null = null;
    try {
      room = startRoom({
        ...first.current,
        elements: { ...rest, mount: mount.current },
        params: new URLSearchParams(window.location.search),
        hash: window.location.hash,
      });
    } catch (error) {
      // Building the room or its shaders failed: the picture stays.
      mount.current.replaceChildren();
      first.current.onFail('error', error);
    }
    handle.current = room;
    return () => {
      handle.current = null;
      room?.dispose();
    };
  }, [elements, handle]);

  return <div ref={mount} className={className} aria-hidden="true" />;
}
