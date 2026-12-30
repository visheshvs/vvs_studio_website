// The Pages view's first picture, stirred: the still of the room, drawn with a small shader that bends
// it a little. The plants, the vine and the curtains sway, the paper lamp swings, the light on the wall
// moves with the leaves, the cup steams, and the room turns slightly with the pointer. Day and evening
// fade into one another. It needs no three.js, and where it cannot run the still picture simply stays.
//
// The places in the shader are shares of the picture (public/images/room/room-day.jpg), from its top
// left corner. After a change to the room that moves these things, move them here too.
import { stills } from '@/lib/studioHotspots';
import type { LightChoice } from '@/lib/light';

const VERTEX = 'attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';
const FRAGMENT = `precision highp float;varying vec2 v;uniform sampler2D day,eve;uniform float t,mixed;uniform vec2 ptr,crop;
float spot(vec2 p,vec2 c,vec2 r){vec2 d=(p-c)/r;return smoothstep(1.,.35,length(d));}
float box(vec2 p,vec2 a,vec2 b,float s){vec2 q=smoothstep(a-s,a+s,p)*(1.-smoothstep(b-s,b+s,p));return q.x*q.y;}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1,0),vec2(127.1,311.7)),dot(i+vec2(0,1),vec2(127.1,311.7)),dot(i+vec2(1,1),vec2(127.1,311.7))))*43758.5);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
void main(){
  vec2 far=vec2(.47,.42);
  vec2 p=(v-.5)*crop+.5;
  float near=smoothstep(.0,1.,max(abs(p.x-far.x)/.53,abs(p.y-far.y)/.58));
  p=far+(p-far)*(.975+.008*sin(t*.21));
  p-=vec2(ptr.x*.011,ptr.y*.007)*near+vec2(sin(t*.17)*.0035,0.)*near;
  vec2 q=p; float w=sin(t*.9)+.5*sin(t*1.7+1.3);
  float tree=spot(q,vec2(.825,.40),vec2(.115,.145));
  p+=tree*vec2(.0026*w+.0016*sin(t*2.1+q.y*46.+q.x*30.),.0016*sin(t*1.6+q.x*52.));
  float vine=box(q,vec2(.503,.36),vec2(.545,.53),.012)*smoothstep(.34,.53,q.y);
  p.x+=vine*.0034*sin(t*1.1+q.y*22.);
  float palm=spot(q,vec2(.63,.45),vec2(.04,.065));
  p+=palm*vec2(.0022*sin(t*1.2+q.y*40.),.0009*sin(t*1.5+q.x*60.));
  float cur=box(q,vec2(.098,.25),vec2(.165,.70),.012)*smoothstep(.26,.70,q.y);
  p.x+=cur*.0032*sin(t*.7+q.y*9.);
  float lamp=spot(q,vec2(.646,.365),vec2(.036,.062));
  p.x+=lamp*.0024*sin(t*.8);
  float bush=box(q,vec2(.405,.375),vec2(.50,.44),.008);
  p+=bush*vec2(.0014*sin(t*1.3+q.x*90.),.0011*sin(t*1.1+q.x*70.));
  vec3 d=texture2D(day,p).rgb,e=texture2D(eve,p).rgb;
  float leaf=spot(q,vec2(.79,.455),vec2(.055,.10));
  float dap=n(q*vec2(74.,60.)+vec2(t*.22+w*.18,t*.13))*.6+n(q*vec2(140.,110.)-vec2(t*.3,w*.25))*.4;
  d*=1.+leaf*(dap-.5)*.34; e*=1.+leaf*(dap-.5)*.42;
  float sun=n(vec2(t*.11,q.x*1.6+q.y));
  d*=.955+.09*sun;
  float screen=box(q,vec2(.312,.427),vec2(.379,.471),.002);
  d+=screen*.05*sin(t*.5+q.x*60.+q.y*40.); e+=screen*.07*sin(t*.5+q.x*60.+q.y*40.);
  float sign=box(q,vec2(.168,.355),vec2(.22,.41),.004);
  e+=sign*vec3(.10,.05,.01)*(sin(t*1.4)+.6*step(.93,n(vec2(t*3.,1.))));
  e*=1.+spot(q,vec2(.13,.46),vec2(.28,.42))*.035*sin(t*.6);
  float up=(.532-q.y)/.05; vec2 cup=vec2(.4635+.0022*sin(q.y*190.+t*1.6)*up,.0);
  float steam=smoothstep(.0045,.0,abs(q.x-cup.x))*smoothstep(0.,.25,up)*(1.-smoothstep(.4,1.,up))*n(vec2(q.x*300.,q.y*120.+t*1.4));
  vec3 c=mix(d,e,mixed)+steam*.13;
  gl_FragColor=vec4(c,1.);
}`;

export type Cover = { light: (light: LightChoice) => void; stop: () => void };

export function startCover(canvas: HTMLCanvasElement, start: LightChoice, onDrawn: () => void): Cover | null {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
  const program = gl?.createProgram();
  if (!gl || !program || gl.isContextLost()) return null;
  for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(kind);
    if (!shader) return null;
    gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, 'a');
  gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const place = (name: string) => gl.getUniformLocation(program, name), u = { t: place('t'), mixed: place('mixed'), ptr: place('ptr'), crop: place('crop') };
  gl.uniform1i(place('day'), 0); gl.uniform1i(place('eve'), 1);

  let raf = 0, last = 0, seen = true, light = start, mixed = start === 'evening' ? 1 : 0, x = 0, y = 0, toX = 0, toY = 0, drawn = false, over = false;
  const asked = { day: false, evening: false }, ready = { day: false, evening: false };
  // The other light's picture is fetched only when it is asked for.
  const fetchPicture = (which: LightChoice) => {
    if (asked[which]) return;
    asked[which] = true;
    const image = new Image();
    image.onload = () => {
      if (over || gl.isContextLost()) return;
      gl.activeTexture(which === 'day' ? gl.TEXTURE0 : gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
      for (const [key, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
      ready[which] = true;
      if (!drawn) mixed = which === 'evening' ? 1 : 0;
      wake();
    };
    image.src = stills.wide[which];
  };
  const draw = (now: number) => {
    raf = 0;
    if (!seen || over || !(ready.day || ready.evening)) return;
    const step = Math.min(0.1, (now - last) / 1000 || 0), sharp = Math.min(1.5, window.devicePixelRatio || 1);
    last = now;
    const w = Math.round(canvas.clientWidth * sharp), h = Math.round(canvas.clientHeight * sharp);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    const shape = w / h / stills.wide.ratio, goal = ready[light] ? Number(light === 'evening') : mixed;
    mixed += (goal - mixed) * Math.min(1, step * 2.4); x += (toX - x) * Math.min(1, step * 2.5); y += (toY - y) * Math.min(1, step * 2.5);
    gl.uniform2f(u.crop, Math.min(1, shape), Math.min(1, 1 / shape)); gl.uniform1f(u.t, now / 1000 % 3600); gl.uniform1f(u.mixed, mixed); gl.uniform2f(u.ptr, x, y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!drawn) { drawn = true; onDrawn(); }
    raf = requestAnimationFrame(draw);
  };
  const wake = () => { if (!raf) raf = requestAnimationFrame(draw); };
  const onMove = (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; toX = e.clientX / window.innerWidth * 2 - 1; toY = e.clientY / window.innerHeight * 2 - 1; };
  const watcher = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; if (seen) wake(); });
  watcher.observe(canvas);
  window.addEventListener('pointermove', onMove, { passive: true });
  fetchPicture(start);
  return {
    light: (next) => { light = next; fetchPicture(next); wake(); },
    stop: () => { over = true; cancelAnimationFrame(raf); watcher.disconnect(); window.removeEventListener('pointermove', onMove); },
  };
}
