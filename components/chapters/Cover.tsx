'use client';
import { useEffect, useRef, useState } from 'react';
import PanelPicture from '@/components/pages/PanelPicture';
import { stills } from '@/lib/studioHotspots';
import { useLight } from '@/lib/useLight';
import { startCover, type Cover as Moving } from './stir';

// The still picture of the room, and over it the same one moving. It stays still for people who asked
// for less motion.
export default function Cover({ active }: { active: boolean }) {
  const { light } = useLight();
  const canvas = useRef<HTMLCanvasElement>(null), moving = useRef<Moving | null>(null), now = useRef(light);
  const [drawn, setDrawn] = useState(false);
  useEffect(() => { now.current = light; moving.current?.light(light); }, [light]);
  useEffect(() => {
    if (!active || !canvas.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = canvas.current, lost = () => setDrawn(false);
    moving.current = startCover(el, now.current, () => setDrawn(true));
    el.addEventListener('webglcontextlost', lost);
    return () => { moving.current?.stop(); moving.current = null; el.removeEventListener('webglcontextlost', lost); };
  }, [active]);
  return <><PanelPicture day={stills.wide.day} evening={stills.wide.evening} at="50% 50%" /><canvas ref={canvas} aria-hidden="true" data-on={drawn || undefined} /></>;
}
