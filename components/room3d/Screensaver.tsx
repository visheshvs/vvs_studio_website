'use client';
// The studio computer's screensaver: after a minute without a touch, the light through leaves that
// the projector throws on the wall (lib/leafLight.ts) fills the screen, in the light the room is in.
// The first move, key or tap brings the desktop back and does nothing else. No three.js here.
import { useEffect, useRef, useState } from 'react';
import { LEAVES } from '@/lib/leafLight';
import type { Light } from './scene/room.js';
import styles from './desk.module.css';

const IDLE = 60; // seconds
const COLOURS = { day: { shade: [0.5, 0.44, 0.37], sun: [1, 0.93, 0.76] }, evening: { shade: [0.1, 0.065, 0.085], sun: [0.93, 0.6, 0.33] } };
const VERTEX = 'attribute vec2 p; varying vec2 vUv; void main() { vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }';
const FRAGMENT = `precision highp float;
uniform float uTime; uniform float uAspect; uniform vec3 uShade; uniform vec3 uSun; varying vec2 vUv;
${LEAVES}
void main() {
  float light = leaves((vUv - 0.5) * vec2(uAspect / 1.7778, 1.0) + 0.5);
  gl_FragColor = vec4(mix(uShade, uSun, light), 1.0);
}`;

// Development only: ?idle=2 waits two seconds instead.
const wait = () => (process.env.NODE_ENV !== 'production' && Number(new URLSearchParams(window.location.search).get('idle'))) || IDLE;

export default function Screensaver({ open, light }: { open: boolean; light: Light }) {
  const [on, setOn] = useState(false);
  if (on && !open) setOn(false);

  useEffect(() => {
    if (!open) return;
    let timer = 0;
    const rest = () => { window.clearTimeout(timer); timer = window.setTimeout(() => { if (document.hidden) rest(); else setOn(true); }, wait() * 1000); };
    const since = performance.now();
    const touched = (e: Event) => {
      if (on) {
        // The mouse is reported once by itself when the picture appears under it.
        if (e.type === 'pointermove' && (performance.now() - since < 600 || !((e as PointerEvent).movementX || (e as PointerEvent).movementY))) return;
        if (e.type === 'keydown') { e.preventDefault(); e.stopPropagation(); }
        setOn(false);
      } else rest();
    };
    if (!on) rest();
    const kinds = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'];
    for (const kind of kinds) window.addEventListener(kind, touched, { capture: true, passive: kind !== 'keydown' });
    return () => { window.clearTimeout(timer); for (const kind of kinds) window.removeEventListener(kind, touched, { capture: true }); };
  }, [open, on]);

  return on ? <Leaves light={light} /> : null;
}

function Leaves({ light }: { light: Light }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current!, gl = el.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
    if (!gl) return; // the plain colour behind it stays
    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader);
    }
    gl.linkProgram(program); gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(program, 'p');
    gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    const at = (name: string) => gl.getUniformLocation(program, name);
    const { shade, sun } = COLOURS[light], time = at('uTime'), aspect = at('uAspect');
    gl.uniform3fv(at('uShade'), shade); gl.uniform3fv(at('uSun'), sun);
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    const draw = (now: number) => {
      // Half the window's size is plenty: there is no sharp edge in it.
      const w = Math.max(2, el.clientWidth >> 1), h = Math.max(2, el.clientHeight >> 1);
      if (el.width !== w || el.height !== h) { el.width = w; el.height = h; gl.viewport(0, 0, w, h); }
      gl.uniform1f(aspect, w / h); gl.uniform1f(time, still ? 40 : (now / 1000) % 3600);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!still) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [light]);
  return <div className={styles.saver} data-saver data-light={light} aria-hidden="true"><canvas ref={canvas} /></div>;
}
