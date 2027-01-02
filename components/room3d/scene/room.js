// The studio room, in the "matte miniature" look: four walls of a real living room, with five
// stops a visitor can go to (computer, notebook, shelf, turntable, projector).
//
// Everything here is made in code: shapes, textures (drawn on canvases), labels and text.
// There is no page code in this file. Sizes are in metres, y is up, the far wall is the
// plane z = 0 and the room opens towards +z, where the visitor stands. The window wall is on
// the left (x = ROOM.left) and the record console and projector are on the right.
//
// How the soft look is made with live lights:
//   - every edge is rounded at a real-world size, so it catches a highlight,
//   - materials are matte and carry small canvas-drawn variation in colour, roughness and relief,
//   - one warm "sun" light is shaped by a blurred picture of the window panes, so daylight falls
//     in a soft window-shaped patch; a second wide light gives the big soft shadows,
//   - the room's own materials filter their shadows with more samples than three.js does,
//   - hand-placed contact shadows darken every place where two things meet.
//
// Nothing here needs a still camera: the picture while moving is the finished picture.
// The set of lights never changes (a light that is off has strength 0), so switching day and
// evening only writes numbers and never makes three.js rebuild its shaders.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
// site: three tables of plain numbers kept in lib/, where `npm test` can check them: where the
// things on the record console stand, where the desktop's icons are, where the photobooks stand.
import { consoleTop, DECK as DECK_SIZE } from '../../../lib/roomLayout.ts';
import { dockPlaces, iconBox, ICON_LABEL } from '../../../lib/roomDesktop.ts';
import { ROW, rowPlaces, rowSize, rowTakes, rowThick } from '../../../lib/roomBooks.ts';
import { LEAVES } from '../../../lib/leafLight.ts';
import { LOGO } from '../../../lib/logo.ts';
import { coverCrop, pickForDay } from '../../../lib/roomPictures.ts';
import { BAR, boxOf, cornersOf, hexOf, MATS, matOf, WALL } from '../../../lib/galleryWall.ts';
import { paintWallpaper } from '../../../lib/roomWallpaper.ts'; // shared with the page's own desktop

// ---------------------------------------------------------------------------------------------
// Palette
// ---------------------------------------------------------------------------------------------

export const PALETTE = {
  wall: '#efe4d0',
  trim: '#f4efe4',
  floor: '#4a3529',
  oak: '#ba946a',
  oakPale: '#cdaa7e',
  walnut: '#6e4a31',
  cream: '#ebe4d3',       // computer and keyboard plastic
  graphite: '#2b2a2c',
  mustard: '#d9a62e',     // lamp enamel
  brass: '#c2a15a',
  rust: '#b5573a',
  terracotta: '#c77a52',
  sage: '#8d9c7a',
  forest: '#3f5d4a',
  teal: '#3f6466',
  navy: '#26335a',
  dustyBlue: '#8199ad',
  burgundy: '#7c2f33',
  plum: '#5d3a4c',
  blush: '#dcaa9b',
  oat: '#d8caa9',
  charcoal: '#3a3a3c',
  olive: '#7c7b47',
  // The journal's "paper, ink and tape" colours.
  paper: '#f4ecd8',
  paperSlip: '#f7f0dd',
  ink: '#1d2440',
  red: '#9c2f28',
  tape: '#d9bd85',
  notebookCover: '#16264f',
  leaf: '#5f7f55',
  leafDark: '#3e5a42',
  kraft: '#c2a175',
  honey: '#c9954f',
  teak: '#a86a3d',
  drape: '#55705a',
  sofa: '#24376f',
  stoolRed: '#c8362c',
  birch: '#dcc49c',       // the speakers
  figLeaf: '#55864b',
  monstera: '#3f6f3d',
};

// ---------------------------------------------------------------------------------------------
// Quality: everything a phone may need to turn down, in one place
// ---------------------------------------------------------------------------------------------

// `shadowTaps` is the number of samples the soft shadow filter takes; the map sizes are the
// shadow pictures of the sun, the sky light, the desk lamp and the paper lantern (the lantern
// shines all round, so it draws six of them). On a phone the lamp and the lantern cast no
// shadow: the lantern's is looked up in every pixel of the room, in daylight too. `anisotropy`
// is the most that any drawn picture may ask for (how sharp it stays seen at a flat angle,
// as the floor and the rug are).
export const QUALITY = {
  high: { shadowTaps: 16, sunMap: 2048, skyMap: 2048, lampMap: 1024, lanternMap: 1024, anisotropy: 16, pageSize: 1024 },
  low: { shadowTaps: 6, sunMap: 1024, skyMap: 1024, lampMap: 512, lanternMap: 256, lampShadow: false, lanternShadow: false, anisotropy: 4, pageSize: 768, textureScale: 0.5 },
};

// ---------------------------------------------------------------------------------------------
// Renderer settings the look depends on
// ---------------------------------------------------------------------------------------------

// Tone mapping, colour space and shadow settings the look depends on.
// Nothing global in three.js is changed here.
export function setupRenderer(renderer) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = true; // each light here caches its own shadow picture instead
}

// three.js filters soft shadows with 5 samples, which turns into visible speckle once the
// blur radius is as wide as this room needs. The room's own materials use a copy of that
// shader chunk with a loop of SOFT_SHADOW_TAPS samples instead. The copy is made per
// material (see soften), so nothing else on the page that uses three.js is touched. It is
// written against three.js 0.188.0; if the chunk ever changes, the pattern stops matching and
// the stock filter is used, which only makes wide shadows a little grainier.
let softShadowChunk = null;
function softShadowSource() {
  if (softShadowChunk) return softShadowChunk;
  const pattern = /shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0, 5, phi \)[\s\S]*?\) \* 0\.2;/;
  const loop = `shadow = 0.0;
        for ( int i = 0; i < SOFT_SHADOW_TAPS; i ++ ) {
          shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, SOFT_SHADOW_TAPS, phi ) * radius, shadowCoord.z ) );
        }
        shadow /= float( SOFT_SHADOW_TAPS );`;
  // The lantern is a point light, which has its own loop of 5 samples: widen that as well, or
  // its shadows are the only hard ones in the room.
  const pointPattern = /for \( int i = 0; i < 5; i \+\+ \) \{(\s*)vec2 offset = vogelDiskSample\( i, 5, phi \);([\s\S]*?)shadow \*= 0\.2;/;
  softShadowChunk = THREE.ShaderChunk.shadowmap_pars_fragment.replace(pattern, loop).replace(pointPattern,
    'for ( int i = 0; i < SOFT_SHADOW_TAPS; i ++ ) {$1vec2 offset = vogelDiskSample( i, SOFT_SHADOW_TAPS, phi );$2shadow /= float( SOFT_SHADOW_TAPS );');
  return softShadowChunk;
}

// Gives a lit material the wider shadow filter. `extra(shader)` can patch the shader further
// (the books use it); `key` must then name that patch, because three.js shares compiled
// programs between materials whose key is the same.
function soften(material, taps, extra = null, key = '') {
  material.defines = Object.assign(material.defines || {}, { SOFT_SHADOW_TAPS: taps });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <shadowmap_pars_fragment>', softShadowSource());
    if (extra) extra(shader);
  };
  material.customProgramCacheKey = () => 'soft-shadows:' + key;
  return material;
}

// ---------------------------------------------------------------------------------------------
// Small helpers: random numbers, noise, canvases, matrices
// ---------------------------------------------------------------------------------------------

// A seeded random source, so the room is the same on every load.
function makeRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth value noise that repeats every (px, py) cells, so textures tile without a seam.
function makeNoise(seed) {
  const N = 256;
  const rand = makeRandom(seed);
  const table = new Float32Array(N * N);
  for (let i = 0; i < table.length; i++) table[i] = rand();
  const wrap = (v, p) => ((v % p) + p) % p;
  return (x, y, px, py) => {
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const fx = x - x0, fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const xa = wrap(x0, px) % N, xb = wrap(x0 + 1, px) % N;
    const ya = (wrap(y0, py) % N) * N, yb = (wrap(y0 + 1, py) % N) * N;
    const top = table[ya + xa] + (table[ya + xb] - table[ya + xa]) * sx;
    const bottom = table[yb + xa] + (table[yb + xb] - table[yb + xa]) * sx;
    return top + (bottom - top) * sy;
  };
}

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// On phones the big drawn pictures (2048 pixels and up: book spines, the view outside) are
// halved before they go to the graphics card. buildCorner sets this for the time it builds.
let textureScale = 1;
// The most anisotropy a picture gets, whatever it asks for: buildCorner sets it from the quality.
// (It is not put back afterwards: pictures that are made later, when a photo arrives, obey it too.)
let maxAnisotropy = 16;

function toTexture(canvas, { srgb = true, repeat = false, anisotropy = 8 } = {}) {
  if (textureScale < 1 && Math.max(canvas.width, canvas.height) >= 2048) {
    const small = makeCanvas(Math.round(canvas.width * textureScale), Math.round(canvas.height * textureScale));
    small.getContext('2d').drawImage(canvas, 0, 0, small.width, small.height);
    canvas = small;
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = Math.min(anisotropy, maxAnisotropy);
  return texture;
}

// Fills a canvas pixel by pixel. `shade(u, v, x, y)` returns [r, g, b] in 0..255.
function paintPixels(canvas, shade) {
  const ctx = canvas.getContext('2d');
  const { width, height } = canvas;
  const image = ctx.createImageData(width, height);
  const data = image.data;
  let i = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const c = shade(x / width, y / height, x, y);
      data[i++] = c[0]; data[i++] = c[1]; data[i++] = c[2]; data[i++] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler();

// A placement: position, then rotation (radians, XYZ order), then scale.
function at(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  _p.set(x, y, z);
  _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ'));
  _s.set(sx, sy, sz);
  return new THREE.Matrix4().compose(_p, _q, _s);
}

// A placement inside a parent placement.
function inside(parent, ...args) {
  return parent.clone().multiply(at(...args));
}

// A placement that stands a y-axis shape (a cylinder, say) between two points.
function between(a, b) {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
  const dir = to.clone().sub(from);
  const length = dir.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const mid = from.clone().add(to).multiplyScalar(0.5);
  return { matrix: new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1)), length };
}

const mixHex = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();

// ---------------------------------------------------------------------------------------------
// Textures, all drawn here
// ---------------------------------------------------------------------------------------------

// Straight-grained wood, glued up from four boards per tile so wide tops show faint joints.
// Returns a colour map (the material's colour tints it), its average colour, and a "relief"
// map whose red channel is height (for bump) and green channel is roughness.
function drawWood(seed) {
  const W = 1024, H = 512, BOARDS = 4;
  const noise = makeNoise(seed), rand = makeRandom(seed + 3);
  const boards = [];
  for (let b = 0; b < BOARDS; b++) boards.push({ tone: 0.93 + rand() * 0.12, warm: rand(), shift: Math.floor(rand() * 50), stretch: 0.8 + rand() * 0.5 });
  const color = makeCanvas(W, H), relief = makeCanvas(W, H);
  const grain = new Float32Array(W * H);
  const sum = [0, 0, 0];
  paintPixels(color, (u, v, x, y) => {
    const bf = v * BOARDS, b = Math.min(BOARDS - 1, Math.floor(bf)), board = boards[b];
    const bv = bf - b;
    // Grain runs along u. A slow warp makes the lines wander like real boards.
    const t = v * board.stretch + board.shift + noise(u * 3, v * 4, 3, 4) * 0.035 + noise(u * 9, v * 8, 9, 8) * 0.008;
    const band = noise(u, t * 13, 1, 256) * 0.5 + noise(u * 2, t * 41, 2, 256) * 0.32 + noise(u * 3, t * 120, 3, 256) * 0.18;
    const fibre = noise(u * 4, t * 330, 4, 256);
    const pore = Math.max(0, noise(u * 22, t * 520, 22, 256) - 0.7) * 1.6;
    const joint = Math.min(1, Math.min(bv, 1 - bv) * (H / BOARDS) / 1.6);
    let g = Math.min(1, Math.max(0, band * 0.82 + fibre * 0.18));
    g = g * g * (3 - 2 * g);
    grain[y * W + x] = g - pore * 0.5 - (1 - joint) * 0.5;
    const k = board.tone * (0.9 + 0.1 * joint);
    const c = [
      (200 + 44 * g - pore * 34) * k,
      (168 + 56 * g - pore * 38) * k * (0.985 + board.warm * 0.03),
      (128 + 70 * g - pore * 38) * k * (0.95 + board.warm * 0.09),
    ];
    for (let i = 0; i < 3; i++) sum[i] += Math.pow(Math.min(255, c[i]) / 255, 2.2);
    return c;
  });
  paintPixels(relief, (u, v, x, y) => {
    const g = grain[y * W + x];
    return [128 + (g - 0.5) * 150, 200 + (0.5 - g) * 80, 0];
  });
  return {
    map: toTexture(color, { repeat: true, anisotropy: 16 }),
    relief: toTexture(relief, { srgb: false, repeat: true, anisotropy: 8 }),
    average: new THREE.Color(sum[0] / (W * H), sum[1] / (W * H), sum[2] / (W * H)),
  };
}

// Floor boards running along u. 8 boards of 0.14 m share one tile (2.24 m by 1.12 m).
function drawPlanks(seed) {
  const W = 1024, H = 512, BOARDS = 8, BOARD = H / BOARDS;
  const noise = makeNoise(seed), rand = makeRandom(seed + 5);
  const boards = [];
  for (let b = 0; b < BOARDS; b++) {
    // Each board is cut into two lengths (the second one wraps round the tile edge).
    const cuts = [rand(), rand() * 0.3 + 0.35].map((c) => (c + b * 0.37) % 1).sort((p, q) => p - q);
    boards.push({ cuts, tones: [0, 1].map(() => 0.82 + rand() * 0.2), warm: [0, 1].map(() => rand()), shift: Math.floor(rand() * 40) });
  }
  const color = makeCanvas(W, H), relief = makeCanvas(W, H);
  const height = new Float32Array(W * H);
  const sum = [0, 0, 0];
  paintPixels(color, (u, v, x, y) => {
    const b = Math.floor(y / BOARD), board = boards[b];
    const bv = (y - b * BOARD) / BOARD;
    let piece = 0, joint = 1;
    for (let c = 0; c < board.cuts.length; c++) {
      if (u > board.cuts[c]) piece = c + 1;
      joint = Math.min(joint, Math.abs(u - board.cuts[c]) * W);
    }
    piece %= 2;
    const t = bv / BOARDS + board.shift + noise(u * 4, (b + bv) * 2, 4, BOARDS * 2) * 0.012;
    const band = noise(u * 2 + piece * 7, t * 60, 2, 256) * 0.6 + noise(u * 3 + piece * 3, t * 240, 3, 256) * 0.4;
    const fibre = noise(u * 9, (b + bv) * 46, 9, BOARDS * 46);
    const g = band * 0.75 + fibre * 0.25;
    // Dark seams between boards and at the butt joints, with a soft rounded shoulder.
    const edge = Math.min(bv, 1 - bv) * BOARD;
    const seam = Math.min(1, Math.min(edge, joint) / 1.2);
    const shoulder = Math.min(1, Math.min(edge, joint) / 3.5);
    height[y * W + x] = seam * 0.75 + shoulder * 0.25 + (g - 0.5) * 0.12;
    const tone = board.tones[piece] * (0.55 + 0.45 * seam);
    const warm = board.warm[piece];
    const k = g * g * (3 - 2 * g);
    const c = [
      (196 + 50 * k) * tone,
      (160 + 62 * k) * tone * (0.97 + warm * 0.04),
      (122 + 76 * k) * tone * (0.92 + warm * 0.1),
    ];
    for (let i = 0; i < 3; i++) sum[i] += Math.pow(Math.min(255, c[i]) / 255, 2.2);
    return c;
  });
  paintPixels(relief, (u, v, x, y) => {
    const h = height[y * W + x];
    return [Math.min(255, h * 255), 190 + (1 - h) * 60, 0];
  });
  return {
    map: toTexture(color, { repeat: true, anisotropy: 16 }),
    relief: toTexture(relief, { srgb: false, repeat: true, anisotropy: 8 }),
    average: new THREE.Color(sum[0] / (W * H), sum[1] / (W * H), sum[2] / (W * H)),
  };
}

// Painted plaster: large faint clouds plus the fine stipple a paint roller leaves.
function drawPlaster(seed) {
  const S = 512;
  const noise = makeNoise(seed);
  const color = makeCanvas(S, S), relief = makeCanvas(S, S);
  paintPixels(color, (u, v) => {
    const cloud = noise(u * 3, v * 3, 3, 3) * 0.6 + noise(u * 7, v * 7, 7, 7) * 0.4;
    const fine = noise(u * 90, v * 90, 90, 90);
    const l = 255 - (1 - cloud) * 20 - fine * 5; // the clouds are the gentle unevenness of a painted wall
    return [l, l - 0.5, l - 1.5];
  });
  paintPixels(relief, (u, v) => {
    const stipple = noise(u * 120, v * 120, 120, 120) * 0.6 + noise(u * 256, v * 256, 256, 256) * 0.4;
    const cloud = noise(u * 5, v * 5, 5, 5);
    return [128 + (stipple - 0.5) * 120, 214 + cloud * 36, 0];
  });
  return {
    map: toTexture(color, { repeat: true }),
    relief: toTexture(relief, { srgb: false, repeat: true }),
  };
}

// A plain weave. `threads` is the number of thread pairs across the tile.
function drawWeave(seed, threads = 16) {
  const S = 256;
  const noise = makeNoise(seed);
  const color = makeCanvas(S, S), relief = makeCanvas(S, S);
  const shade = (u, v) => {
    const cx = u * threads, cy = v * threads;
    const ix = Math.floor(cx), iy = Math.floor(cy);
    const fx = cx - ix, fy = cy - iy;
    const over = (ix + iy) % 2 === 0;
    // The thread on top is rounded across its width and dips where it goes under.
    const across = over ? fy : fx, along = over ? fx : fy;
    const round = Math.sin(across * Math.PI);
    const dip = 0.6 + 0.4 * Math.sin(along * Math.PI);
    const slub = noise(over ? ix * 0.7 + u * 3 : u * 40, over ? v * 40 : iy * 0.7 + v * 3, 256, 256);
    return Math.max(0, Math.min(1, round * dip * 0.85 + slub * 0.15));
  };
  paintPixels(color, (u, v) => {
    const h = shade(u, v);
    const l = 208 + h * 47;
    return [l, l, l];
  });
  paintPixels(relief, (u, v) => {
    const h = shade(u, v);
    return [h * 255, 235, 0];
  });
  return {
    map: toTexture(color, { repeat: true }),
    relief: toTexture(relief, { srgb: false, repeat: true }),
  };
}

// Brushed metal: long fine scratches along u. Only relief and roughness; metal has no colour map.
function drawBrushed(seed) {
  const W = 512, H = 256;
  const noise = makeNoise(seed);
  const relief = makeCanvas(W, H);
  paintPixels(relief, (u, v) => {
    const streak = noise(u * 2, v * 180, 2, 180) * 0.6 + noise(u * 5, v * 256, 5, 256) * 0.4;
    return [128 + (streak - 0.5) * 90, 96 + streak * 80, 0];
  });
  return { relief: toTexture(relief, { srgb: false, repeat: true }) };
}

// Pebbled leatherette for the camera body and the notebook cover.
function drawPebble(seed) {
  const S = 256;
  const noise = makeNoise(seed);
  const relief = makeCanvas(S, S);
  paintPixels(relief, (u, v) => {
    const a = noise(u * 48, v * 48, 48, 48), b = noise(u * 97 + 3.1, v * 97 + 1.7, 97, 97);
    const cell = Math.abs(a - 0.5) * 2 * 0.65 + b * 0.35;
    return [cell * 255, 190 + cell * 50, 0];
  });
  return { relief: toTexture(relief, { srgb: false, repeat: true }) };
}

// Speckled stoneware glaze.
function drawSpeckle(seed) {
  const S = 256;
  const rand = makeRandom(seed);
  const canvas = makeCanvas(S, S);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 520; i++) {
    const r = 0.4 + rand() * rand() * 1.9;
    ctx.fillStyle = `rgba(${96 + rand() * 50}, ${66 + rand() * 40}, ${40 + rand() * 30}, ${0.25 + rand() * 0.5})`;
    ctx.beginPath();
    ctx.arc(rand() * S, rand() * S, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return { map: toTexture(canvas, { repeat: true }) };
}

// Cardboard: faint horizontal fibres and flecks.
function drawKraft(seed) {
  const S = 256;
  const noise = makeNoise(seed);
  const canvas = makeCanvas(S, S);
  paintPixels(canvas, (u, v) => {
    const fibre = noise(u * 6, v * 120, 6, 120) * 0.6 + noise(u * 40, v * 40, 40, 40) * 0.4;
    const l = 232 + fibre * 23;
    return [l, l - 2, l - 6];
  });
  return { map: toTexture(canvas, { repeat: true }) };
}

// ---------------------------------------------------------------------------------------------
// Shapes
// ---------------------------------------------------------------------------------------------

// A box with rounded edges. `r` is the real edge radius in metres.
function rbox(w, h, d, r = 0.004, segments = 3) {
  return new RoundedBoxGeometry(w, h, d, segments, r);
}

// Smooths a faceted shape but keeps edges sharper than `angle` crisp.
function crease(geometry, angle = 0.7) {
  return toCreasedNormals(geometry, angle);
}

function roundedRect(target, w, h, r, cx = 0, cy = 0) {
  const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2;
  r = Math.min(r, w / 2, h / 2);
  target.moveTo(x0 + r, y0);
  target.lineTo(x1 - r, y0);
  target.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false);
  target.lineTo(x1, y1 - r);
  target.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false);
  target.lineTo(x0 + r, y1);
  target.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false);
  target.lineTo(x0, y0 + r);
  target.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false);
  return target;
}

// A flat slab whose plan is a rounded rectangle (w along x, d along z), h tall, centred,
// with a small soft bevel on the top and bottom edges. Used where a corner radius needs to be
// larger than the thickness allows on a rounded box (camera body, keyboard, rug).
function slab(w, d, h, corner, bevel = 0.002, curveSegments = 6) {
  bevel = Math.min(bevel, h / 2 - 1e-5);
  const shape = roundedRect(new THREE.Shape(), w, d, corner);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: h - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel,
    bevelOffset: -bevel, bevelSegments: 2, curveSegments,
  });
  geometry.rotateX(-Math.PI / 2);          // extrusion now runs up y
  geometry.translate(0, -(h - bevel * 2) / 2, 0);
  return crease(geometry, 0.75);
}

// A shape turned on a lathe. `profile` is a list of [radius, height] pairs from bottom to top.
function lathe(profile, segments = 40, sharp = false) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0), y)), segments);
  return sharp ? crease(g, 0.6) : g;
}

function arc(cx, cy, r, a0, a1, steps = 6) {
  const out = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + (a1 - a0) * (i / steps);
    out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return out;
}

// A disc with rounded top and bottom edges, standing on y = 0.
function puck(radius, height, edge = 0.004, segments = 40) {
  edge = Math.min(edge, height / 2, radius / 2);
  return lathe([
    [0, 0],
    ...arc(radius - edge, edge, edge, -Math.PI / 2, 0),
    ...arc(radius - edge, height - edge, edge, 0, Math.PI / 2),
    [0, height],
  ], segments);
}

// Gives a boxy shape texture coordinates in metres, so a texture keeps its real size on every
// part. `grain` is the local axis (0 x, 1 y, 2 z) the texture's u direction follows.
function uvWorld(geometry, sizeU, sizeV, grain = 0, offU = 0, offV = 0) {
  const pos = geometry.attributes.position, nor = geometry.attributes.normal;
  const uv = new Float32Array(pos.count * 2);
  const p = [0, 0, 0];
  for (let i = 0; i < pos.count; i++) {
    p[0] = pos.getX(i); p[1] = pos.getY(i); p[2] = pos.getZ(i);
    const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i)), nz = Math.abs(nor.getZ(i));
    const face = nx >= ny && nx >= nz ? 0 : (ny >= nz ? 1 : 2);
    let ua = grain, va;
    if (face === grain) { ua = (face + 1) % 3; va = (face + 2) % 3; } // end grain
    else va = 3 - face - grain;
    uv[i * 2] = p[ua] / sizeU + offU;
    uv[i * 2 + 1] = p[va] / sizeV + offV;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}

// For turned parts (legs, rods): the texture's u direction runs along the axis (y).
function uvTurned(geometry, radius, sizeU, sizeV, offU = 0) {
  const pos = geometry.attributes.position, uv = geometry.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getY(i) / sizeU + offU, uv.getX(i) * Math.PI * 2 * radius / sizeV);
  }
  return geometry;
}

// ---------------------------------------------------------------------------------------------
// The kit: collects every static part by material and merges each pile into one mesh,
// so the whole corner is a few dozen draw calls.
// ---------------------------------------------------------------------------------------------

function tidy(geometry) {
  for (const name of Object.keys(geometry.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') geometry.deleteAttribute(name);
  }
  if (!geometry.attributes.normal) geometry.computeVertexNormals();
  if (!geometry.attributes.uv) {
    geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 2), 2));
  }
  if (!geometry.index) {
    const n = geometry.attributes.position.count;
    const index = n > 65535 ? new Uint32Array(n) : new Uint16Array(n);
    for (let i = 0; i < n; i++) index[i] = i;
    geometry.setIndex(new THREE.BufferAttribute(index, 1));
  }
  geometry.clearGroups();
  return geometry;
}

function createKit() {
  const piles = new Map();
  return {
    // Adds one part. The geometry is consumed.
    add(geometry, material, matrix) {
      const g = tidy(geometry);
      if (matrix) g.applyMatrix4(matrix);
      if (!piles.has(material)) piles.set(material, []);
      piles.get(material).push(g);
    },
    // Merges each pile into one mesh and puts them in a group called `name`.
    build(parent, name) {
      const group = new THREE.Group();
      group.name = name;
      for (const [material, pile] of piles) {
        const merged = pile.length === 1 ? pile[0] : mergeGeometries(pile, false);
        if (pile.length > 1) for (const g of pile) g.dispose();
        const mesh = new THREE.Mesh(merged, material);
        mesh.name = name + ':' + material.name;
        mesh.castShadow = material.userData.castShadow !== false;
        mesh.receiveShadow = material.userData.receiveShadow !== false;
        group.add(mesh);
      }
      piles.clear();
      parent.add(group);
      return group;
    },
  };
}

// A part of the room that moves on its own (a plant, a curtain, the lantern): built in its own
// kit round `pivot`, the point it swings about, so turning the group swings the thing.
// `build(kit)` places the parts relative to the pivot. Returns the group.
function mover(parent, name, pivot, build) {
  const kit = createKit();
  build(kit);
  const group = kit.build(parent, name);
  group.position.set(pivot[0], pivot[1], pivot[2]);
  return group;
}

// ---------------------------------------------------------------------------------------------
// Contact shadows: soft dark patches where things touch. Live lights give no ambient
// occlusion, so these are placed by hand. All of them are one instanced mesh; each patch is a
// rounded rectangle with a soft edge, worked out in the shader, so there is no texture.
// ---------------------------------------------------------------------------------------------

function createContactShadows(max = 1400) {
  const LIFT = 0.0009; // metres above the surface, to stay clear of it
  const geometry = new THREE.PlaneGeometry(1, 1);
  const half = new Float32Array(max * 2), shape = new Float32Array(max * 3);
  geometry.setAttribute('aHalf', new THREE.InstancedBufferAttribute(half, 2));
  geometry.setAttribute('aShape', new THREE.InstancedBufferAttribute(shape, 3));
  const material = new THREE.ShaderMaterial({
    name: 'contact-shadows',
    uniforms: { uColor: { value: new THREE.Color('#1d130c') }, uStrength: { value: 1 } },
    vertexShader: /* glsl */`
      attribute vec2 aHalf;   // half size of the footprint, metres
      attribute vec3 aShape;  // corner radius, softness (metres), opacity
      varying vec2 vP;
      varying vec2 vHalf;
      varying vec3 vShape;
      void main() {
        vHalf = aHalf;
        vShape = aShape;
        vP = position.xy * (aHalf + aShape.y) * 2.0;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(vP, 0.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor;
      uniform float uStrength;
      varying vec2 vP;
      varying vec2 vHalf;
      varying vec3 vShape;
      void main() {
        float r = min(vShape.x, min(vHalf.x, vHalf.y));
        vec2 q = abs(vP) - (vHalf - r);
        float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; // distance outside the footprint
        float a = 1.0 - clamp(d / vShape.y, 0.0, 1.0);
        a = a * a;
        gl_FragColor = vec4(uColor, a * vShape.z * uStrength);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, max);
  mesh.name = 'contact-shadows';
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.renderOrder = 2;

  function push(matrix, hw, hh, { r = 0.01, soft = 0.03, o = 0.3 } = {}) {
    const i = mesh.count;
    if (i >= max) return;
    mesh.setMatrixAt(i, matrix);
    half[i * 2] = hw; half[i * 2 + 1] = hh;
    shape[i * 3] = r; shape[i * 3 + 1] = soft; shape[i * 3 + 2] = o;
    mesh.count = i + 1;
  }

  return {
    mesh,
    // On a level surface at height y. w runs along x and d along z before `turn` (about y).
    flat(x, y, z, w, d, opts = {}) {
      push(at(x, y + LIFT, z, -Math.PI / 2, opts.turn || 0, 0), w / 2, d / 2, opts);
    },
    // On a wall that faces +z (the back wall, the fronts of things).
    back(x, y, z, w, h, opts = {}) {
      push(at(x, y, z + LIFT), w / 2, h / 2, opts);
    },
    // On a wall that faces +x (the window wall). d runs along z.
    side(x, y, z, d, h, opts = {}) {
      push(at(x + LIFT, y, z, 0, Math.PI / 2, 0), d / 2, h / 2, opts);
    },
    // On a wall that faces -x (the right wall). d runs along z.
    right(x, y, z, d, h, opts = {}) {
      push(at(x - LIFT, y, z, 0, -Math.PI / 2, 0), d / 2, h / 2, opts);
    },
    // On any plane: `matrix` places a patch that lies in its local xy plane.
    on(matrix, w, h, opts = {}) {
      push(matrix, w / 2, h / 2, opts);
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Glows: a soft, dim light round each thing a visitor can choose (the screen, the notebook,
// the photobooks, the things on the record console, the projector). Made like the contact
// shadows: one instanced mesh of rounded rectangles whose soft edge is worked out in the
// shader. Each patch lies on the surface its thing stands on, or just behind it, and is
// brightest along the thing's outline, fading away from it. It is drawn as added light; by
// day a hair of shade is laid just outside the bright ring, so the ring has an edge on a
// sunlit surface.
// ---------------------------------------------------------------------------------------------

const GLOW_FADE = 0.4;     // seconds for a glow to come up or go down
const GLOW_PULSE = 2.8;    // seconds for one slow pulse
const GLOW_STEADY = 0.85;  // its strength when it does not pulse

function createGlows(still, max = 48) {
  const geometry = new THREE.PlaneGeometry(1, 1);
  const half = new Float32Array(max * 2), shape = new Float32Array(max * 3), level = new Float32Array(max);
  const levels = new THREE.InstancedBufferAttribute(level, 1);
  levels.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aHalf', new THREE.InstancedBufferAttribute(half, 2));
  geometry.setAttribute('aShape', new THREE.InstancedBufferAttribute(shape, 3));
  const seam = new Float32Array(max);
  geometry.setAttribute('aLevel', levels);
  geometry.setAttribute('aSeam', new THREE.InstancedBufferAttribute(seam, 1));
  const material = new THREE.ShaderMaterial({
    name: 'glows',
    uniforms: { uColor: { value: new THREE.Color('#ffc278') }, uStrength: { value: 1 }, uShade: { value: 0 }, uPulse: { value: GLOW_STEADY } },
    vertexShader: /* glsl */`
      attribute vec2 aHalf;   // half size of the thing's outline, metres
      attribute vec3 aShape;  // corner radius, how far the light spreads outwards, and inwards
      attribute float aLevel; // 0 (off) to 1, and a little over for the thing under the mouse
      varying vec2 vP;
      varying vec2 vHalf;
      varying vec3 vShape;
      attribute float aSeam;  // 1: its top edge touches another glow, -1: its bottom edge, 0: neither
      varying float vLevel;
      varying float vSeam;
      void main() {
        vSeam = aSeam;
        vHalf = aHalf;
        vShape = aShape;
        vLevel = aLevel;
        vP = position.xy * (aHalf + aShape.y) * 2.0;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(vP, 0.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor;
      uniform float uStrength;
      uniform float uShade;
      uniform float uPulse;
      varying vec2 vP;
      varying vec2 vHalf;
      varying vec3 vShape;
      varying float vLevel;
      varying float vSeam;
      void main() {
        float r = min(vShape.x, min(vHalf.x, vHalf.y));
        vec2 q = abs(vP) - (vHalf - r);
        float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; // distance outside the outline
        float spread = vShape.y;
        // Brightest on the outline; away from it the light dies off, and is gone at the patch's edge.
        // (A bell curve, with no sharp crest: a crest reads as a neon tube.)
        float away = d > 0.0 ? d / (spread * 0.46) : d / (vShape.z * 0.6);
        float ring = exp(-away * away) * (1.0 - smoothstep(spread * 0.7, spread, d));
        // Two glows that share an edge give half each there, so together they are one line.
        ring *= 1.0 - 0.5 * abs(vSeam) * smoothstep(vHalf.y - 0.09, vHalf.y - 0.02, vP.y * vSeam);
        // The shade sits in a band outside the bright part.
        float band = smoothstep(0.0, spread * 0.25, d) * (1.0 - smoothstep(spread * 0.45, spread, d));
        float on = vLevel * uPulse;
        gl_FragColor = vec4(uColor * ring * on * uStrength, band * uShade * min(1.0, vLevel));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    // Added light, with the alpha taking a little of what is behind away (the shade).
    transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, max);
  mesh.name = 'glows';
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.renderOrder = 2.5;
  mesh.visible = false;

  const groups = {}; // target id -> { patches: [instance index], now, goal }
  let hover = null, pulse = true, phase = 0;
  const write = () => {
    let any = false;
    for (const [id, g] of Object.entries(groups)) {
      const shown = g.now * (hover === id ? 1.35 : 1);
      for (const i of g.patches) level[i] = shown;
      if (g.now > 0) any = true;
    }
    levels.needsUpdate = true;
    mesh.visible = any;
  };
  return {
    mesh,
    // A patch for target `id`. `matrix` places a rectangle lying in its local xy plane; `hw`
    // and `hh` are the half sizes of the thing's outline, `r` its corner radius, `out` how
    // far the light spreads outside the outline and `into` how far inside (metres). `seam`:
    // 1 when its top edge lies against another glow, -1 when its bottom edge does.
    add(id, { matrix, hw, hh, r = 0.01, out = 0.12, into = 0.03, seam: touches = 0 }) {
      const i = mesh.count;
      if (i >= max) return;
      mesh.setMatrixAt(i, matrix);
      half[i * 2] = hw; half[i * 2 + 1] = hh;
      shape[i * 3] = r; shape[i * 3 + 1] = out; shape[i * 3 + 2] = into;
      seam[i] = touches;
      mesh.count = i + 1;
      (groups[id] = groups[id] || { patches: [], now: 0, goal: 0 }).patches.push(i);
    },
    // The light's own numbers: how strong the glow is and how much shade edges it.
    light(strength, shadeAmount) { material.uniforms.uStrength.value = strength; material.uniforms.uShade.value = shadeAmount; },
    set(wanted, pulsing) {
      pulse = pulsing;
      for (const [id, g] of Object.entries(groups)) {
        g.goal = Math.min(1, Math.max(0, Number(wanted[id]) || 0));
        if (still) g.now = g.goal;
      }
      if (!pulse || still) material.uniforms.uPulse.value = GLOW_STEADY;
      if (still) write();
    },
    hover(id) { if (hover !== id) { hover = id; write(); } },
    // Moves time on. Returns true while a glow is still coming up or going down. The slow
    // pulse only moves when the room's small movements do (`ambient`); otherwise it holds.
    step(dt, ambient) {
      let fading = false, lit = false;
      for (const g of Object.values(groups)) {
        if (g.now !== g.goal) {
          const step = dt / GLOW_FADE;
          g.now = g.goal > g.now ? Math.min(g.goal, g.now + step) : Math.max(g.goal, g.now - step);
          fading = fading || g.now !== g.goal;
          lit = true;
        }
      }
      if (lit) write();
      if (pulse && ambient && mesh.visible) {
        phase += dt;
        material.uniforms.uPulse.value = 0.7 + 0.3 * Math.sin(phase * Math.PI * 2 / GLOW_PULSE);
      }
      return fading;
    },
    levels: () => Object.fromEntries(Object.entries(groups).map(([id, g]) => [id, g.now])),
  };
}

// ---------------------------------------------------------------------------------------------
// Words and pictures that go on things
// ---------------------------------------------------------------------------------------------

// The words shown in the room come from the site's content, passed to buildCorner as
// `content`. This is only the shape, with nothing in it, for when no content is given.
const EMPTY_CONTENT = {
  entries: [],                                    // the notebook's list: { date, title, href, external }
  listHeading: '',                                // the word above that list
  substack: '',                                   // a small boxed line at the foot of the list
  screen: { menu: '', layout: null },             // layout: the desktop's places (lib/roomDesktop.ts)
  books: [],                                      // the photobooks on the shelf (lib/roomBooks.ts)
  fonts: {},                                      // book font id -> a font family the canvas can use
  pictures: {},                                   // see PICTURES below: one entry per picture in the room
};

// Every picture surface in the room and the drawing it shows unless the content says
// otherwise. The content's `pictures` table can replace any line with another drawing
// ({ draw: 'dunes' }) or with a real image ({ src: 'pictures/name.jpg' }), which may say the point
// to keep in sight (`at`) and how far to go in on it (`zoom`, lib/roomPictures.ts).
const PICTURES = {
  record: { draw: 'record' },
  wallpaper: { draw: 'folds' },
  deskPhoto: { draw: 'doorway' },
  shelfPrint: { draw: 'dunes' },
  shelfSmall: { draw: 'bridge' },
  shelfPhoto: { draw: 'pool' },
};

const HAND = '"Bradley Hand", "Noteworthy", "Marker Felt", cursive';
const HAND_BODY = '"Noteworthy", "Bradley Hand", "Marker Felt", cursive';
const SANS = '-apple-system, "Helvetica Neue", Helvetica, Arial, sans-serif';

// A slightly wobbly line, like one drawn by hand.
function handLine(ctx, x0, y0, x1, y1, wobble, rand) {
  const steps = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 26));
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    ctx.lineTo(x0 + (x1 - x0) * t + (rand() - 0.5) * wobble, y0 + (y1 - y0) * t + (rand() - 0.5) * wobble);
  }
  ctx.stroke();
}

function wrapWords(ctx, text, width) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? line + ' ' + word : word;
    if (line && ctx.measureText(next).width > width) { lines.push(line); line = word; }
    else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

// A strip of tape with torn ends.
function drawTape(ctx, cx, cy, w, h, angle, color, rand) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.beginPath();
  const teeth = 7;
  ctx.moveTo(-w / 2, -h / 2);
  ctx.lineTo(w / 2, -h / 2);
  for (let i = 1; i <= teeth; i++) ctx.lineTo(w / 2 + (i % 2 ? 5 + rand() * 5 : -2), -h / 2 + (h * i) / teeth);
  ctx.lineTo(-w / 2, h / 2);
  for (let i = teeth - 1; i >= 0; i--) ctx.lineTo(-w / 2 + (i % 2 ? -5 - rand() * 5 : 2), -h / 2 + (h * i) / teeth);
  ctx.closePath();
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = color;
  ctx.shadowColor = 'rgba(45, 32, 18, 0.25)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  // A faint sheen along the tape.
  const sheen = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  sheen.addColorStop(0, 'rgba(255,255,255,0.22)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(90,60,20,0.1)');
  ctx.fillStyle = sheen;
  ctx.fill();
  ctx.restore();
}

// The open notebook as one picture: left page on the left half, right page on the right half.
// The look is the journal's "paper, ink and tape": dot-grid cream paper, navy ink, red dates.
// The left page is left empty. The right page lists the journal's entries, newest first, in
// large handwriting so the list can be read from the notebook stop; an entry kept somewhere
// else (Substack) carries a small arrow out. An entry's own text is not drawn here: the page
// shows it in real text after the leaf has turned.
// Returns the texture and, for each row, the rectangle it covers (0..1 across the whole
// spread, y down), so the page can lay real links over them; `foot` is the boxed line's.
function drawNotebookSpread(content, page, pagePx) {
  const PW = pagePx, PH = Math.round(pagePx * page.h / page.w);
  const mm = PW / (page.w * 1000);
  const canvas = makeCanvas(PW * 2, PH);
  const ctx = canvas.getContext('2d');
  const rand = makeRandom(1201);
  const ink = PALETTE.ink, red = PALETTE.red;
  const px = (v) => Math.round(v * mm);

  // Paper, with the dot grid.
  ctx.fillStyle = PALETTE.paper;
  ctx.fillRect(0, 0, PW * 2, PH);
  ctx.fillStyle = 'rgba(86, 72, 58, 0.5)';
  const pitch = 5 * mm;
  for (let p = 0; p < 2; p++) {
    for (let y = pitch * 1.6; y < PH - pitch; y += pitch) {
      for (let x = pitch * 1.4; x < PW - pitch; x += pitch) {
        ctx.beginPath();
        ctx.arc(p * PW + x, y, 0.42 * mm, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Paper tooth: faint flecks.
  for (let i = 0; i < 2200; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(120,96,60,0.05)';
    ctx.fillRect(rand() * PW * 2, rand() * PH, 1 + rand() * 3, 1 + rand() * 2);
  }
  // The pages fall into shade towards the gutter.
  for (const side of [-1, 1]) {
    const g = ctx.createLinearGradient(PW, 0, PW + side * 24 * mm, 0);
    g.addColorStop(0, 'rgba(70, 52, 30, 0.30)');
    g.addColorStop(0.35, 'rgba(70, 52, 30, 0.10)');
    g.addColorStop(1, 'rgba(70, 52, 30, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(side < 0 ? PW - 24 * mm : PW, 0, 24 * mm, PH);
  }

  // Shrinks a font until the text fits the width it has.
  const fit = (text, weight, size, face, width) => {
    ctx.font = `${weight} ${px(size)}px ${face}`;
    const wide = ctx.measureText(text).width;
    if (wide > width) ctx.font = `${weight} ${Math.floor(px(size) * width / wide)}px ${face}`;
    return ctx.font;
  };

  // ---- Left page: empty. Right page: the list of entries ----
  const R = PW; // x offset of the right page
  const left = R + 18 * mm, right = R + PW - 14 * mm;
  const links = [];
  const toSpread = (x, y) => [x / (PW * 2), y / PH];
  ctx.textBaseline = 'alphabetic';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  const heading = content.listHeading || '';
  if (heading) {
    ctx.save();
    ctx.translate(left - 1 * mm, 33 * mm);
    ctx.rotate(-0.012);
    ctx.fillStyle = ink;
    ctx.font = `bold ${px(23)}px ${HAND}`;
    ctx.fillText(heading, 0, 0);
    const headingWidth = ctx.measureText(heading).width;
    ctx.strokeStyle = red; ctx.lineWidth = 0.9 * mm;
    handLine(ctx, 0, 6 * mm, headingWidth * 1.05, 5.4 * mm, 4, rand);
    ctx.restore();
  }

  const rows = (content.entries || []).slice(0, 8);
  const footTop = PH - 30 * mm;                          // the boxed line starts here
  const first = 58 * mm, room = (content.substack ? footTop : PH - 12 * mm) - 8 * mm - first;
  const rowPitch = Math.min(27 * mm, room / Math.max(1, rows.length - 0.35));
  const k = Math.min(1, rowPitch / (24 * mm));           // many rows: the writing shrinks a little
  let ly = first;
  for (const entry of rows) {
    ctx.fillStyle = red;
    ctx.font = `bold ${px(6.8 * k)}px ${HAND}`;
    ctx.fillText(entry.date || '', left, ly);
    ctx.fillStyle = ink;
    fit(entry.title || '', '400', 11.4 * k, HAND_BODY, right - left - (entry.external ? 13 * mm : 0));
    ctx.save();
    ctx.translate(left + (rand() - 0.5) * 3, ly + 12.2 * mm * k + (rand() - 0.5) * 2);
    ctx.rotate((rand() - 0.5) * 0.006);
    ctx.fillText(entry.title || '', 0, 0);
    ctx.restore();
    const tw = ctx.measureText(entry.title || '').width;
    // Underlined like a link.
    ctx.strokeStyle = ink; ctx.globalAlpha = 0.5; ctx.lineWidth = 0.5 * mm;
    handLine(ctx, left, ly + 14.8 * mm * k, left + tw, ly + 14.8 * mm * k, 2.5, rand);
    ctx.globalAlpha = 1;
    if (entry.external) {
      // A small arrow out: this one is kept somewhere else.
      ctx.globalAlpha = 0.9; ctx.strokeStyle = red; ctx.lineWidth = 0.75 * mm;
      const ax = left + tw + 4.5 * mm, ay = ly + 11 * mm * k, a = 4.6 * mm * k;
      ctx.beginPath();
      ctx.moveTo(ax, ay); ctx.lineTo(ax + a, ay - a);
      ctx.moveTo(ax + a * 0.28, ay - a * 1.04); ctx.lineTo(ax + a, ay - a); ctx.lineTo(ax + a * 0.96, ay - a * 0.28);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    const [u0, v0] = toSpread(left - 2 * mm, ly - 7 * mm * k), [u1, v1] = toSpread(Math.min(right + 4 * mm, left + tw + 12 * mm), ly + 17 * mm * k);
    links.push({ title: entry.title || '', href: entry.href || '', external: !!entry.external, rect: [u0, v0, u1, v1] });
    ly += rowPitch;
  }

  // The foot of the list: a line gone over with a highlighter, and an arrow out.
  let foot = null;
  if (content.substack) {
    ctx.font = `bold ${px(9.4)}px ${HAND}`;
    const bx = left, by = footTop, bh = 13 * mm, a = 4.2 * mm;
    const wide = Math.min(right - left, ctx.measureText(content.substack).width + 13 * mm);
    ctx.fillStyle = 'rgba(247, 206, 70, 0.62)';
    ctx.beginPath();
    ctx.moveTo(bx - 1 * mm, by + 2.6 * mm); ctx.lineTo(bx + wide * 0.5, by + 2 * mm); ctx.lineTo(bx + wide, by + 2.4 * mm);
    ctx.lineTo(bx + wide - 1.2 * mm, by + bh); ctx.lineTo(bx + wide * 0.4, by + bh + 0.5 * mm); ctx.lineTo(bx - 0.2 * mm, by + bh);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = ink;
    fit(content.substack, 'bold', 9.4, HAND, wide - 12 * mm);
    ctx.fillText(content.substack, bx + 1.6 * mm, by + 10.6 * mm);
    const ax = bx + 1.6 * mm + ctx.measureText(content.substack).width + 2.6 * mm, ay = by + 10.2 * mm;
    ctx.strokeStyle = ink; ctx.lineWidth = 0.75 * mm;
    ctx.beginPath();
    ctx.moveTo(ax, ay); ctx.lineTo(ax + a, ay - a);
    ctx.moveTo(ax + a * 0.28, ay - a * 1.04); ctx.lineTo(ax + a, ay - a); ctx.lineTo(ax + a * 0.96, ay - a * 0.28);
    ctx.stroke();
    const [u0, v0] = toSpread(bx - 2 * mm, by - 2 * mm), [u1, v1] = toSpread(bx + wide + 3 * mm, by + bh + 3 * mm);
    foot = [u0, v0, u1, v1];
  }

  return { texture: toTexture(canvas, { anisotropy: 16 }), links, foot };
}

// The monitor's desktop: the wallpaper (lib/roomWallpaper.ts), a glass menu bar, a column of
// icons with their names, and a slim glass dock of small ones. Nothing is open. All of it is
// the room's own drawing. It is cool on the whole on purpose: in the evening the screen is a
// cool glow in a warm room.
// The part of the screen each icon and its name cover, as (u, v) from the screen's top left
// corner, for telling which icon a click landed on. `name` is the icon's id. The places come
// from the layout in lib/roomDesktop.ts, which the painter below reads too, so they cannot
// drift apart.
function desktopIconBoxes(screen) {
  return screen.layout ? screen.layout.icons.map(iconBox) : [];
}

// A pane of frosted glass: what is behind it blurred and lightened, a bright hairline round
// it and a soft sheen down from its top edge. (x, y) is its middle.
function paintGlass(ctx, x, y, w, h, r, { tint = 0.2, shadow = 0 } = {}) {
  const outline = () => { ctx.beginPath(); roundedRect(ctx2path(ctx), w, h, r, x, y); };
  if (shadow) {
    ctx.save();
    ctx.shadowColor = 'rgba(8, 12, 30, 0.5)'; ctx.shadowBlur = shadow; ctx.shadowOffsetY = shadow * 0.35;
    ctx.fillStyle = 'rgba(8, 12, 30, 0.22)';
    outline(); ctx.fill();
    ctx.restore();
  }
  ctx.save();
  outline(); ctx.clip();
  // The picture so far, drawn over itself out of focus. (A browser whose canvas cannot blur
  // leaves this step out, and the pane is plain tinted glass.)
  if (typeof ctx.filter === 'string') {
    const m = ctx.getTransform();
    ctx.filter = `blur(${Math.round(16 * m.a)}px)`;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(ctx.canvas, 0, 0);
    ctx.setTransform(m);
    ctx.filter = 'none';
  }
  ctx.fillStyle = `rgba(255, 255, 255, ${tint})`;
  ctx.fillRect(x - w / 2, y - h / 2, w, h);
  const sheen = ctx.createLinearGradient(0, y - h / 2, 0, y + h / 2);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.26)');
  sheen.addColorStop(Math.min(0.5, 60 / h), 'rgba(255, 255, 255, 0.04)');
  sheen.addColorStop(1, 'rgba(20, 30, 60, 0.08)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); roundedRect(ctx2path(ctx), w - 2, h - 2, Math.max(0, r - 1), x, y); ctx.stroke();
  ctx.restore();
}

// One of the dock's tiles: a rounded square with a soft sheen, and `draw` laid on it.
function paintTile(ctx, cx, cy, s, top, bottom, draw) {
  ctx.save();
  ctx.shadowColor = 'rgba(10, 14, 30, 0.45)'; ctx.shadowBlur = s * 0.12; ctx.shadowOffsetY = s * 0.05;
  const face = ctx.createLinearGradient(0, cy - s / 2, 0, cy + s / 2);
  face.addColorStop(0, top); face.addColorStop(1, bottom);
  ctx.fillStyle = face;
  ctx.beginPath(); roundedRect(ctx2path(ctx), s * 0.92, s * 0.92, s * 0.22, cx, cy); ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineCap = ctx.lineJoin = 'round';
  draw(s);
  ctx.restore();
}
const pane = (ctx, x, y, w, h, r, fill) => { ctx.fillStyle = fill; ctx.beginPath(); roundedRect(ctx2path(ctx), w, h, r, x, y); ctx.fill(); };
const dot = (ctx, x, y, r, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };

// The icons, one small drawing per kind. Each is drawn round (cx, cy) to fit a square `s` across.
const DESKTOP_PICTURES = {
  // A contact card: a rounded card with a head-and-shoulders figure and two lines.
  profile(ctx, cx, cy, s) {
    const w = s * 0.98, h = s * 0.74, r = s * 0.12;
    ctx.save();
    ctx.shadowColor = 'rgba(10, 14, 30, 0.45)'; ctx.shadowBlur = s * 0.1; ctx.shadowOffsetY = s * 0.04;
    ctx.fillStyle = '#f7f1e3';
    ctx.beginPath(); roundedRect(ctx2path(ctx), w, h, r, cx, cy); ctx.fill();
    ctx.restore();
    // The figure, in a round window at the card's left.
    const fx = cx - w * 0.24, fr = h * 0.33;
    ctx.save();
    ctx.beginPath(); ctx.arc(fx, cy, fr, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#ecd9c4'; ctx.fillRect(fx - fr, cy - fr, fr * 2, fr * 2);
    ctx.fillStyle = PALETTE.rust;
    ctx.beginPath(); ctx.arc(fx, cy - fr * 0.22, fr * 0.36, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(fx, cy + fr * 1.02, fr * 0.72, Math.PI, 0); ctx.fill();
    ctx.restore();
    // Two lines: a name and something under it.
    ctx.fillStyle = PALETTE.rust;
    ctx.beginPath(); roundedRect(ctx2path(ctx), w * 0.36, h * 0.11, h * 0.055, cx + w * 0.22, cy - h * 0.12); ctx.fill();
    ctx.fillStyle = 'rgba(181, 87, 58, 0.45)';
    ctx.beginPath(); roundedRect(ctx2path(ctx), w * 0.27, h * 0.09, h * 0.045, cx + w * 0.175, cy + h * 0.1); ctx.fill();
  },
  // A sheet of paper with a folded corner, a head and lines on it, and a tag that says PDF.
  resume(ctx, cx, cy, s) {
    const at = (x, y) => [cx + (x - 0.5) * s, cy + (y - 0.5) * s];
    const shape = (points, fill) => { ctx.fillStyle = fill; ctx.beginPath(); points.forEach((p, i) => (i ? ctx.lineTo(...at(...p)) : ctx.moveTo(...at(...p)))); ctx.closePath(); ctx.fill(); };
    ctx.save();
    ctx.shadowColor = 'rgba(10, 14, 30, 0.45)'; ctx.shadowBlur = s * 0.1; ctx.shadowOffsetY = s * 0.04;
    shape([[0.2, 0.05], [0.63, 0.05], [0.82, 0.24], [0.82, 0.95], [0.2, 0.95]], '#fbf6e9');
    ctx.restore();
    shape([[0.63, 0.05], [0.82, 0.24], [0.63, 0.24]], '#d9c9a4');
    dot(ctx, ...at(0.36, 0.33), s * 0.08, PALETTE.rust);
    ctx.fillStyle = 'rgba(29, 36, 64, 0.45)';
    for (const [x, y, w] of [[0.5, 0.28, 0.12], [0.5, 0.36, 0.22], [0.3, 0.5, 0.42], [0.3, 0.59, 0.42], [0.3, 0.68, 0.28]]) ctx.fillRect(...at(x, y), w * s, s * 0.04);
    pane(ctx, ...at(0.3, 0.84), s * 0.36, s * 0.16, s * 0.03, PALETTE.rust);
    ctx.save();
    ctx.fillStyle = '#ffffff'; ctx.font = `700 ${s * 0.125}px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('PDF', ...at(0.3, 0.845));
    ctx.restore();
  },
  // A folder: a back flap with a tab, and a lighter front.
  folder(ctx, cx, cy, s) {
    const w = s * 0.96, h = s * 0.7;
    ctx.save();
    ctx.shadowColor = 'rgba(10, 14, 30, 0.45)'; ctx.shadowBlur = s * 0.1; ctx.shadowOffsetY = s * 0.04;
    ctx.fillStyle = '#a9c1ea';
    ctx.beginPath(); roundedRect(ctx2path(ctx), w * 0.44, h * 0.3, s * 0.06, cx - w * 0.28, cy - h * 0.48); ctx.fill();
    ctx.beginPath(); roundedRect(ctx2path(ctx), w, h * 0.92, s * 0.08, cx, cy + h * 0.04); ctx.fill();
    ctx.restore();
    const front = ctx.createLinearGradient(0, cy - h * 0.2, 0, cy + h * 0.5);
    front.addColorStop(0, '#6f93cf'); front.addColorStop(1, '#4868a6');
    ctx.fillStyle = front;
    ctx.beginPath(); roundedRect(ctx2path(ctx), w, h * 0.7, s * 0.08, cx, cy + h * 0.15); ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(cx - w / 2 + s * 0.08, cy - h * 0.2, w - s * 0.16, 2.5);
  },
  // A wire waste basket with a ball of crumpled paper in it.
  bin(ctx, cx, cy, s) {
    const top = cy - s * 0.2, foot = cy + s * 0.44, wide = s * 0.36, narrow = s * 0.27;
    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(10, 14, 30, 0.45)'; ctx.shadowBlur = s * 0.08; ctx.shadowOffsetY = s * 0.03;
    // The paper: an uneven ball with two creases.
    ctx.fillStyle = '#f4ecd8';
    ctx.beginPath();
    [[-0.2, -0.2], [-0.24, -0.33], [-0.1, -0.45], [0.05, -0.42], [0.17, -0.47], [0.25, -0.34], [0.21, -0.18]].forEach(([x, y], i) => (i ? ctx.lineTo(cx + x * s, cy + y * s) : ctx.moveTo(cx + x * s, cy + y * s)));
    ctx.closePath(); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(110, 90, 60, 0.55)'; ctx.lineWidth = s * 0.014;
    ctx.beginPath(); ctx.moveTo(cx - s * 0.17, cy - s * 0.3); ctx.lineTo(cx - s * 0.03, cy - s * 0.36); ctx.lineTo(cx + s * 0.04, cy - s * 0.24); ctx.moveTo(cx - s * 0.03, cy - s * 0.36); ctx.lineTo(cx + s * 0.12, cy - s * 0.4); ctx.stroke();
    // The basket: a pale body with wires down it, a rim and a foot.
    ctx.beginPath(); ctx.moveTo(cx - wide, top); ctx.lineTo(cx + wide, top); ctx.lineTo(cx + narrow, foot); ctx.lineTo(cx - narrow, foot); ctx.closePath();
    ctx.fillStyle = 'rgba(214, 224, 242, 0.5)'; ctx.fill();
    ctx.strokeStyle = '#eef3fb'; ctx.lineWidth = s * 0.02;
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) { const k = i / 3 - 1; ctx.moveTo(cx + k * wide, top); ctx.lineTo(cx + k * narrow, foot); }
    ctx.moveTo(cx - wide * 0.89, top + (foot - top) * 0.45); ctx.lineTo(cx + wide * 0.89, top + (foot - top) * 0.45);
    ctx.stroke();
    ctx.lineWidth = s * 0.05;
    ctx.beginPath(); ctx.moveTo(cx - wide * 1.04, top); ctx.lineTo(cx + wide * 1.04, top); ctx.moveTo(cx - narrow, foot); ctx.lineTo(cx + narrow, foot); ctx.stroke();
    ctx.restore();
  },
  // An open notebook with a ribbon.
  journal(ctx, cx, cy, s) {
    paintTile(ctx, cx, cy, s, '#3a5488', PALETTE.navy, () => {
      for (const k of [-1, 1]) {
        pane(ctx, k * s * 0.17, 0, s * 0.31, s * 0.46, s * 0.03, PALETTE.paper);
        ctx.fillStyle = 'rgba(29, 36, 64, 0.5)';
        for (let i = 0; i < 4; i++) ctx.fillRect(k * s * 0.17 - s * 0.1, -s * 0.14 + i * s * 0.08, s * (i === 3 ? 0.12 : 0.2), s * 0.022);
      }
      ctx.fillStyle = PALETTE.rust; ctx.fillRect(s * 0.2, -s * 0.23, s * 0.05, s * 0.36);
    });
  },
  // A photograph on the cover of a book.
  photobooks(ctx, cx, cy, s) {
    paintTile(ctx, cx, cy, s, '#6d8f79', PALETTE.forest, () => {
      pane(ctx, 0, 0, s * 0.56, s * 0.6, s * 0.04, PALETTE.paper);
      ctx.fillStyle = 'rgba(29, 36, 64, 0.28)'; ctx.fillRect(-s * 0.28, -s * 0.28, s * 0.05, s * 0.56);
      ctx.fillStyle = PALETTE.dustyBlue; ctx.fillRect(-s * 0.16, -s * 0.2, s * 0.36, s * 0.27);
      dot(ctx, s * 0.1, -s * 0.11, s * 0.045, '#f6dfae');
      ctx.fillStyle = PALETTE.leafDark;
      ctx.beginPath(); ctx.moveTo(-s * 0.16, s * 0.07); ctx.lineTo(-s * 0.05, -s * 0.09); ctx.lineTo(s * 0.04, s * 0.01); ctx.lineTo(s * 0.1, -s * 0.04); ctx.lineTo(s * 0.2, s * 0.07); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(29, 36, 64, 0.5)'; ctx.fillRect(-s * 0.16, s * 0.15, s * 0.2, s * 0.025);
    });
  },
  // A record.
  music(ctx, cx, cy, s) {
    paintTile(ctx, cx, cy, s, '#e3b65a', '#c98a35', () => {
      dot(ctx, 0, 0, s * 0.33, '#17161a');
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)'; ctx.lineWidth = s * 0.012;
      for (const r of [0.18, 0.235, 0.285]) { ctx.beginPath(); ctx.arc(0, 0, s * r, 0, Math.PI * 2); ctx.stroke(); }
      dot(ctx, 0, 0, s * 0.12, PALETTE.rust); dot(ctx, 0, 0, s * 0.025, '#f4ecd8');
    });
  },
  // A film reel with a tail of film.
  films(ctx, cx, cy, s) {
    paintTile(ctx, cx, cy, s, '#a8504a', PALETTE.burgundy, () => {
      ctx.strokeStyle = '#1b1a20'; ctx.lineWidth = s * 0.09;
      ctx.beginPath(); ctx.moveTo(-s * 0.02, s * 0.27); ctx.lineTo(s * 0.32, s * 0.27); ctx.stroke();
      dot(ctx, -s * 0.03, -s * 0.02, s * 0.31, PALETTE.paper);
      for (let i = 0; i < 5; i++) { const a = i * Math.PI * 0.4 - Math.PI / 2; dot(ctx, -s * 0.03 + Math.cos(a) * s * 0.185, -s * 0.02 + Math.sin(a) * s * 0.185, s * 0.066, PALETTE.burgundy); }
      dot(ctx, -s * 0.03, -s * 0.02, s * 0.04, PALETTE.burgundy);
    });
  },
  // A written page with a bookmark hanging from it (not that site's own mark).
  substack(ctx, cx, cy, s) {
    paintTile(ctx, cx, cy, s, '#e08a5c', PALETTE.rust, () => {
      pane(ctx, 0, 0, s * 0.5, s * 0.62, s * 0.04, PALETTE.paper);
      ctx.fillStyle = 'rgba(29, 36, 64, 0.75)'; ctx.fillRect(-s * 0.17, -s * 0.2, s * 0.17, s * 0.045);
      ctx.fillStyle = 'rgba(29, 36, 64, 0.4)';
      for (let i = 0; i < 4; i++) ctx.fillRect(-s * 0.17, -s * 0.08 + i * s * 0.08, s * (i === 3 ? 0.2 : 0.34), s * 0.024);
      ctx.fillStyle = PALETTE.navy;
      ctx.beginPath(); ctx.moveTo(s * 0.07, -s * 0.31); ctx.lineTo(s * 0.18, -s * 0.31); ctx.lineTo(s * 0.18, -s * 0.1); ctx.lineTo(s * 0.125, -s * 0.15); ctx.lineTo(s * 0.07, -s * 0.1); ctx.closePath(); ctx.fill();
    });
  },
  // A prompt waiting for a line.
  terminal(ctx, cx, cy, s) {
    paintTile(ctx, cx, cy, s, '#3a3e4c', '#14161c', () => {
      ctx.strokeStyle = '#8fb4ff'; ctx.lineWidth = s * 0.06;
      ctx.beginPath(); ctx.moveTo(-s * 0.2, -s * 0.12); ctx.lineTo(-s * 0.06, 0); ctx.lineTo(-s * 0.2, s * 0.12); ctx.stroke();
      ctx.strokeStyle = PALETTE.paper;
      ctx.beginPath(); ctx.moveTo(s * 0.02, s * 0.14); ctx.lineTo(s * 0.2, s * 0.14); ctx.stroke();
    });
  },
  // A small camera, lens to the front.
  camera(ctx, cx, cy, s) {
    paintTile(ctx, cx, cy, s, '#9a94c6', '#565089', () => {
      pane(ctx, -s * 0.12, -s * 0.2, s * 0.2, s * 0.1, s * 0.03, PALETTE.paper);
      pane(ctx, 0, s * 0.03, s * 0.62, s * 0.42, s * 0.07, PALETTE.paper);
      dot(ctx, 0, s * 0.04, s * 0.15, PALETTE.navy); dot(ctx, 0, s * 0.04, s * 0.085, '#565089');
      dot(ctx, s * 0.03, s * 0.01, s * 0.025, 'rgba(255, 255, 255, 0.7)');
      dot(ctx, s * 0.22, -s * 0.1, s * 0.025, PALETTE.red);
    });
  },
  // A folded letter closed with a seal.
  mail(ctx, cx, cy, s) {
    paintTile(ctx, cx, cy, s, '#8fb0d6', '#4f78b0', () => {
      pane(ctx, 0, s * 0.01, s * 0.64, s * 0.44, s * 0.05, PALETTE.paper);
      ctx.strokeStyle = 'rgba(29, 36, 64, 0.45)'; ctx.lineWidth = s * 0.022;
      ctx.beginPath(); ctx.moveTo(-s * 0.29, -s * 0.17); ctx.lineTo(0, s * 0.06); ctx.lineTo(s * 0.29, -s * 0.17); ctx.stroke();
      dot(ctx, 0, s * 0.06, s * 0.06, PALETTE.red);
    });
  },
};

// What the desktop lays over its wallpaper: the menu bar, the column of icons and the dock.
// Drawn for a picture 1280 wide; `W` and `H` are the real size, so it also fits over a
// supplied image. The page's own desktop holds the same things in the same order, drawn
// smaller: here they have to be read from across the room.
function paintDesktop(ctx, W, H, screen) {
  const layout = screen.layout;
  if (!layout) return;
  ctx.save();
  ctx.scale(W / 1280, W / 1280);
  H = H * 1280 / W; W = 1280;
  // Menu bar: glass across the top, with the word and, quieter, the other menus.
  const bar = layout.menuBar * H;
  paintGlass(ctx, W / 2, bar / 2 - 2, W + 8, bar + 4, 0, { tint: 0.24 });
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.97)';
  ctx.shadowColor = 'rgba(8, 12, 30, 0.45)'; ctx.shadowBlur = 5;
  const mark = bar * 0.5;
  ctx.save();
  ctx.translate(24, bar * 0.48 - mark / 2); ctx.scale(mark / 861, mark / 861); ctx.translate(-110, -110);
  ctx.fill(new Path2D(LOGO));
  ctx.restore();
  ctx.font = `700 ${Math.round(bar * 0.56)}px ${SANS}`;
  ctx.fillText(screen.menu, 26 + mark + 14, bar * 0.52);
  let mx = 26 + mark + 14 + ctx.measureText(screen.menu).width + 30;
  ctx.font = `500 ${Math.round(bar * 0.5)}px ${SANS}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
  for (const name of ['Go', 'Window', 'Socials']) { ctx.fillText(name, mx, bar * 0.52); mx += ctx.measureText(name).width + 26; } // as in Desk.tsx
  ctx.shadowColor = 'transparent';

  // The dock: a slim pane of glass with the small icons in it and a line before the bin.
  const d = layout.dock, places = dockPlaces(layout);
  paintGlass(ctx, (d.u0 + d.u1) / 2 * W, (d.v0 + d.v1) / 2 * H, (d.u1 - d.u0) * W, (d.v1 - d.v0) * H, 24, { tint: 0.24, shadow: 24 });
  for (const app of places.apps) DESKTOP_PICTURES[app.kind](ctx, app.u * W, app.v * H, app.size * H);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.fillRect(places.divider * W - 1, (d.v0 + (d.v1 - d.v0) * 0.2) * H, 2, (d.v1 - d.v0) * 0.6 * H);

  // The icons, each with its name beneath.
  for (const icon of layout.icons) {
    const cx = icon.u * W, cy = icon.v * H, s = icon.size * H;
    DESKTOP_PICTURES[icon.kind](ctx, cx, cy, s);
    ctx.save();
    ctx.font = `600 ${Math.round(s * ICON_LABEL.height * 0.82)}px ${SANS}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(8, 12, 30, 0.7)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 2;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(icon.label, cx, cy + s * ICON_LABEL.drop);
    ctx.fillText(icon.label, cx, cy + s * ICON_LABEL.drop); // twice: the shade under it has to hold on a bright sky
    ctx.restore();
  }
  ctx.restore();
}

// The small arrow that follows the visitor's mouse across the monitor. Its point is the
// top left corner of the picture.
function drawPointerArrow() {
  const S = 96;
  const canvas = makeCanvas(S, S);
  const ctx = canvas.getContext('2d');
  ctx.translate(6, 5);
  ctx.scale(3.3, 3.3);
  ctx.beginPath();
  for (const [i, [x, y]] of [[0, 0], [0, 19], [4.6, 14.8], [8, 23], [11.2, 21.6], [7.8, 13.6], [14, 13.6]].entries()) {
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#11141c'; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.fill();
  return toTexture(canvas, { anisotropy: 4 });
}

// The laptop's screen: a quiet photograph of paving in low sun, drawn as flat shapes.
function drawLaptopScreen() {
  const W = 512, H = 320;
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const rand = makeRandom(77);
  // A dark editor: a side bar, and short lines of "writing" in a few soft colours.
  ctx.fillStyle = '#1c2233';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#252d42';
  ctx.fillRect(0, 0, 110, H);
  ctx.fillStyle = '#2f3954';
  ctx.fillRect(0, 0, W, 22);
  for (let i = 0; i < 9; i++) { ctx.fillStyle = 'rgba(200, 210, 235, 0.3)'; ctx.fillRect(16, 44 + i * 26, 40 + rand() * 46, 7); }
  const inks = ['#e9c46a', '#8fb7e8', '#e58f6f', '#a9d3a2', '#d8dcec'];
  for (let row = 0; row < 11; row++) {
    let x = 136 + (rand() < 0.4 ? 26 : 0) + (rand() < 0.2 ? 26 : 0);
    for (let k = 0; k < 2 + Math.floor(rand() * 4) && x < W - 70; k++) {
      const w = 22 + rand() * 70;
      ctx.fillStyle = inks[Math.floor(rand() * inks.length)];
      ctx.fillRect(x, 44 + row * 24, w, 8);
      x += w + 10;
    }
  }
  return toTexture(canvas);
}

// The rug: a navy border round stepped blocks of mustard, rust and navy, heathered like
// wool. Colour and weave relief are drawn together so the threads line up.
function drawRug() {
  const W = 1368, H = 1200; // whole numbers of 6-pixel threads, in the rug's own proportions
  const noise = makeNoise(909);
  const color = makeCanvas(W, H), relief = makeCanvas(W, H);
  const srgb = (hex) => { const k = new THREE.Color(hex).convertLinearToSRGB(); return [k.r * 255, k.g * 255, k.b * 255]; };
  const navy = srgb('#222e52'), mustard = srgb('#c79a3c'), rust = srgb('#a9492e'), deep = srgb('#161d36'), sand = srgb('#d9c79c');
  const block = (u, v) => {
    const e = Math.min(u, 1 - u, v, 1 - v);
    if (e < 0.04) return deep;
    if (e < 0.05) return sand;
    if (u > 0.68 && v > 0.6) return mustard;
    if (u > 0.46 && v > 0.4) return navy;
    if (u > 0.24 && v > 0.2) return rust;
    return mustard;
  };
  const thread = (x, y) => {
    const ix = Math.floor(x / 6), iy = Math.floor(y / 6);
    const fx = (x % 6) / 6, fy = (y % 6) / 6;
    const over = (ix + iy) % 2 === 0;
    return 0.55 + 0.45 * Math.sin((over ? fy : fx) * Math.PI);
  };
  paintPixels(color, (u, v, x, y) => {
    // The edges between blocks wander a little, as woven blocks do.
    const wob = (noise(x * 0.05, y * 0.05, 256, 256) - 0.5) * 0.012;
    let base = block(u + wob, v - wob);
    // Heather: navy yarn twisted into the warm blocks and sand into the navy, in soft short
    // streaks along the threads, so it reads as wool and not as blots or squares.
    const fleck = noise(x * 0.06, y * 0.24, 256, 256) * 0.55 + noise(x * 0.17 + 40, y * 0.5 + 90, 256, 256) * 0.45;
    const twist = Math.min(1, Math.max(0, (fleck - 0.44) * 3)) * 0.34;
    if (base !== deep) base = base === navy ? sand : navy;
    const t = thread(x, y);
    const k = 0.76 + 0.24 * t + (noise(x * 0.24, y * 0.24, 256, 256) - 0.5) * 0.14;
    const m = base === deep ? 1 : 1 - (base === sand ? twist * 0.6 : twist); // how much of the block's own colour is left
    const b = block(u + wob, v - wob);
    return [(base[0] + (b[0] - base[0]) * m) * k, (base[1] + (b[1] - base[1]) * m) * k, (base[2] + (b[2] - base[2]) * m) * k];
  });
  paintPixels(relief, (u, v, x, y) => [thread(x, y) * 255, 240, 0]);
  return { map: toTexture(color), relief: toTexture(relief, { srgb: false }) };
}

// A scatter-cushion cover: cream linen with small sprigs.
function drawCushion() {
  const S = 256;
  const canvas = makeCanvas(S, S);
  const ctx = canvas.getContext('2d');
  const rand = makeRandom(1717);
  ctx.fillStyle = '#efe6d2';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 26; i++) {
    const x = rand() * S, y = rand() * S, a = rand() * Math.PI * 2;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(a);
    ctx.strokeStyle = PALETTE.sage; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(0, 12); ctx.quadraticCurveTo(4, 0, 0, -10); ctx.stroke();
    ctx.fillStyle = [PALETTE.rust, PALETTE.mustard, PALETTE.blush][i % 3];
    for (let p = 0; p < 4; p++) { ctx.beginPath(); ctx.arc(Math.cos(p * 1.57) * 5, -12 + Math.sin(p * 1.57) * 5, 3.6, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  return toTexture(canvas, { repeat: true });
}

// A cutting mat: dark green with a pale grid.
function drawCuttingMat() {
  const W = 512, H = 340;
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1f6a53';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(214, 240, 222, 0.5)';
  for (let x = 16; x < W; x += 16) { ctx.lineWidth = (x / 16) % 5 === 1 ? 2 : 0.8; ctx.beginPath(); ctx.moveTo(x, 14); ctx.lineTo(x, H - 14); ctx.stroke(); }
  for (let y = 14; y < H; y += 16) { ctx.lineWidth = ((y - 14) / 16) % 5 === 0 ? 2 : 0.8; ctx.beginPath(); ctx.moveTo(16, y); ctx.lineTo(W - 16, y); ctx.stroke(); }
  ctx.lineWidth = 2.5; ctx.strokeRect(16, 14, W - 32, H - 28);
  return toTexture(canvas, { anisotropy: 16 });
}

// The paper lantern's skin: thin horizontal ribs and a few vertical seams. One picture is the
// paper's colour, the other is how much it glows (brightest round the bulb, in the middle).
function drawLanternPaper() {
  const W = 256, H = 512;
  const color = makeCanvas(W, H), glow = makeCanvas(W, H);
  const c = color.getContext('2d'), g = glow.getContext('2d');
  c.fillStyle = '#f6f0e2'; c.fillRect(0, 0, W, H);
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#8a8a8a'); grad.addColorStop(0.42, '#ffffff'); grad.addColorStop(0.75, '#e2e2e2'); grad.addColorStop(1, '#9a9a9a');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  for (let y = 6; y < H; y += 9) {
    c.fillStyle = 'rgba(150, 132, 104, 0.28)'; c.fillRect(0, y, W, 1.6);
    g.fillStyle = 'rgba(0, 0, 0, 0.42)'; g.fillRect(0, y, W, 1.8);
  }
  for (let i = 0; i < 8; i++) {
    c.fillStyle = 'rgba(150, 132, 104, 0.16)'; c.fillRect(i * W / 8, 0, 2, H);
    g.fillStyle = 'rgba(0, 0, 0, 0.22)'; g.fillRect(i * W / 8, 0, 2, H);
  }
  return { map: toTexture(color, { repeat: true }), glow: toTexture(glow, { repeat: true }) };
}

// Pictures for the frames round the room. They are simple drawings in
// the room's colours, made here; none of them copies a real artwork.
function paintArt(ctx, kind, seed = 1) {
  const W = 480, H = 600;
  const rand = makeRandom(900 + seed);
  const tooth = () => {
    for (let i = 0; i < 6000; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,250,235,0.09)' : 'rgba(40,30,20,0.06)';
      ctx.fillRect(rand() * W, rand() * H, 1.5, 1.5);
    }
  };
  if (kind === 'dunes') {
    // A black-and-white photograph: rolling dunes under a pale sun.
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#8d8a84'); g.addColorStop(0.55, '#d9d6ce'); g.addColorStop(1, '#bcb9b1');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(250, 248, 242, 0.75)';
    ctx.beginPath(); ctx.arc(W * 0.72, H * 0.24, 34, 0, Math.PI * 2); ctx.fill();
    const ridges = [[0.5, '#b5b1a8', 0.0065, 0.3], [0.63, '#84817a', 0.0095, 1.9], [0.79, '#484643', 0.0055, 4.0]];
    for (const [base, col, freq, phase] of ridges) {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 8) ctx.lineTo(x, H * (base + 0.07 * Math.sin(x * freq * 2 + phase) + 0.025 * Math.sin(x * freq * 5 + phase * 2)));
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    }
  } else if (kind === 'bridge') {
    // A black-and-white photograph: a cable-stayed span in mist.
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#b9b6ae'); g.addColorStop(1, '#e4e1d9');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#2d2c2a'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(0, H * 0.72); ctx.lineTo(W, H * 0.6); ctx.stroke();
    ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(W * 0.62, H * 0.9); ctx.lineTo(W * 0.62, H * 0.16); ctx.stroke();
    ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.moveTo(W * 0.62, H * (0.18 + i * 0.03)); ctx.lineTo(W * (0.56 - i * 0.065), H * (0.665 + i * 0.008)); ctx.stroke(); }
  } else if (kind === 'pool') {
    // A colour photograph as flat shapes: a green wall, a pale sky, a strip of water.
    ctx.fillStyle = '#cfe0e6'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#3f7d52'; ctx.fillRect(0, H * 0.18, W * 0.55, H * 0.62);
    ctx.fillStyle = '#e9e2cf'; ctx.fillRect(W * 0.55, H * 0.4, W * 0.45, H * 0.4);
    ctx.fillStyle = '#4aa3b8'; ctx.fillRect(0, H * 0.8, W, H * 0.2);
    ctx.fillStyle = PALETTE.mustard; ctx.fillRect(W * 0.66, H * 0.52, W * 0.18, H * 0.28);
  } else if (kind === 'doorway') {
    // The small picture above the desk: a rust door in a cream wall, and a cypress.
    ctx.fillStyle = '#e9d9b8'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#2e4a36';
    ctx.beginPath(); ctx.ellipse(W * 0.2, H * 0.58, W * 0.075, H * 0.27, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.rust;
    ctx.beginPath(); ctx.moveTo(W * 0.42, H * 0.84); ctx.lineTo(W * 0.42, H * 0.44); ctx.arc(W * 0.58, H * 0.44, W * 0.16, Math.PI, 0); ctx.lineTo(W * 0.74, H * 0.84); ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.mustard;
    ctx.beginPath(); ctx.arc(W * 0.69, H * 0.64, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#31405e'; ctx.fillRect(0, H * 0.84, W, H * 0.16);
  }
  tooth();
}

// The card a projector shows while it warms up: colour bars, a grid, and a circle with the
// site's name in it. The room's own drawing.
function paintTestCard(ctx) {
  const W = 1024, H = 576;
  ctx.fillStyle = '#10151c'; ctx.fillRect(0, 0, W, H);
  const bars = ['#e9e2cf', '#e2b25a', '#6fb7b0', '#7fae6a', '#c77a9e', '#d9713f', '#3d5c94'];
  bars.forEach((bar, i) => { ctx.fillStyle = bar; ctx.fillRect(Math.round(i * W / bars.length), 0, Math.ceil(W / bars.length), H * 0.7); });
  const steps = 10;
  for (let i = 0; i < steps; i++) { const v = Math.round(255 * i / (steps - 1)); ctx.fillStyle = `rgb(${v}, ${v}, ${v})`; ctx.fillRect(Math.round(i * W / steps), H * 0.7, Math.ceil(W / steps), H * 0.3); }
  ctx.strokeStyle = 'rgba(16, 21, 28, 0.55)'; ctx.lineWidth = 2;
  for (let x = W / 16; x < W; x += W / 16) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = H / 9; y < H; y += H / 9) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  // The circle, with the name across its middle.
  ctx.fillStyle = '#10151c';
  ctx.beginPath(); ctx.arc(W / 2, H / 2, 190, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#f0e6cf'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(W / 2, H / 2, 178, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(W / 2 - 178, H / 2 - 62); ctx.lineTo(W / 2 + 178, H / 2 - 62); ctx.moveTo(W / 2 - 178, H / 2 + 62); ctx.lineTo(W / 2 + 178, H / 2 + 62); ctx.stroke();
  const grot = 'Futura, "Avenir Next", "Helvetica Neue", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f0e6cf';
  ctx.font = `700 40px ${grot}`;
  ctx.fillText('STUDIA MEDIO', W / 2, H / 2 + 2);
  ctx.fillStyle = '#e2b25a';
  ctx.font = `500 24px ${grot}`;
  ctx.fillText('FOCUS', W / 2, H / 2 - 104);
  ctx.fillText('16 : 9', W / 2, H / 2 + 106);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
}

// Rounded corners and a soft edge, as a lens throws them: laid over whatever is projected.
function paintLensEdge(ctx, W, H) {
  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = '#fff';
  ctx.filter = 'blur(5px)';
  ctx.beginPath(); roundedRect(ctx2path(ctx), W - 24, H - 24, 26, W / 2, H / 2); ctx.fill();
  ctx.restore();
}

// A record seen from above: black, with a paper label. An artwork is printed on the label, and
// either way the grooves, a few shiny bands and the hole are laid over it.
function paintRecord(ctx) {
  const S = 512;
  ctx.fillStyle = '#121214';
  ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = PALETTE.rust;
  ctx.beginPath(); ctx.arc(S / 2, S / 2, 86, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.mustard;
  ctx.beginPath(); ctx.arc(S / 2, S / 2, 86, 0.3, 0.3 + Math.PI); ctx.fill();
  ctx.fillStyle = '#f1e8d2';
  ctx.font = `700 22px ${SANS}`; ctx.textAlign = 'center';
  ctx.fillText('SIDE A', S / 2, S / 2 - 34);
  ctx.textAlign = 'left';
}
function paintRecordArt(ctx, image, W) {
  const r = W * 86 / 512;
  ctx.fillStyle = '#121214';
  ctx.fillRect(0, 0, W, W);
  ctx.save();
  ctx.beginPath(); ctx.arc(W / 2, W / 2, r, 0, Math.PI * 2); ctx.clip();
  ctx.drawImage(image, ...coverCrop(image.width, image.height, r * 2, r * 2), W / 2 - r, W / 2 - r, r * 2, r * 2);
  ctx.restore();
}
function paintGrooves(ctx, W) {
  const S = 512;
  ctx.save();
  ctx.scale(W / S, W / S);
  for (let r = 96; r < S / 2 - 8; r += 3) {
    ctx.strokeStyle = `rgba(255,255,255,${r % 45 < 4 ? 0.02 : 0.07})`;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(S / 2, S / 2, r, 0, Math.PI * 2); ctx.stroke();
  }
  // Two soft wedges of sheen, so the turning shows.
  for (const a of [0.5, 3.64]) {
    const g = ctx.createConicGradient(a, S / 2, S / 2);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.04, 'rgba(255,255,255,0.16)'); g.addColorStop(0.08, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(S / 2, S / 2, S / 2 - 6, 0, Math.PI * 2); ctx.arc(S / 2, S / 2, 92, 0, Math.PI * 2, true); ctx.fill();
  }
  ctx.fillStyle = '#121214';
  ctx.beginPath(); ctx.arc(S / 2, S / 2, 7, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// The small clock's face.
function drawClockFace() {
  const S = 256;
  const canvas = makeCanvas(S, S);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f4eedf';
  ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = PALETTE.ink; ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6, r0 = i % 3 === 0 ? 88 : 98, r1 = 112;
    ctx.lineWidth = i % 3 === 0 ? 9 : 5;
    ctx.beginPath(); ctx.moveTo(S / 2 + Math.sin(a) * r0, S / 2 - Math.cos(a) * r0); ctx.lineTo(S / 2 + Math.sin(a) * r1, S / 2 - Math.cos(a) * r1); ctx.stroke();
  }
  return toTexture(canvas);
}

// ---------------------------------------------------------------------------------------------
// What is outside: the view from the window, as pictures wrapped round the room
// ---------------------------------------------------------------------------------------------

// The view is drawn by compass bearing. Bearing 0 looks straight out through the far wall
// (the balcony door), 90 looks straight out of the window; in between is the city. Each
// layer is a strip of a wide cylinder round the room, drawn so that a larger bearing is
// further left on the canvas, which is how it looks from inside.
const OUTSIDE = { b0: -24, b1: 112, W: 4096, H: 512 };
// The big rooftop sign: where it stands (bearing as seen from the wide view), how wide it
// looks, and the heights of its foot and top, all in degrees.
const SIGN = { bearing: 20.2, width: 4.0, foot: -1.75, top: 2.0, distance: 115 };

// One layer of the view. `layer` is 'far' (hills and towers), 'mid' (low cream buildings with
// tiled roofs) or 'near' (treetops and bare branches). `e0` and `e1` are the heights of the
// bottom and top of the strip in degrees above the horizon. Returns the day picture and, for
// the far and mid layers, a second picture of only the windows that are lit in the evening.
function drawOutsideLayer(layer, e0, e1) {
  const { b0, b1, W, H } = OUTSIDE;
  const canvas = makeCanvas(W, H), lights = layer === 'near' ? null : makeCanvas(W, H);
  const ctx = canvas.getContext('2d'), lit = lights ? lights.getContext('2d') : null;
  const rand = makeRandom(515 + layer.length * 37);
  const ppd = W / (b1 - b0), ppv = H / (e1 - e0);
  const X = (b) => (b1 - b) * ppd, Y = (e) => (e1 - e) * ppv;
  const pick = (list) => list[Math.floor(rand() * list.length)];
  // A box between two bearings and two heights.
  const box = (c, ba, bb, ea, eb, color) => { c.fillStyle = color; c.fillRect(X(bb), Y(eb), X(ba) - X(bb), Y(ea) - Y(eb)); };

  if (layer === 'far') {
    // Hills on the horizon, with haze below them.
    ctx.fillStyle = '#93a3b3';
    ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) ctx.lineTo(x, Y(0.75 + Math.sin(x * 0.004) * 0.3 + Math.sin(x * 0.011 + 2) * 0.16));
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    box(ctx, b0, b1, e0, 0.15, '#a9b4bb');
    // Mid-rise blocks scattered along the horizon.
    for (let b = b0; b < b1; b += 0.9 + rand() * 2.2) {
      const w = 0.35 + rand() * 0.7, h = 0.5 + rand() * 0.9;
      box(ctx, b, b + w, -0.6, h, pick(['#b9bdbd', '#c7c2b6', '#a8b0b8', '#bdb3a6']));
    }
    // The towers: a modest cluster, to the right of the sign and further away.
    const towers = [
      [10.6, 0.8, 1.7, '#9aa7b4'], [11.5, 0.6, 1.3, '#c9c3b4'], [12.3, 0.8, 2.2, '#7f8e9d'], [13.3, 0.7, 1.7, '#b4bcc2'],
      [14.1, 0.9, 2.5, '#8d9aa6'], [15.1, 0.7, 1.9, '#cfc8b8'], [15.9, 0.8, 2.3, '#74859a'], [16.8, 0.6, 1.6, '#aab4ba'],
      [17.5, 0.5, 1.2, '#c4bdae'], [9.6, 0.7, 1.2, '#b0b8bc'],
    ];
    for (const [b, w, h, color] of towers) {
      box(ctx, b, b + w, -0.8, h, color);
      box(ctx, b, b + w * 0.28, -0.8, h, 'rgba(20, 30, 45, 0.16)');     // the shaded side
      box(ctx, b + w * 0.2, b + w * 0.8, h, h + 0.12, color);          // plant room on the roof
      // Bands of windows.
      for (let e = -0.4; e < h - 0.18; e += 0.24) {
        box(ctx, b + 0.06, b + w - 0.06, e, e + 0.1, 'rgba(40, 55, 75, 0.36)');
        for (let k = 0; k < 6; k++) if (rand() < 0.42) {
          const wb = b + 0.08 + rand() * (w - 0.26);
          box(lit, wb, wb + 0.1 + rand() * 0.12, e, e + 0.1, rand() < 0.75 ? '#ffc880' : '#fff0d0');
        }
      }
    }
    return { map: toTexture(canvas, { anisotropy: 4 }), lights: toTexture(lights, { anisotropy: 4 }) };
  }

  if (layer === 'mid') {
    // Low buildings: cream walls, terracotta or flat pale roofs, dark window dots.
    const creams = ['#e9e1cf', '#e2d8c2', '#efe9da', '#dcd2bd', '#e6dccb'];
    const tiles = ['#b3623f', '#a8573a', '#bd6e49', '#9c5237'];
    const house = (b, w, base, top, wall, roof) => {
      box(ctx, b, b + w, e0, top, wall);
      box(ctx, b, b + w * 0.22, e0, top, 'rgba(60, 50, 40, 0.12)');
      if (roof) {
        ctx.fillStyle = roof;
        ctx.beginPath();
        ctx.moveTo(X(b - 0.08), Y(top)); ctx.lineTo(X(b + w * 0.18), Y(top + 0.42)); ctx.lineTo(X(b + w * 0.82), Y(top + 0.42)); ctx.lineTo(X(b + w + 0.08), Y(top));
        ctx.closePath(); ctx.fill();
      } else box(ctx, b - 0.05, b + w + 0.05, top, top + 0.09, '#f4f1ea');
      for (let e = top - 0.34; e > base; e -= 0.42) {
        for (let wb = b + 0.16; wb < b + w - 0.2; wb += 0.3) {
          if (rand() < 0.25) continue;
          box(ctx, wb, wb + 0.13, e - 0.17, e, '#59616a');
          if (rand() < 0.4) box(lit, wb, wb + 0.13, e - 0.17, e, rand() < 0.7 ? '#ffc47a' : '#ffe0b0');
        }
      }
    };
    // A back row a little higher, then a front row.
    for (const [base, lift] of [[-3.4, 0], [-4.6, -1.2]]) {
      for (let b = b0 - 1; b < b1;) {
        const w = 1.2 + rand() * 2.4, top = -1.7 + lift + rand() * 0.9;
        if (rand() < 0.82) house(b, w, base, top, pick(creams), rand() < 0.6 ? pick(tiles) : null);
        b += w + (rand() < 0.4 ? 0.1 : 0.4 + rand() * 1.2);
      }
    }
    // The building the sign stands on: taller, cream, flat-roofed, with a stepped front.
    // (This layer is drawn round the middle of the room and the sign is placed from the wide
    // view's camera, further back, so the building sits a little further round than the sign.)
    const sb = SIGN.bearing + 0.8, top = SIGN.foot + 0.06;
    box(ctx, sb - 3.6, sb + 3.8, e0, top - 0.7, '#ddd2b8');
    box(ctx, sb - 2.7, sb + 2.9, e0, top, '#e6dcc4');
    box(ctx, sb - 2.7, sb - 1.8, e0, top, 'rgba(60, 50, 40, 0.16)');
    box(ctx, sb - 2.8, sb + 3.0, top - 0.1, top + 0.03, '#f6f2e8');
    for (const row of [0, 1, 2]) for (let wb = sb - 2.35; wb < sb + 2.6; wb += 0.55) {
      const e = top - 0.5 - row * 0.95;
      box(ctx, wb, wb + 0.28, e - 0.55, e, '#6a6f73');
      if (rand() < 0.45) box(lit, wb, wb + 0.28, e - 0.55, e, '#ffc47a');
    }
    // A neighbour's flat pale roof beyond the balcony.
    box(ctx, -14, 13, e0, -3.6, '#dfe3e3');
    box(ctx, -14, 13, -3.75, -3.6, '#f4f4f0');
    // Round dark trees between the houses.
    for (let i = 0; i < 70; i++) {
      const b = b0 + rand() * (b1 - b0), e = -3.6 + rand() * 1.6, r = (0.35 + rand() * 0.5) * ppd;
      ctx.fillStyle = pick(['#4f6a4c', '#5d7858', '#48614a']);
      for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.ellipse(X(b) + (k - 1) * r * 0.7, Y(e) + (k % 2) * r * 0.3, r, r * 0.8, 0, 0, Math.PI * 2); ctx.fill(); }
    }
    // Air between here and there.
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(206, 214, 220, 0.2)';
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    return { map: toTexture(canvas, { anisotropy: 4 }), lights: toTexture(lights, { anisotropy: 4 }) };
  }

  // Near: a bank of dark treetops, a little taller beyond the balcony, and a few bare branches.
  const crown = (b) => {
    const t = THREE.MathUtils.smoothstep(b, 9, 20);     // 0 beyond the balcony, 1 in front of the city
    return (0.6 - 6.3 * t) + Math.sin(b * 0.9) * 0.5 + Math.sin(b * 2.3 + 1) * 0.3;
  };
  const greens = ['#3d5a3c', '#34513a', '#466645', '#2f4a36', '#4d6d48'];
  // A solid bank first, then rounded crowns over it: lighter ones on top, darker ones below.
  ctx.fillStyle = '#34513a';
  ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 6) ctx.lineTo(x, Y(crown(b1 - x / ppd) - 0.9));
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  for (let pass = 0; pass < 13; pass++) {
    for (let b = b0 - 1; b < b1 + 1; b += 0.3 + rand() * 0.45) {
      const e = crown(b) - 0.5 - pass * 1.25 - rand() * 1.1, r = (0.55 + rand() * 0.75) * ppd;
      ctx.fillStyle = pass === 0 && rand() < 0.5 ? '#557a4e' : pick(greens);
      ctx.beginPath(); ctx.ellipse(X(b), Y(e), r, r * (0.7 + rand() * 0.3) * ppv / ppd, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Leaf flecks, lighter where the sky reaches them.
  for (let i = 0; i < 9000; i++) {
    const b = b0 + rand() * (b1 - b0), e = crown(b) - 0.4 - rand() * 17;
    ctx.fillStyle = rand() < 0.5 ? 'rgba(120, 150, 100, 0.25)' : 'rgba(20, 34, 24, 0.25)';
    ctx.beginPath(); ctx.ellipse(X(b), Y(e), 4 + rand() * 5, 2 + rand() * 2, 0, 0, Math.PI * 2); ctx.fill();
  }
  // A few bare branches standing up out of the leaves in front of the city.
  ctx.strokeStyle = '#6d6259'; ctx.lineCap = 'round';
  const branch = (x, y, angle, length, width) => {
    if (length < 12) return;
    const x1 = x + Math.sin(angle) * length, y1 = y - Math.cos(angle) * length;
    ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x1, y1); ctx.stroke();
    branch(x1, y1, angle + 0.18 + rand() * 0.3, length * (0.62 + rand() * 0.14), width * 0.68);
    branch(x1, y1, angle - 0.16 - rand() * 0.3, length * (0.6 + rand() * 0.14), width * 0.68);
  };
  ctx.fillStyle = '#2f4a36';
  ctx.fillRect(0, H - 14, W, 14); // a solid foot: the strip below the picture repeats this row
  for (const b of [22.6, 34.2, 39.5, 47, 58, 66, 83]) branch(X(b), Y(crown(b) - 1), (rand() - 0.5) * 0.3, 52 + rand() * 22, 4);
  return { map: toTexture(canvas, { anisotropy: 4 }), lights: null };
}

// The rooftop sign, seen from behind: three lines of big separate letters on an open metal
// frame with rounded top corners. Because we stand behind it, the whole sign is mirrored:
// each line reads right to left and every letter is flipped. It is drawn the right way round
// first and then flipped as one picture, which is exactly what looking from behind does.
// Returns the day picture (dark letters and frame, clear between them) and the evening one
// (only the glow of the bulbs spilling round the letters).
function drawSign(lines = ['GRAND', 'LAKE', 'THEATRE']) {
  const W = 1024, H = 960;
  const face = '"Arial Black", "Helvetica Neue", Impact, Arial, sans-serif';
  const paint = (glow) => {
    const canvas = makeCanvas(W, H);
    const ctx = canvas.getContext('2d');
    ctx.translate(W, 0);
    ctx.scale(-1, 1);          // the flip: from here on everything is drawn as from the front
    const left = 70, right = W - 70, top = 46, bottom = H - 16;
    if (!glow) {
      // The frame: two tall legs, a rounded top, and a lattice of thin rails behind the letters.
      ctx.strokeStyle = '#3b4046'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.lineWidth = 13;
      ctx.beginPath(); roundedRect(ctx2path(ctx), right - left, bottom - top + 120, 120, W / 2, (top + bottom + 120) / 2); ctx.stroke();
      ctx.lineWidth = 5;
      for (let y = top + 70; y < bottom; y += 62) { ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke(); }
      for (let x = left + 74; x < right - 20; x += 74) { ctx.beginPath(); ctx.moveTo(x, top + 8); ctx.lineTo(x, bottom); ctx.stroke(); }
      ctx.lineWidth = 3;
      for (let x = left; x < right - 20; x += 148) {
        ctx.beginPath(); ctx.moveTo(x, bottom); ctx.lineTo(x + 148, bottom - 124); ctx.moveTo(x + 148, bottom); ctx.lineTo(x, bottom - 124); ctx.stroke();
      }
    }
    // The letters: each line is spread to the full width, with its letters apart.
    const rows = [{ size: 250, y: 300 }, { size: 250, y: 560 }, { size: 196, y: 792 }];
    lines.forEach((word, i) => {
      const row = rows[i];
      ctx.font = `900 ${row.size}px ${face}`;
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'center';
      const usable = right - left - 100, cell = usable / word.length;
      for (let k = 0; k < word.length; k++) {
        const cx = left + 50 + cell * (k + 0.5);
        ctx.save();
        ctx.translate(cx, row.y);
        const wide = ctx.measureText(word[k]).width;
        ctx.scale(Math.min(1, (cell - 16) / wide), 1);
        if (glow) {
          ctx.shadowColor = '#ffb04a'; ctx.shadowBlur = 26;
          ctx.strokeStyle = '#ffd9a0'; ctx.lineWidth = 9;
          ctx.strokeText(word[k], 0, 0);
        } else {
          ctx.fillStyle = '#23272c';
          ctx.fillText(word[k], 0, 0);
        }
        ctx.restore();
      }
    });
    return toTexture(canvas, { anisotropy: 8 });
  };
  return { map: paint(false), lights: paint(true) };
}

// Lets roundedRect (written for three.js paths) draw on a canvas context: three's absarc
// takes (x, y, r, start, end, clockwise), the canvas arc takes the same order.
function ctx2path(ctx) {
  return {
    moveTo: (x, y) => ctx.moveTo(x, y),
    lineTo: (x, y) => ctx.lineTo(x, y),
    absarc: (x, y, r, a0, a1) => ctx.arc(x, y, r, a0, a1, false),
  };
}

// Spine titles: set dressing that points at what the owner makes (photobooks, films, music,
// writing). 64 of them, one per spine design, so no title appears twice in a row.
const TITLES = [
  'DJ SETS', 'Notes on Light', 'ANALOG', 'Long Play', 'THE DARKROOM', 'Liner Notes', 'SILVER HALIDE', 'Side A',
  'HALFTONE', 'Slow Shutter', 'VINYL', 'Available Light', 'STUDIO', 'B-Sides', 'DOUBLE EXPOSURE', 'Field Recordings',
  'ESSAYS', 'Golden Hour', 'THIRTY-FIVE', 'Cut to Black', 'NOTES', 'Mixtape', 'MONOCHROME', 'Reel Two',
  'PROOFS', 'Blue Hour', 'SCREENPLAY', 'Crate Digging', 'PORTRAITS', 'Low End', 'ZINE', 'Dust & Scratches',
  'In the Margins', 'STREET', 'Old Things, New Life', 'SOUNDTRACK', 'Trying Times', 'FRAMES', 'Yellow, For Now', 'MONTAGE',
  'Concert Thoughts', 'AGENCY', 'Small Rooms', 'NEGATIVE SPACE', 'Morning Pages', 'ROLL 36', 'A Year of Dusk', 'SIDE B',
  'Still Life', 'TAPE', 'Night Bus', 'RHYTHM', 'Letters Home', 'ATLAS', 'Paper & Ink', 'WAYFINDING',
  'Quiet Machines', 'LANDSCAPES', 'Soft Light', 'SCORE', 'On Beginnings', 'ISO 400', 'Slow Systems', 'Dark Slides',
];

// One picture holding 64 different spines. Clear pixels let the book's own colour show;
// rows: 0 is light ink for dark covers, 1 is dark ink for pale covers.
const SPINES = { cols: 32, rows: 2, cw: 128, ch: 512 };
function drawSpines() {
  const { cols, rows, cw, ch } = SPINES;
  const canvas = makeCanvas(cols * cw, rows * ch);
  const ctx = canvas.getContext('2d');
  const rand = makeRandom(404);
  const faces = ['Georgia, serif', '"Gill Sans", "Avenir Next", sans-serif', 'Baskerville, Georgia, serif', 'Futura, "Avenir Next", sans-serif', 'Didot, Georgia, serif', '"Avenir Next Condensed", "Helvetica Neue", sans-serif'];
  const text = (label, cx, cy, size, face, color, weight = '600', limit = 0) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 2);        // reads from the top of the spine down
    ctx.scale(0.62, 1.14);          // undo the squeeze of a narrow spine
    ctx.font = `${weight} ${size}px ${face}`;
    const room = (limit || 380) / 0.62, wide = ctx.measureText(label).width;
    if (wide > room) ctx.font = `${weight} ${Math.floor(size * room / wide)}px ${face}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(label, 0, 2);
    ctx.restore();
  };
  for (let row = 0; row < rows; row++) {
    const inks = row === 0 ? ['#e2cf9d', '#f0e7d2', '#d9b97a', '#f3ecdc'] : ['#26262b', '#1d2440', '#5a2a22', '#2f3f37'];
    for (let col = 0; col < cols; col++) {
      const i = row * cols + col;
      const x0 = col * cw, y0 = row * ch;
      const top = y0 + 4, bottom = y0 + ch - 30; // the bottom strip stays clear (see book shape)
      const inkColor = inks[Math.floor(rand() * inks.length)];
      const face = faces[Math.floor(rand() * faces.length)];
      // The last design of each row belongs to a photobook that also shows its cover.
      const title = col === cols - 1 ? (row === 0 ? 'GRAIN' : 'CONTACT SHEETS') : TITLES[i % TITLES.length];
      const style = col === cols - 1 ? 0 : i % 6;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, y0, cw, ch - 26);
      ctx.clip();
      ctx.fillStyle = inkColor;
      if (style === 0) {
        // Two bands at the head and foot, title between.
        ctx.fillRect(x0, top + 34, cw, 7); ctx.fillRect(x0, top + 48, cw, 3);
        ctx.fillRect(x0, bottom - 48, cw, 7); ctx.fillRect(x0, bottom - 34, cw, 3);
        text(title, x0 + cw / 2, y0 + ch * 0.48, 54, face, inkColor, '600', 300);
      } else if (style === 1) {
        // A paper label.
        ctx.fillStyle = row === 0 ? '#efe6d0' : '#2a2a2f';
        ctx.fillRect(x0 + 14, top + 70, cw - 28, 250);
        text(title, x0 + cw / 2, top + 195, 46, face, row === 0 ? '#2a2622' : '#efe6d0', '600', 228);
        ctx.fillStyle = inkColor;
        ctx.beginPath(); ctx.arc(x0 + cw / 2, bottom - 46, 14, 0, Math.PI * 2); ctx.fill();
      } else if (style === 2) {
        // Plain, with a small mark at the foot.
        text(title, x0 + cw / 2, y0 + ch * 0.4, 58, face, inkColor, '700', 330);
        ctx.fillRect(x0 + cw / 2 - 16, bottom - 60, 32, 32);
      } else if (style === 3) {
        // A wide block of ink at the head with the title knocked back below.
        ctx.fillRect(x0, top, cw, 112);
        text(title, x0 + cw / 2, y0 + ch * 0.56, 50, face, inkColor, '600', 270);
        ctx.fillRect(x0 + 30, bottom - 30, cw - 60, 5);
      } else if (style === 4) {
        // Thin rules all the way down, title in a gap.
        for (let k = 0; k < 5; k++) ctx.fillRect(x0, top + 26 + k * 13, cw, 4);
        for (let k = 0; k < 5; k++) ctx.fillRect(x0, bottom - 86 + k * 13, cw, 4);
        text(title, x0 + cw / 2, y0 + ch * 0.48, 48, face, inkColor, '500', 230);
      } else {
        // Small title near the head, a diamond in the middle.
        text(title, x0 + cw / 2, y0 + ch * 0.3, 44, face, inkColor, '600', 250);
        ctx.save();
        ctx.translate(x0 + cw / 2, y0 + ch * 0.72);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-15, -15, 30, 30);
        ctx.restore();
      }
      ctx.restore();
    }
  }
  const texture = toTexture(canvas, { anisotropy: 8 });
  texture.premultiplyAlpha = true;
  return texture;
}

// Small black-and-white "photographs", drawn as simple tonal shapes with film grain.
// `kind` is 'tree', 'pier' or 'figure'. Draws into the given rectangle of a canvas.
function paintPhoto(ctx, kind, x, y, w, h, seed) {
  const rand = makeRandom(seed);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.translate(x, y);
  const grad = (stops) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    for (const [t, c] of stops) g.addColorStop(t, c);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  };
  if (kind === 'tree') {
    // A lone tree on a misty horizon.
    grad([[0, '#8f8d88'], [0.62, '#d9d5cc'], [0.63, '#77746e'], [1, '#34322f']]);
    ctx.fillStyle = 'rgba(40, 38, 36, 0.9)';
    ctx.fillRect(w * 0.625, h * 0.4, w * 0.012, h * 0.24);
    for (let i = 0; i < 46; i++) {
      const a = rand() * Math.PI * 2, r = rand() * w * 0.09;
      ctx.beginPath();
      ctx.arc(w * 0.63 + Math.cos(a) * r, h * 0.37 + Math.sin(a) * r * 0.75, w * (0.02 + rand() * 0.027), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'pier') {
    // A pier running out into a pale sea.
    grad([[0, '#c9c6bf'], [0.46, '#ebe8e1'], [0.47, '#9d9a94'], [1, '#5b5955']]);
    ctx.fillStyle = '#262524';
    ctx.beginPath();
    ctx.moveTo(w * 0.1, h); ctx.lineTo(w * 0.46, h * 0.5); ctx.lineTo(w * 0.5, h * 0.5); ctx.lineTo(w * 0.42, h);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 7; i++) {
      const t = i / 7, px = w * (0.13 + t * 0.33), py = h * (0.96 - t * 0.46), ph = h * (0.2 - t * 0.17);
      ctx.fillRect(px, py - ph, Math.max(1.5, w * 0.012 * (1 - t)), ph);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.arc(w * 0.74, h * 0.2, w * 0.05, 0, Math.PI * 2); ctx.fill();
  } else {
    // A figure crossing a sunlit street, with a long shadow.
    grad([[0, '#2f2e2c'], [0.44, '#4a4845'], [0.45, '#d6d2c9'], [1, '#b3afa6']]);
    ctx.fillStyle = '#1d1c1b';
    for (let i = 0; i < 5; i++) ctx.fillRect(w * (i * 0.22 - 0.02), h * (0.06 + rand() * 0.12), w * 0.17, h * 0.4);
    ctx.fillStyle = '#e6e2d8';
    for (let i = 0; i < 9; i++) ctx.fillRect(w * (0.04 + rand() * 0.9), h * (0.16 + rand() * 0.2), w * 0.03, h * 0.05);
    ctx.fillStyle = '#161615';
    ctx.beginPath(); ctx.arc(w * 0.56, h * 0.5, w * 0.022, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(w * 0.54, h * 0.52, w * 0.04, h * 0.2);
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(w * 0.54, h * 0.72); ctx.lineTo(w * 0.58, h * 0.72); ctx.lineTo(w * 0.94, h * 0.98); ctx.lineTo(w * 0.84, h * 0.98);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  const flecks = Math.round(w * h / 36);
  for (let i = 0; i < flecks; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect(rand() * w, rand() * h, 1.3, 1.3);
  }
  ctx.restore();
}

// The drawings a picture surface can show, by name: its own size in pixels and how to paint
// it. `words` is the room's content, for the drawings that carry text.
const DRAWINGS = {
  record: { w: 512, h: 512, paint: (ctx) => paintRecord(ctx) },
  folds: { w: 2048, h: 1152, paint: (ctx) => paintWallpaper(ctx, 2048, 1152) },
  // A photo on the gallery wall that has not arrived yet: bare paper.
  paper: { w: 8, h: 8, paint: (ctx) => { ctx.fillStyle = '#cfcabf'; ctx.fillRect(0, 0, 8, 8); } },
};
for (const kind of ['dunes', 'bridge', 'pool', 'doorway']) {
  DRAWINGS[kind] = { w: 480, h: 600, paint: (ctx, seed) => paintArt(ctx, kind, seed) };
}
for (const kind of ['tree', 'pier', 'figure']) {
  DRAWINGS[kind] = { w: 380, h: 480, paint: (ctx, seed) => paintPhoto(ctx, kind, 0, 0, 380, 480, seed) };
}

// Makes the picture for one named surface (see PICTURES). Returns picture(name, w, h, opts):
// `w` and `h` are the surface's real size, which only matters for a supplied image (it is
// cropped to fill that shape); `seed` varies a drawing; `over(ctx, W, H)` draws on top of
// whatever is shown (the desktop's icons, the projector's soft edge); `fit(ctx, image, W)` lays a
// supplied image in its own way instead of filling the surface. A supplied image
// arrives late: the drawing shows until then, and `changed()` is called when it is in. If it
// cannot be loaded the drawing stays and `failed(name, src)` is called. `long` caps the longer
// side of a supplied image's picture (low quality asks for less).
function createPictures(words, changed, failed, long = 1024) {
  let loader = null, gone = false;
  picture.dispose = () => { gone = true; };
  return picture;
  function picture(name, w, h, { seed = 1, over = null, fit = null, anisotropy = 8, size = 1024, given = null } = {}) {
    // A place told of several photos (`more`) shows the one whose turn it is today.
    const told = words.pictures[name];
    const entry = given || Object.assign({}, PICTURES[name], told && told.more && told.more.length ? pickForDay([told, ...told.more], new Date()) : told);
    const drawing = DRAWINGS[entry.draw] || DRAWINGS[PICTURES[name].draw];
    const canvas = makeCanvas(drawing.w, drawing.h);
    const ctx = canvas.getContext('2d');
    let image = null, asked = entry.src || null, longest = size;
    // The drawing, or the supplied image once it has arrived, and then whatever is laid over.
    const paint = () => {
      const W = canvas.width, H = canvas.height;
      if (image && fit) fit(ctx, image, W);
      else if (image) {
        ctx.drawImage(image, ...coverCrop(image.width, image.height, W, H, entry.at, entry.zoom), 0, 0, W, H);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        drawing.paint(ctx, seed, words);
      }
      if (over) over(ctx, canvas.width, canvas.height);
    };
    paint();
    const texture = toTexture(canvas, { anisotropy });
    const load = () => {
      const src = asked;
      loader = loader || new THREE.ImageLoader().setCrossOrigin('anonymous');
      loader.load(src, (loaded) => {
        if (gone || asked !== src) return; // the room was disposed of while the image was on its way
        // The canvas takes the surface's own shape, and the image is cropped to fill it.
        // `size` is its longer side: the big surfaces seen close up ask for more.
        const L = Math.min(longest, long);
        canvas.width = w >= h ? L : Math.round(L * w / h); canvas.height = w >= h ? Math.round(L * h / w) : L;
        image = loaded;
        paint();
        texture.dispose(); // its size changed, so the graphics card needs a fresh one
        texture.needsUpdate = true;
        if (changed) changed();
      }, undefined, () => { if (failed && !gone) failed(name, src); });
    };
    if (asked) load();
    // Another image in its place, or none: the drawing again.
    // (`sharp` is a new longest side for it, for a bigger copy of the same photo.)
    texture.userData.show = (src, sharp = longest) => {
      if (asked === src) return;
      asked = src; longest = sharp;
      if (src) return load();
      image = null;
      canvas.width = drawing.w; canvas.height = drawing.h;
      paint();
      texture.dispose();
      texture.needsUpdate = true;
    };
    return texture;
  }
}

// Covers that face the room: photobooks and record sleeves. One picture holds four of them
// side by side; `COVERS` says which quarter each one is.
const COVERS = { contactSheets: 0, grain: 1, longPlay: 2, sideA: 3 };
function drawCovers() {
  const S = 512;
  const canvas = makeCanvas(S * 4, S);
  const ctx = canvas.getContext('2d');
  const rand = makeRandom(660);
  const serif = 'Didot, Baskerville, Georgia, serif', grot = 'Futura, "Avenir Next", "Helvetica Neue", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // 0: a photobook in cream cloth with a tipped-in photograph.
  ctx.fillStyle = '#e4d9c1'; ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = '#f3ede0'; ctx.fillRect(86, 62, 340, 256);
  paintPhoto(ctx, 'figure', 96, 72, 320, 236, 41);
  ctx.fillStyle = '#2a2622';
  ctx.font = `600 40px ${serif}`;
  ctx.fillText('CONTACT SHEETS', S / 2, 386);
  ctx.font = `400 22px ${grot}`;
  ctx.fillText('photographs  2019 to 2024', S / 2, 436);

  // 1: a photobook in navy cloth, title stamped large.
  let x = S;
  ctx.fillStyle = PALETTE.navy; ctx.fillRect(x, 0, S, S);
  ctx.fillStyle = '#e2cf9d';
  ctx.font = `700 118px ${serif}`;
  ctx.fillText('GRAIN', x + S / 2, 180);
  ctx.fillRect(x + 150, 262, S - 300, 4);
  paintPhoto(ctx, 'pier', x + 176, 300, 160, 120, 57);
  ctx.font = `400 20px ${grot}`;
  ctx.fillText('thirty-six frames', x + S / 2, 458);

  // 2: a record sleeve, a low sun in rings over a cream field.
  x = S * 2;
  ctx.fillStyle = '#e9dcc0'; ctx.fillRect(x, 0, S, S);
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = [PALETTE.rust, '#e9dcc0', PALETTE.mustard, '#e9dcc0', PALETTE.navy, '#e9dcc0', PALETTE.rust][i];
    ctx.beginPath(); ctx.arc(x + S / 2, S * 0.56, 190 - i * 27, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#e9dcc0'; ctx.fillRect(x, S * 0.56, S, S);
  ctx.fillStyle = PALETTE.navy;
  ctx.font = `700 54px ${grot}`;
  ctx.fillText('LONG PLAY', x + S / 2, S * 0.72);
  ctx.font = `400 21px ${grot}`;
  ctx.fillText('side one  /  side two  /  33 rpm', x + S / 2, S * 0.83);

  // 3: a record sleeve in teal with a row of bars, like a level meter.
  x = S * 3;
  ctx.fillStyle = PALETTE.teal; ctx.fillRect(x, 0, S, S);
  for (let i = 0; i < 15; i++) {
    const h = 40 + Math.abs(Math.sin(i * 1.3 + 0.6)) * 210 + rand() * 30;
    ctx.fillStyle = i % 4 === 2 ? PALETTE.mustard : '#e9dcc0';
    ctx.fillRect(x + 64 + i * 26, 330 - h, 14, h);
  }
  ctx.fillStyle = '#e9dcc0';
  ctx.font = `700 46px ${grot}`;
  ctx.textAlign = 'left';
  ctx.fillText('SIDE A', x + 64, 398);
  ctx.font = `400 20px ${grot}`;
  ctx.fillText('live sets, late', x + 64, 444);
  ctx.textAlign = 'center';

  // Print tooth over everything.
  for (let i = 0; i < 16000; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,250,235,0.08)' : 'rgba(40,30,20,0.06)';
    ctx.fillRect(rand() * S * 4, rand() * S, 1.5, 1.5);
  }
  return toTexture(canvas);
}

// The engraved ring round the camera lens.
function drawLensRing() {
  const S = 256;
  const canvas = makeCanvas(S, S);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#121214';
  ctx.fillRect(0, 0, S, S);
  const label = 'STUDIO  40mm  1:1.8   \u00b7   VVS   \u00b7   ';
  ctx.fillStyle = '#e8e4da';
  ctx.font = `600 19px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const radius = S * 0.5 * 0.83;
  for (let i = 0; i < label.length; i++) {
    const a = -Math.PI / 2 + (i / label.length) * Math.PI * 2;
    ctx.save();
    ctx.translate(S / 2 + Math.cos(a) * radius, S / 2 + Math.sin(a) * radius);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillText(label[i], 0, 0);
    ctx.restore();
  }
  return toTexture(canvas);
}

// Banded leaves for the snake plant: u runs across the blade, v along it.
function drawLeafBands() {
  const W = 64, H = 256;
  const noise = makeNoise(321);
  const canvas = makeCanvas(W, H);
  paintPixels(canvas, (u, v) => {
    const band = noise(u * 2, v * 26 + Math.sin(u * 6) * 0.8, 2, 26);
    const edge = Math.min(u, 1 - u) < 0.09 ? 1 : 0;
    const dark = band > 0.5 ? 1 : 0.72;
    return edge ? [206, 196, 120] : [112 * dark, 150 * dark, 100 * dark];
  });
  return toTexture(canvas);
}

// The monstera's leaf, as two pictures: its colour with the veins, and its outline (white is
// leaf). The outline is what gives the leaf its shape: a smooth heart, split in from the edge
// between the side veins, with a few holes near the midrib. The leaf's own space has the stem
// at (0, 0) and the tip at (0, 1); LEAF_BOX is the part of that space the pictures cover.
const LEAF_BOX = { x0: -0.56, x1: 0.56, y0: -0.27, y1: 1.03 };
function drawMonsteraLeaf() {
  const S = 1024;
  const colour = makeCanvas(S, S), cut = makeCanvas(S, S);
  const c = colour.getContext('2d'), a = cut.getContext('2d');
  const rand = makeRandom(4242);
  const X = (x) => (x - LEAF_BOX.x0) / (LEAF_BOX.x1 - LEAF_BOX.x0) * S;
  const Y = (y) => (1 - (y - LEAF_BOX.y0) / (LEAF_BOX.y1 - LEAF_BOX.y0)) * S;
  const unit = S / (LEAF_BOX.x1 - LEAF_BOX.x0); // pixels per leaf length, across

  // The outline: a heart, its two lobes reaching back past the stem.
  const outline = [];
  for (let i = 0; i < 240; i++) {
    const t = (i / 240) * Math.PI * 2;
    const y = (5 - (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))) / 22;
    outline.push([0.52 * Math.pow(Math.sin(t), 3), y < 0 ? y * 0.78 : y]);
  }
  // How far the leaf reaches from the point (0, y0) on the midrib in the direction `angle`
  // (measured from the tip's direction, towards one side).
  const reach = (y0, angle) => {
    const dx = Math.sin(angle), dy = Math.cos(angle);
    let best = 0;
    for (let i = 0; i < outline.length; i++) {
      const [ax, ay] = outline[i], [bx, by] = outline[(i + 1) % outline.length];
      const ex = bx - ax, ey = by - ay, den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((ax) * ey - (ay - y0) * ex) / den, u = ((ax) * dy - (ay - y0) * dx) / den;
      if (t > 0 && u >= 0 && u <= 1 && ax + ex * u >= -1e-6) best = Math.max(best, t);
    }
    return best;
  };

  a.fillStyle = '#000'; a.fillRect(0, 0, S, S);
  a.fillStyle = '#fff';
  a.beginPath();
  outline.forEach(([x, y], i) => { if (i === 0) a.moveTo(X(x), Y(y)); else a.lineTo(X(x), Y(y)); });
  a.closePath(); a.fill();

  // The colour: deep green, a little lighter towards the edge, mottled.
  const noise = makeNoise(77);
  const base = new THREE.Color(PALETTE.monstera).convertLinearToSRGB();
  paintPixels(colour, (u, v, x, y) => {
    const edge = Math.min(1, Math.abs(u - 0.5) * 2.2);
    const k = 0.9 + 0.16 * edge + (noise(x * 0.02, y * 0.02, 64, 64) - 0.5) * 0.1;
    return [base.r * 255 * k, base.g * 255 * (k + 0.02), base.b * 255 * k];
  });

  // Side veins leave the midrib in pairs, sweeping back near the stem and forward near the tip.
  const veins = [];
  for (let i = 0; i < 6; i++) veins.push({ y: 0.02 + 0.15 * i, angle: THREE.MathUtils.degToRad(118 - 15.5 * i) });
  c.lineCap = 'round';
  for (const side of [-1, 1]) {
    for (const vein of veins) {
      const len = reach(vein.y, vein.angle);
      const ex = side * Math.sin(vein.angle) * len, ey = vein.y + Math.cos(vein.angle) * len;
      // A soft dark valley either side of the vein, then the pale vein itself, bending to the tip.
      for (const [width, style] of [[0.03, 'rgba(26, 54, 30, 0.22)'], [0.0075, 'rgba(146, 186, 116, 0.9)']]) {
        c.strokeStyle = style; c.lineWidth = width * unit;
        c.beginPath(); c.moveTo(X(0), Y(vein.y));
        c.quadraticCurveTo(X(ex * 0.5), Y(vein.y + (ey - vein.y) * 0.5 - 0.02), X(ex * 1.05), Y(ey + 0.03));
        c.stroke();
      }
    }
    // Between each pair of veins: a split in from the edge, and on some a hole near the midrib.
    for (let i = 0; i < veins.length - 1; i++) {
      const y0 = (veins[i].y + veins[i + 1].y) / 2, angle = (veins[i].angle + veins[i + 1].angle) / 2;
      const len = reach(y0, angle), dx = side * Math.sin(angle), dy = Math.cos(angle);
      const inner = len * (0.34 + rand() * 0.14);
      const px = -dy, py = dx; // across the split
      const at2 = (d, off) => [X(dx * d + px * off), Y(y0 + dy * d + py * off)];
      a.fillStyle = '#000';
      a.beginPath();
      a.moveTo(...at2(inner, -0.006)); a.quadraticCurveTo(...at2(len * 0.75, -0.012), ...at2(len * 1.2, -0.044));
      a.lineTo(...at2(len * 1.2, 0.044)); a.quadraticCurveTo(...at2(len * 0.75, 0.012), ...at2(inner, 0.006));
      a.closePath(); a.fill();
      a.beginPath(); a.arc(...at2(inner, 0), 0.006 * unit, 0, Math.PI * 2); a.fill();
      if (i < veins.length - 2 && (i + (side > 0 ? 1 : 0)) % 2 === 0) {
        const [hx, hy] = at2(len * 0.15 + 0.03, 0);
        a.beginPath();
        a.ellipse(hx, hy, (0.04 + rand() * 0.012) * unit, 0.017 * unit, Math.atan2(-dy, dx), 0, Math.PI * 2);
        a.fill();
      }
    }
  }
  // The midrib, last, so it runs over everything.
  c.strokeStyle = 'rgba(26, 54, 30, 0.25)'; c.lineWidth = 0.05 * unit;
  c.beginPath(); c.moveTo(X(0), Y(0)); c.lineTo(X(0), Y(0.99)); c.stroke();
  c.strokeStyle = '#a9c98a'; c.lineWidth = 0.014 * unit;
  c.beginPath(); c.moveTo(X(0), Y(-0.005)); c.lineTo(X(0), Y(0.985)); c.stroke();
  return { map: toTexture(colour, { anisotropy: 16 }), cut: toTexture(cut, { srgb: false, anisotropy: 16 }) };
}

// The fiddle leaf fig's leaf: leathery dark green with a pale midrib and pale side veins that
// curve up towards the edge. u runs across the leaf and v from the stem (bottom) to the tip.
function drawFigLeaf() {
  const W = 256, H = 512;
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const noise = makeNoise(515);
  const base = new THREE.Color(PALETTE.figLeaf).convertLinearToSRGB();
  paintPixels(canvas, (u, v, x, y) => {
    const k = 0.92 + 0.14 * Math.abs(u - 0.5) * 2 + (noise(x * 0.05, y * 0.05, 64, 64) - 0.5) * 0.12;
    return [base.r * 255 * k, base.g * 255 * k, base.b * 255 * k];
  });
  ctx.lineCap = 'round';
  const vein = 'rgba(196, 214, 150, 0.92)';
  for (let i = 0; i < 8; i++) {
    const y = H * (0.9 - i * 0.105);
    for (const side of [-1, 1]) {
      // Fine net veins first, then the side vein.
      ctx.strokeStyle = 'rgba(180, 204, 140, 0.3)'; ctx.lineWidth = 1.2;
      for (let k = 1; k <= 3; k++) {
        ctx.beginPath(); ctx.moveTo(W / 2 + side * k * 26, y - k * 14 + 6);
        ctx.quadraticCurveTo(W / 2 + side * (k * 26 + 14), y - k * 14 - 22, W / 2 + side * (k * 26 - 2), y - k * 14 - 44); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(24, 48, 26, 0.25)'; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(W / 2, y); ctx.quadraticCurveTo(W / 2 + side * 70, y - 26, W / 2 + side * 132, y - 96); ctx.stroke();
      ctx.strokeStyle = vein; ctx.lineWidth = 3.2 - i * 0.15;
      ctx.beginPath(); ctx.moveTo(W / 2, y); ctx.quadraticCurveTo(W / 2 + side * 70, y - 26, W / 2 + side * 132, y - 96); ctx.stroke();
    }
  }
  ctx.strokeStyle = 'rgba(24, 48, 26, 0.3)'; ctx.lineWidth = 16;
  ctx.beginPath(); ctx.moveTo(W / 2, H); ctx.lineTo(W / 2, 6); ctx.stroke();
  ctx.strokeStyle = '#cfdca4'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(W / 2, H); ctx.lineTo(W / 2, 10); ctx.stroke();
  return toTexture(canvas, { anisotropy: 16 });
}

// Covers for the DVD cases by the projector: four made-up films, each cell a spine strip
// (the left eighth) and a front. Own drawings and made-up titles, no real films or labels.
const DVDS = { cells: 4, spine: 0.125 };
function drawDvdCovers() {
  const CW = 320, CH = 400;
  const canvas = makeCanvas(CW * DVDS.cells, CH);
  const ctx = canvas.getContext('2d');
  const grot = 'Futura, "Avenir Next", "Helvetica Neue", sans-serif', serif = 'Didot, Baskerville, Georgia, serif';
  const films = [
    { title: 'TIN ROOF RAIN', ground: PALETTE.navy, ink: '#e9dcc0', accent: PALETTE.mustard, face: serif },
    { title: 'Low Tide Radio', ground: PALETTE.rust, ink: '#f3ead6', accent: PALETTE.navy, face: grot },
    { title: 'SECOND REEL', ground: '#e9dcc0', ink: PALETTE.ink, accent: PALETTE.rust, face: grot },
    { title: 'Blue Hour Notes', ground: PALETTE.teal, ink: '#f3ead6', accent: PALETTE.blush, face: serif },
  ];
  films.forEach((film, i) => {
    const x0 = i * CW, sw = CW * DVDS.spine, fx = x0 + sw, fw = CW - sw;
    ctx.fillStyle = film.ground; ctx.fillRect(x0, 0, CW, CH);
    // The spine: a band of the accent and the title running along it.
    ctx.fillStyle = film.accent; ctx.fillRect(x0, 0, sw, CH * 0.16);
    ctx.save();
    ctx.translate(x0 + sw / 2, CH * 0.58); ctx.rotate(Math.PI / 2);
    ctx.fillStyle = film.ink; ctx.font = `600 20px ${grot}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(film.title.toUpperCase(), 0, 0);
    ctx.restore();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)'; ctx.fillRect(fx - 2, 0, 3, CH);
    // The front: one simple shape and the title.
    ctx.fillStyle = film.accent;
    if (i === 0) for (let k = 0; k < 9; k++) ctx.fillRect(fx + 30 + k * 26, 60 + k * 10, 4, 120);            // slanting rain
    else if (i === 1) { for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(fx + fw / 2, 250, 40 + k * 30, Math.PI, 0); ctx.lineWidth = 9; ctx.strokeStyle = film.accent; ctx.stroke(); } } // radio waves
    else if (i === 2) { ctx.beginPath(); ctx.arc(fx + fw / 2, 150, 78, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = film.ground; for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.arc(fx + fw / 2 + Math.cos(k * 1.047) * 46, 150 + Math.sin(k * 1.047) * 46, 15, 0, Math.PI * 2); ctx.fill(); } } // a film reel
    else { ctx.beginPath(); ctx.arc(fx + fw * 0.62, 130, 56, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#2d4a4c'; ctx.fillRect(fx, 210, fw, 60); } // a moon over a dark line of hills
    ctx.fillStyle = film.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `${film.face === serif ? 600 : 700} ${film.title.length > 12 ? 27 : 31}px ${film.face}`;
    ctx.fillText(film.title, fx + fw / 2, 320);
    ctx.font = `400 13px ${grot}`;
    ctx.fillText('a film in two parts', fx + fw / 2, 356);
  });
  return toTexture(canvas, { anisotropy: 16 });
}

// ---------------------------------------------------------------------------------------------
// Materials
// ---------------------------------------------------------------------------------------------

// The wood and plank pictures are pale; this works out the tint that lands their average on
// the colour we actually want, so the palette stays in one place.
function tintTowards(target, mapAverage) {
  const t = new THREE.Color(target), a = mapAverage;
  return new THREE.Color(t.r / a.r, t.g / a.g, t.b / a.b);
}

// What the chair's chrome mirrors: a dark floor, a hard dark line where it ends, pale walls, and
// a bright window to the left and narrower ones round the rest. The room's own surroundings are too even
// for it: metal that mirrors only pale walls looks like cream paint.
function paintChromeSurroundings() {
  const W = 128, H = 64, data = new Uint16Array(W * H * 4), half = THREE.DataUtils.toHalfFloat;
  const soft = (x, a, b) => THREE.MathUtils.smoothstep(x, a, b);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const up = ((j + 0.5) / H - 0.5) * 2, round = (i + 0.5) / W;   // -1 straight down to 1 straight up; 0..1 round
    const floor = 1 - soft(up, -0.1, -0.04);
    let v = 0.03 + 0.06 * soft(-up, 0.3, 0.9);                     // the floor, lighter right below
    const wall = 0.16 + 0.3 * soft(up, 0.2, 0.85);
    v = v * floor + wall * (1 - floor);
    // A window, and its long shine on the polished floor below it.
    const window = (at, wide) => {
      const d = Math.abs(((round - at + 1.5) % 1) - 0.5), across = 1 - soft(d, wide * 0.7, wide);
      return across * (soft(up, 0.02, 0.06) * (1 - soft(up, 0.46, 0.52)) + 0.3 * floor);
    };
    v += 2.6 * window(0, 0.075) + 1.7 * window(0.25, 0.03) + 1.7 * window(0.62, 0.035) + 0.9 * window(0.42, 0.02);
    const k = (j * W + i) * 4;
    data[k] = half(v * (floor > 0.5 ? 1.25 : 1)); data[k + 1] = half(v); data[k + 2] = half(v * (floor > 0.5 ? 0.8 : 1)); data[k + 3] = half(1);
  }
  const texture = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function createMaterials(quality) {
  const wood = drawWood(11), planks = drawPlanks(23), plaster = drawPlaster(31), weave = drawWeave(41),
    brushed = drawBrushed(53), pebble = drawPebble(61), speckle = drawSpeckle(71), kraft = drawKraft(83), rug = drawRug(),
    lantern = drawLanternPaper(), monsteraLeaf = drawMonsteraLeaf();
  pebble.relief.repeat.set(34, 34);   // slabs carry texture coordinates in metres
  // Every lit material in the room is made here, so they all get the same shadow filter.
  const make = (name, options, Type = THREE.MeshStandardMaterial, extra = null) =>
    soften(Object.assign(new Type(options), { name }), quality.shadowTaps, extra, extra ? name : '');
  const std = make;
  const physical = (name, options) => make(name, options, THREE.MeshPhysicalMaterial);
  const noShadow = (m) => { m.userData.castShadow = false; return m; };
  const woodOf = (name, color, roughness = 0.82) => std(name, {
    color: tintTowards(color, wood.average), map: wood.map,
    roughnessMap: wood.relief, roughness, bumpMap: wood.relief, bumpScale: 0.0004,
  });
  // Cloth: the weave picture tinted, with the weave as relief. Texture coordinates are in metres.
  const cloth = (name, color, scale = 0.0006, extra = {}) => std(name, Object.assign({
    color, map: weave.map, bumpMap: weave.relief, bumpScale: scale, roughness: 1,
  }, extra));

  const M = {
    make,
    wall: noShadow(std('wall', {
      color: tintTowards(PALETTE.wall, new THREE.Color('#f7f6f3')), map: plaster.map, roughnessMap: plaster.relief, roughness: 1,
      bumpMap: plaster.relief, bumpScale: 0.00025,
    })),
    floor: noShadow(std('floor', {
      color: tintTowards(PALETTE.floor, planks.average), map: planks.map, roughnessMap: planks.relief, roughness: 0.7,
      bumpMap: planks.relief, bumpScale: 0.0011,
    })),
    // The ceiling has no light of its own pointed at it, so it glows a little to stand in for
    // the light a real room bounces up off the floor and walls.
    ceiling: noShadow(std('ceiling', { color: '#f3eee3', roughness: 1, emissive: '#f1e4cf', emissiveIntensity: 0 })),
    trim: std('trim', { color: PALETTE.trim, roughness: 0.62 }),
    white: std('white-paint', { color: '#f2efe7', roughness: 0.55 }),
    laminate: std('white-laminate', { color: '#f4f1ea', roughness: 0.42 }),
    oak: woodOf('oak', PALETTE.oak),
    oakPale: woodOf('oak-pale', PALETTE.oakPale),
    ply: woodOf('plywood-edge', '#c8a678', 0.8),
    honey: woodOf('honey-wood', PALETTE.honey, 0.7),
    teak: woodOf('teak', PALETTE.teak, 0.6),
    walnut: woodOf('walnut', PALETTE.walnut, 0.75),
    birch: woodOf('birch', PALETTE.birch, 0.7),
    rug: std('rug', { color: '#d6d0c8', map: rug.map, bumpMap: rug.relief, bumpScale: 0.003, roughness: 1 }),
    sheer: noShadow(std('sheer', {
      color: '#f8f5ee', map: weave.map, roughness: 1, side: THREE.DoubleSide, transparent: true, opacity: 0.86,
      emissive: '#dfe6ea', emissiveIntensity: 0,
    })),
    drape: cloth('drape', PALETTE.drape, 0.0006, { side: THREE.DoubleSide }),
    sofa: cloth('sofa', PALETTE.sofa, 0.0022),
    throwCloth: cloth('throw', PALETTE.oat, 0.0026),
    cushion: std('cushion', { map: drawCushion(), bumpMap: weave.relief, bumpScale: 0.0004, roughness: 1 }),
    mesh: cloth('mesh', '#232326', 0.0012),
    blackPlastic: std('black-plastic', { color: '#1d1d20', roughness: 0.55 }),
    darkKey: std('dark-key', { color: '#2a2a2e', roughness: 0.6 }),
    darkKeyAlt: std('dark-key-alt', { color: '#3a3a40', roughness: 0.6 }),
    aluminium: std('aluminium', { color: '#b9bbbd', metalness: 0.9, roughness: 0.42, roughnessMap: brushed.relief }),
    graphite: std('graphite', { color: PALETTE.graphite, roughness: 0.5 }),
    rubber: std('rubber', { color: '#1c1c1e', roughness: 0.9 }),
    cuttingMat: std('cutting-mat', { map: drawCuttingMat(), roughness: 0.8 }),
    lampBlack: std('lamp-black', { color: '#1a1a1c', roughness: 0.38, metalness: 0.3 }),
    lampInner: std('lamp-inner', { color: '#f6efe0', roughness: 0.7, side: THREE.BackSide, emissive: '#ffb45e', emissiveIntensity: 0 }),
    bulb: noShadow(std('bulb', { color: '#fff6e6', roughness: 0.4, emissive: '#ffc98a', emissiveIntensity: 0 })),
    // The paper lantern glows when it is on. It casts no shadow: the light is inside it.
    lantern: noShadow(std('lantern-paper', {
      color: '#f4eee0', map: lantern.map, roughness: 1, emissive: '#ffcf98', emissiveMap: lantern.glow, emissiveIntensity: 0, side: THREE.DoubleSide,
    })),
    brass: std('brass', { color: '#c9a55c', metalness: 1, roughness: 0.36, roughnessMap: brushed.relief }),
    // Satin, not mirror: a mirror-bright ring catches a lamp and turns into a neon circle from far away.
    chrome: std('chrome', { color: '#c9c8c4', metalness: 0.6, roughness: 0.56, roughnessMap: brushed.relief }),
    blackMetal: std('black-metal', { color: '#19191b', metalness: 0.6, roughness: 0.48 }),
    greenLeather: std('greenLeather', { color: '#1f3d2e', roughness: 0.5, roughnessMap: pebble.relief, bumpMap: pebble.relief, bumpScale: 0.0003 }),
    // Bright chrome needs something to mirror: it has its own small painted surroundings.
    chairChrome: std('chairChrome', { color: '#dcdcda', metalness: 1, roughness: 0.13, envMap: paintChromeSurroundings() }),
    leatherette: std('leatherette', { color: '#1b1b1d', roughness: 0.9, roughnessMap: pebble.relief, bumpMap: pebble.relief, bumpScale: 0.00035 }),
    strap: std('strap', { color: '#6b4026', roughness: 0.74 }),
    lens: physical('lens', { color: '#0d0e1a', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08, iridescence: 0.5, iridescenceIOR: 1.6 }),
    windowDark: physical('finder-glass', { color: '#16181d', roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.06 }),
    frosted: std('frosted', { color: '#e9e6dc', roughness: 0.35 }),
    paperEdge: std('paper-edge', { color: '#e9dfc6', roughness: 0.96 }),
    cover: std('notebook-cover', { color: PALETTE.notebookCover, roughness: 0.78, roughnessMap: pebble.relief, bumpMap: pebble.relief, bumpScale: 0.0002 }),
    ribbon: std('ribbon', { color: PALETTE.red, roughness: 0.55, side: THREE.DoubleSide }),
    kraft: std('kraft', { color: PALETTE.kraft, map: kraft.map, roughness: 0.95 }),
    stoneware: std('stoneware', { color: '#e9e1cf', map: speckle.map, roughness: 0.5 }),
    whitePot: std('white-pot', { color: '#efece4', roughness: 0.4 }),
    slatePot: std('slate-pot', { color: '#4a5263', roughness: 0.6 }),
    terracotta: std('terracotta', { color: PALETTE.terracotta, roughness: 0.92 }),
    glazeGreen: std('glaze-green', { color: '#40594c', roughness: 0.32 }),
    cobalt: physical('cobalt-glass', { color: '#1c3fc4', roughness: 0.08, transparent: true, opacity: 0.86, emissive: '#1230a0', emissiveIntensity: 0.25 }),
    coffee: std('coffee', { color: '#2a160c', roughness: 0.12 }),
    soil: std('soil', { color: '#3a2a20', roughness: 1 }),
    leaf: std('leaf', { color: PALETTE.leaf, roughness: 0.55, side: THREE.DoubleSide }),
    leafDark: std('leaf-dark', { color: PALETTE.leafDark, roughness: 0.5, side: THREE.DoubleSide }),
    stem: std('stem', { color: '#5c7a45', roughness: 0.7 }),
    // The two big plants' leaves carry their own pictures. The monstera's outline is cut out
    // of a plain sheet by its second picture; with multisampling the cut edge comes out smooth.
    monstera: std('monstera-leaf', {
      map: monsteraLeaf.map, alphaMap: monsteraLeaf.cut, alphaTest: 0.5, alphaToCoverage: true, roughness: 0.62, side: THREE.DoubleSide, // matt enough that the lantern gives a sheen, not white patches
    }),
    figLeaf: std('fig-leaf', { map: drawFigLeaf(), roughness: 0.36, side: THREE.DoubleSide, emissive: '#3f6a3a', emissiveIntensity: 0 }), // a little own light in the evening, so the tree is never a black shape
    bark: std('bark', { color: '#75614c', roughness: 0.95 }),
    // The floor lamp's linen shade glows when it is on; like the lantern, it casts no shadow.
    lampShade: noShadow(std('lamp-shade', {
      color: '#efe5cf', map: weave.map, roughness: 1, emissive: '#ffbf80', emissiveIntensity: 0, side: THREE.DoubleSide,
    })),
    // The mechanical keyboard: a chunky cream case, and keycaps that take their colour per key.
    keyCase: std('key-case', { color: '#d6cfbe', roughness: 0.5 }),
    keyPlate: std('key-plate', { color: '#3b3d40', roughness: 0.6 }),
    dvdCovers: std('dvd-covers', { map: drawDvdCovers(), roughness: 0.5 }),
    cactus: std('cactus', { color: '#6f8f62', roughness: 0.7 }),
    blossom: std('blossom', { color: PALETTE.blush, roughness: 0.7 }),
    petal: std('petal', { color: '#f6f2ea', roughness: 0.6, side: THREE.DoubleSide }),
    penBody: std('pen', { color: '#18233f', roughness: 0.3 }),
    redEnamel: std('red-enamel', { color: PALETTE.stoolRed, roughness: 0.4 }),
    stucco: std('stucco', { color: '#e3cf9a', map: plaster.map, roughness: 1 }),
    concrete: std('concrete', { color: '#a9a69e', roughness: 1 }),
    speakerCloth: cloth('speaker-cloth', '#a39a88', 0.0005), // warm oat grey: the dark cones read against it
    rainbow: std('instant-stripe', { color: PALETTE.rust, roughness: 0.6 }),
    covers: std('covers', { map: drawCovers(), roughness: 0.82 }),
    glass: physical('glass', { color: '#e4edf0', roughness: 0.06, transparent: true, opacity: 0.1, depthWrite: false }),
  };
  M.glass.userData.castShadow = false;
  M.glass.userData.receiveShadow = false;
  M.cobalt.userData.castShadow = false;
  // Keys are too small to throw a shadow anyone sees, and there are a great many triangles of them.
  M.darkKey.userData.castShadow = false;
  M.darkKeyAlt.userData.castShadow = false;
  M.textures = { wood, planks, plaster, weave, brushed, pebble, speckle, kraft, rug, lantern };
  return M;
}

// ---------------------------------------------------------------------------------------------
// The room: sizes (metres). The floor plan is written out at the top of NOTES.md.
// ---------------------------------------------------------------------------------------------

// The room is a closed box (four walls, floor, ceiling), so any lens from any place inside it
// sees room and never the empty background. x runs from the window wall (left) to the music
// wall (right); z runs from the far wall (0) to the near wall, where the visitor stands.
const ROOM = { left: -2.3, right: 2.3, front: 9.8, height: 2.6, wall: 0.24 };
const WIN = { z0: 1.1, z1: 3.9, y0: 0.9, y1: 2.25, side: 0.45 };          // the window, in the left wall
const DOOR = { x0: -0.95, x1: 0.45, y1: 2.05 };                           // the balcony door, in the far wall
const DESK = { cx: -1.66, cz: 0.44, w: 1.2, d: 0.66, top: 0.74 };
const SOFA = { x0: -2.16, z0: 1.75, z1: 3.85, depth: 0.92, chaise: 1.5, chaiseWidth: 0.95, seat: 0.42, back: 0.8 };
const TABLE = { cx: -0.32, cz: 2.2, r: 0.45, top: 0.42 };
const RUG = { cx: -0.2, cz: 2.94, w: 3.0, d: 2.64, h: 0.016 };              // longer than the sofa, which stands on its edge
const SHELF = { x0: 0.58, x1: 1.75, depth: 0.32, t: 0.022, boards: [0.07, 0.45, 0.75, 1.35, 1.68, 2.0] };
const LANTERN = { x: 2.02, y: 1.84, z: 0.37, r: 0.27 };
const CONSOLE = { x0: 1.9, z0: 0.5, z1: 1.9, top: 0.74 };               // the record console, on the right wall (1.40 long: see lib/roomLayout.ts)
// The picture is 16:9 and ends just short of the fig, so that the wall from the lantern to the picture
// is free for the gallery wall (WALL in lib/galleryWall.ts).
const PROJECTOR = { x0: 1.9, z0: 3.3, z1: 4.6, top: 0.5, picture: { z0: 3.15, z1: 4.67, y0: 0.86, y1: 1.715 } };
const FIG = { x: 1.87, z: 5.1 };                                           // the fiddle leaf fig, nearest thing on the right
const FLOOR_LAMP = { x: -2.0, z: 4.5, shade: 1.4 };                     // by the sofa's near end; `shade` is its middle height
const EYE = 1.6; // the height the view outside is drawn for

// ---------------------------------------------------------------------------------------------
// Walls, floor, ceiling
// ---------------------------------------------------------------------------------------------

// `passage`: with the kitchen (see buildKitchen), the right wall stops short of the near wall and a
// passage leads off between them, as wide as PASSAGE.w and PASSAGE.d deep.
const PASSAGE = { w: 1.0, d: 1.7 };
function buildShell(kit, M, ao, passage = false) {
  const { left, right, front, height, wall } = ROOM;
  const open = passage ? PASSAGE.w : 0, hall = passage ? PASSAGE.d : 0;
  const fw = right - left + wall * 2, fd = front + wall * 2;
  const cx = (left + right) / 2, cz = front / 2;
  const bevel = 0.012;
  const pierced = (outline) => new THREE.ExtrudeGeometry(outline, {
    depth: wall - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel,
    bevelSegments: 3, curveSegments: 5,
  });

  // Floor: boards run away from the far wall (the texture's u direction follows z).
  const floor = new THREE.PlaneGeometry(fw, fd);
  floor.rotateX(-Math.PI / 2);
  uvWorld(floor, 2.24, 1.12, 2, 0.13, 0.31);
  kit.add(floor, M.floor, at(cx, 0, cz));

  const ceiling = new THREE.PlaneGeometry(fw, fd);
  ceiling.rotateX(Math.PI / 2);
  kit.add(ceiling, M.ceiling, at(cx, height, cz));

  // The near wall and the right wall are plain.
  const slabWall = (w) => uvWorld(new THREE.BoxGeometry(w, height, wall), 1.5, 1.5, 0);
  kit.add(slabWall(fw + hall), M.wall, at(cx + hall / 2, height / 2, front + wall / 2));
  kit.add(slabWall(fd - open), M.wall, at(right + wall / 2, height / 2, cz - open / 2, 0, Math.PI / 2, 0));
  if (passage) {
    // The passage: its own strip of floor and ceiling, the wall along it and the wall at its end.
    const run = hall - wall, mx = right + wall + run / 2, mz = front - open / 2;
    const boards = new THREE.PlaneGeometry(run, open);
    boards.rotateX(-Math.PI / 2);
    uvWorld(boards, 2.24, 1.12, 2, 0.13, 0.31);
    kit.add(boards, M.floor, at(mx, 0, mz));
    const lid = new THREE.PlaneGeometry(run, open);
    lid.rotateX(Math.PI / 2);
    kit.add(lid, M.ceiling, at(mx, height, mz));
    kit.add(slabWall(run), M.wall, at(mx, height / 2, front - open - wall / 2));
    kit.add(slabWall(open + wall * 2), M.wall, at(right + hall + wall / 2, height / 2, mz, 0, Math.PI / 2, 0));
  }

  // Far wall: one piece with the doorway cut out of it.
  const far = new THREE.Shape();
  far.moveTo(left - wall, 0); far.lineTo(DOOR.x0, 0); far.lineTo(DOOR.x0, DOOR.y1); far.lineTo(DOOR.x1, DOOR.y1);
  far.lineTo(DOOR.x1, 0); far.lineTo(right + wall, 0); far.lineTo(right + wall, height); far.lineTo(left - wall, height);
  far.closePath();
  let back = pierced(far);
  back.translate(0, 0, -(wall - bevel));
  back = crease(back, 0.6);
  uvWorld(back, 1.5, 1.5, 0);
  kit.add(back, M.wall);

  // Window wall: one piece with a rounded opening, so the reveal has soft edges all round.
  const outline = new THREE.Shape();
  outline.moveTo(-wall, 0); outline.lineTo(front + wall, 0); outline.lineTo(front + wall, height); outline.lineTo(-wall, height);
  outline.closePath();
  outline.holes.push(roundedRect(new THREE.Path(), WIN.z1 - WIN.z0, WIN.y1 - WIN.y0, 0.014, (WIN.z0 + WIN.z1) / 2, (WIN.y0 + WIN.y1) / 2));
  let side = pierced(outline);
  side.rotateY(-Math.PI / 2);              // the outline's x is now z, and the wall runs out towards -x
  side.translate(left - bevel, 0, 0);
  side = crease(side, 0.6);
  uvWorld(side, 1.5, 1.5, 2);
  kit.add(side, M.wall);

  // Skirting boards. The far wall's stops either side of the doorway.
  const skirt = (len) => rbox(len, 0.095, 0.016, 0.006, 3);
  kit.add(skirt(DOOR.x0 - 0.06 - left), M.trim, at((left + DOOR.x0 - 0.06) / 2, 0.0475, 0.008));
  kit.add(skirt(right - DOOR.x1 - 0.06), M.trim, at((right + DOOR.x1 + 0.06) / 2, 0.0475, 0.008));
  kit.add(skirt(right - left), M.trim, at(cx, 0.0475, front - 0.008));
  kit.add(skirt(front), M.trim, at(left + 0.008, 0.0475, cz, 0, Math.PI / 2, 0));
  kit.add(skirt(front - open), M.trim, at(right - 0.008, 0.0475, cz - open / 2, 0, Math.PI / 2, 0));

  // Where walls, floor and ceiling meet it is always a little darker.
  ao.flat(cx, 0, 0, fw, 0, { soft: 0.42, o: 0.3 });
  ao.back(cx, 0, 0, fw, 0, { soft: 0.32, o: 0.16 });
  ao.back(cx, height, 0, fw, 0, { soft: 0.4, o: 0.2 });
  ao.flat(left, 0, cz, 0, front, { soft: 0.42, o: 0.3 });
  ao.side(left, 0, cz, front, 0, { soft: 0.32, o: 0.16 });
  ao.side(left, height, cz, front, 0, { soft: 0.4, o: 0.2 });
  ao.flat(right, 0, cz - open / 2, 0, front - open, { soft: 0.42, o: 0.3 });
  ao.right(right, 0, cz - open / 2, front - open, 0, { soft: 0.32, o: 0.16 });
  ao.right(right, height, cz - open / 2, front - open, 0, { soft: 0.4, o: 0.2 });
  for (const x of [left, right]) ao.back(x, height / 2, 0, 0, height, { soft: 0.5, o: 0.2 });
  ao.side(left, height / 2, 0, 0, height, { soft: 0.5, o: 0.2 });
  ao.right(right, height / 2, 0, 0, height, { soft: 0.5, o: 0.2 });
}

// ---------------------------------------------------------------------------------------------
// The kitchen on the near wall, behind every view of the room
// ---------------------------------------------------------------------------------------------

// The wall the visitor has their back to. No stop looks at it: only the Camera on the studio
// computer does, whose picture is taken from the monitor (see `from=` in engine.ts). So it is built
// only when asked for (`kitchen`), and from plain boxes: two doors, a fridge and a stove under black
// cupboards, a counter with three stools, a row of spots, and a red clock by a lamp.
// `u` runs along the wall from the gallery side, as someone facing the wall reads it.
function buildKitchen(kit, M, scene) {
  const wallZ = ROOM.front, X = (u) => ROOM.right - u;
  const paint = (name, color, roughness = 0.6, more = {}) => M.make('kitchen-' + name, Object.assign({ color, roughness }, more));
  const white = paint('white', '#f0eee8', 0.45), black = paint('black', '#1c1c1f', 0.5), top = paint('top', '#e9e6de', 0.4);
  const tile = paint('tile', '#cfc4ae', 0.8), brown = paint('brown', '#7a4a2c', 0.7), steel = paint('steel', '#9a9c9e', 0.4, { metalness: 0.5 });
  const red = paint('red', '#d8342c', 0.5), cream = paint('cream', '#efe6cf', 0.9);
  const lit = paint('lit', '#fff3d6', 1, { emissive: '#ffe1a8', emissiveIntensity: 1.6 });
  // A box named by where it stands on the wall: from u0 to u1, y0 to y1, and how far it comes out.
  const box = (material, u0, u1, y0, y1, out, { from = 0, r = 0.006 } = {}) =>
    kit.add(rbox(u1 - u0, y1 - y0, out - from, r), material, at(X((u0 + u1) / 2), (y0 + y1) / 2, wallZ - (from + out) / 2));

  const door = (u0, u1) => {
    box(white, u0, u1, 0, 2.03, 0.035);
    box(M.trim, u0 - 0.07, u0, 0, 2.1, 0.05); box(M.trim, u1, u1 + 0.07, 0, 2.1, 0.05); box(M.trim, u0 - 0.07, u1 + 0.07, 2.03, 2.1, 0.05);
    kit.add(new THREE.SphereGeometry(0.028, 14, 10), steel, at(X(u1 - 0.07), 0.98, wallZ - 0.07));
  };
  door(0.75, 1.55);
  door(4.02, 4.52);

  // The fridge (a freezer door over the larger one), the stove and its hood.
  box(white, 1.78, 2.42, 0, 1.05, 0.66); box(white, 1.78, 2.42, 1.06, 1.56, 0.66);
  box(white, 2.46, 3.14, 0, 0.9, 0.62);
  box(black, 2.5, 3.1, 0.9, 0.915, 0.6, { from: 0.06, r: 0.003 });
  box(white, 2.46, 3.14, 0.9, 1.06, 0.07);
  box(white, 2.46, 3.14, 1.44, 1.53, 0.46);
  // Black cupboards: low ones over the fridge and the stove, taller ones beside them over the counter.
  box(black, 1.78, 3.14, 1.62, 2.12, 0.34);
  box(black, 3.16, 3.62, 1.36, 2.12, 0.34);
  box(black, 3.16, 3.62, 0, 0.88, 0.6); box(top, 3.15, 3.64, 0.88, 0.92, 0.62);
  // The soffit over them, to the ceiling.
  box(M.wall, 1.7, 3.7, 2.12, ROOM.height, 0.4, { r: 0.004 });
  // The kitchen's own floor.
  kit.add(new THREE.BoxGeometry(2.95, 0.006, 1.6), tile, at(X(3.125), 0.003, wallZ - 0.8));

  // The wall hanging between the cupboards and the second door: cloth with a bowl and a fan of leaves.
  const cloth = makeCanvas(256, 420), c = cloth.getContext('2d');
  c.fillStyle = '#efe6cf'; c.fillRect(0, 0, 256, 420);
  c.fillStyle = '#e9b43c'; c.fillRect(128, 0, 128, 210);
  c.strokeStyle = '#1d1d20'; c.lineWidth = 7;
  for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(180, 205); c.lineTo(180 + Math.cos(Math.PI * (1.08 + i * 0.14)) * 150, 205 + Math.sin(Math.PI * (1.08 + i * 0.14)) * 150); c.stroke(); }
  c.strokeStyle = '#d8342c'; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(70, 250); c.lineTo(20 + i * 22, 110); c.stroke(); }
  c.fillStyle = '#2b49a8'; c.beginPath(); c.arc(128, 250, 96, 0, Math.PI); c.fill();
  c.fillStyle = '#d8342c'; c.fillRect(84, 346, 88, 22); c.fillRect(20, 392, 216, 28);
  const hanging = new THREE.PlaneGeometry(0.26, 0.43);
  hanging.rotateY(Math.PI);
  kit.add(hanging, M.make('kitchen-hanging', { map: toTexture(cloth), roughness: 0.95 }), at(X(3.8), 1.42, wallZ - 0.012));

  // The counter that divides the kitchen from the room: a dark front, a pale top that reaches out
  // over three stools, and what was left on it.
  const cz = wallZ - 2.05, c0 = 2.55, c1 = 4.6;
  kit.add(rbox(c1 - c0 - 0.1, 0.9, 0.5, 0.006), black, at(X((c0 + c1) / 2 + 0.05), 0.45, cz));
  kit.add(rbox(c1 - c0, 0.045, 0.86, 0.012), top, at(X((c0 + c1) / 2), 0.925, cz - 0.1));
  const on = (material, u, w, h, d, dz = 0) => kit.add(rbox(w, h, d, Math.min(w, h, d) * 0.2), material, at(X(u), 0.948 + h / 2, cz + dz));
  on(paint('teal', '#2f8f9a'), 2.95, 0.07, 0.24, 0.07, -0.1);
  on(paint('orange', '#e2632d'), 3.3, 0.07, 0.22, 0.07, 0.12);
  on(red, 3.18, 0.2, 0.05, 0.14, -0.2);
  on(cream, 3.55, 0.26, 0.06, 0.2, 0.05);
  on(paint('green', '#7fbf5a'), 3.75, 0.09, 0.2, 0.09, -0.05);
  on(black, 4.08, 0.2, 0.3, 0.22, 0.12);
  on(black, 4.4, 0.36, 0.24, 0.3, 0.1);
  for (const u of [2.98, 3.5, 4.02]) {
    const x = X(u), z = cz - 0.62;
    kit.add(rbox(0.4, 0.07, 0.38, 0.03), brown, at(x, 0.66, z));
    kit.add(rbox(0.4, 0.26, 0.05, 0.022), brown, at(x, 0.83, z - 0.185, -0.12));
    for (const [dx, dz] of [[-0.17, -0.16], [0.17, -0.16], [-0.17, 0.16], [0.17, 0.16]]) kit.add(new THREE.CylinderGeometry(0.011, 0.011, 0.63, 8), M.blackMetal, at(x + dx, 0.315, z + dz));
    kit.add(rbox(0.34, 0.012, 0.012, 0.004), M.blackMetal, at(x, 0.22, z - 0.16));
  }

  // The row of spots over the counter. One warm light stands for the five of them.
  const spotsZ = wallZ - 1.75;
  kit.add(rbox(2.2, 0.025, 0.035, 0.006), white, at(X(3.3), ROOM.height - 0.07, spotsZ));
  for (const u of [2.35, 2.85, 3.25, 3.75, 4.1]) {
    kit.add(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 8), white, at(X(u), ROOM.height - 0.035, spotsZ));
    kit.add(new THREE.CylinderGeometry(0.032, 0.04, 0.11, 14), white, at(X(u), ROOM.height - 0.15, spotsZ - 0.02, -0.5));
    kit.add(new THREE.SphereGeometry(0.03, 12, 8), lit, at(X(u), ROOM.height - 0.2, spotsZ - 0.05));
  }
  const spots = new THREE.PointLight('#ffe2b4', 2.6, 7, 2);
  spots.position.set(X(3.2), ROOM.height - 0.45, spotsZ - 0.1);
  scene.add(spots);

  // On the window wall, past the window: a red clock, a small red frame, and a lamp on a low cart.
  const wallX = ROOM.left;
  const clock = new THREE.CylinderGeometry(0.13, 0.13, 0.03, 36);
  clock.rotateZ(Math.PI / 2);
  kit.add(clock, red, at(wallX + 0.015, 1.86, wallZ - 1.1));
  kit.add(rbox(0.006, 0.012, 0.09, 0.002), cream, at(wallX + 0.034, 1.875, wallZ - 1.13, 0.5));
  kit.add(rbox(0.006, 0.012, 0.065, 0.002), cream, at(wallX + 0.034, 1.84, wallZ - 1.08, -0.9));
  kit.add(rbox(0.02, 0.12, 0.1, 0.004), red, at(wallX + 0.01, 1.62, wallZ - 0.92));
  kit.add(rbox(0.36, 0.72, 0.6, 0.01), M.walnut, at(wallX + 0.2, 0.36, wallZ - 1.2));
  kit.add(new THREE.CylinderGeometry(0.045, 0.06, 0.24, 16), white, at(wallX + 0.2, 0.84, wallZ - 1.2));
  kit.add(new THREE.CylinderGeometry(0.14, 0.16, 0.24, 24, 1, true), paint('shade', '#fff0cf', 1, { emissive: '#ffd596', emissiveIntensity: 1.1, side: THREE.DoubleSide }), at(wallX + 0.2, 1.06, wallZ - 1.2));
  const lamp = new THREE.PointLight('#ffcf8f', 0.9, 3.5, 2);
  lamp.position.set(wallX + 0.24, 1.1, wallZ - 1.2);
  scene.add(lamp);
}

// ---------------------------------------------------------------------------------------------
// The window: three panes, a deep sill, white sheers and dark green drapes
// ---------------------------------------------------------------------------------------------

function buildWindow(kit, M, ao) {
  const { z0, z1, y0, y1, side } = WIN;
  const cz = (z0 + z1) / 2, cy = (y0 + y1) / 2, w = z1 - z0, h = y1 - y0;
  const xf = ROOM.left - 0.15; // the frame sits back in the reveal
  const bar = 0.05, deep = 0.06;

  kit.add(rbox(deep, bar, w, 0.006), M.trim, at(xf, y1 - bar / 2, cz));
  kit.add(rbox(deep, bar, w, 0.006), M.trim, at(xf, y0 + bar / 2, cz));
  kit.add(rbox(deep, h, bar, 0.006), M.trim, at(xf, cy, z0 + bar / 2));
  kit.add(rbox(deep, h, bar, 0.006), M.trim, at(xf, cy, z1 - bar / 2));
  // Two uprights make a wide middle pane and a narrow pane at each end.
  for (const z of [z0 + side, z1 - side]) kit.add(rbox(0.045, h - bar * 2, 0.04, 0.005), M.trim, at(xf, cy, z));

  // The sill board, with a rounded nose into the room.
  const sillDepth = 0.3;
  kit.add(rbox(sillDepth, 0.036, w + 0.12, 0.014, 4), M.trim, at(ROOM.left + 0.06 - sillDepth / 2, y0 + 0.002, cz));
  ao.side(ROOM.left, y0 - 0.016, cz, w + 0.12, 0, { soft: 0.09, o: 0.3 });

  kit.add(new THREE.PlaneGeometry(w - bar, h - bar), M.glass, at(xf, cy, cz, 0, Math.PI / 2, 0));
}

// One hanging panel of cloth. The pleats are uneven, as hung cloth is: each fold has its own
// width and depth, and they loosen towards the floor.
// Each panel is its own group hung from the rod, so it can swing a little along the wall.
function addCurtain(parent, M, ao, material, zc, width, seed, { top = WIN.y1 + 0.2, bottom = 0.04, out = 0.075 } = {}) {
  const x = ROOM.left + out;
  const rand = makeRandom(seed);
  const height = top - bottom;
  const g = new THREE.PlaneGeometry(width, height, 72, 18);
  const pos = g.attributes.position, uv = g.attributes.uv;
  const folds = [];
  for (let s = 0; s < 1;) {
    const wide = 0.13 + rand() * 0.15;
    folds.push({ s, wide, deep: 0.55 + rand() * 0.75, lean: (rand() - 0.5) * 0.5 });
    s += wide;
  }
  const phase = rand() * 6;
  const foldAt = (s, t) => {
    let f = folds[0];
    for (const fold of folds) if (fold.s <= s) f = fold;
    return Math.sin(((s - f.s) / f.wide + f.lean * t) * Math.PI * 2) * f.deep;
  };
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), py = pos.getY(i);
    const t = 0.5 - py / height;                 // 0 at the rod, 1 at the hem
    const s = Math.min(0.9999, Math.max(0, px / width + 0.5));
    const depth = (0.02 + 0.02 * t) * foldAt(s, t) + 0.007 * Math.sin(s * 23 + t * 5 + phase) * t;
    pos.setX(i, px * (0.9 + 0.13 * t));
    pos.setY(i, py + (t > 0.97 ? 0.006 * Math.sin(s * 31 + phase) : 0));
    pos.setZ(i, depth);
    uv.setXY(i, s * width / 0.045 * 1.6, t * height / 0.045);
  }
  g.computeVertexNormals();
  ao.side(ROOM.left, bottom + height / 2, zc, width * 0.95, height, { r: 0.05, soft: 0.11, o: 0.16 });
  return mover(parent, 'curtain', [x, top, zc], (kit) => kit.add(g, material, at(0, -height / 2, 0, 0, Math.PI / 2, 0)));
}

// White sheers next to the glass and dark green drapes outside them, on a white rod.
// Returns the four panels, from the far end to the near end.
function buildCurtains(kit, M, ao, parent) {
  const { z0, z1 } = WIN;
  const panels = [
    addCurtain(parent, M, ao, M.drape, z0 - 0.3, 0.36, 5, { out: 0.085 }),
    addCurtain(parent, M, ao, M.sheer, z0 + 0.03, 0.34, 7, { out: 0.06 }),
    addCurtain(parent, M, ao, M.sheer, z1 - 0.03, 0.34, 9, { out: 0.06 }),
    addCurtain(parent, M, ao, M.drape, z1 + 0.32, 0.4, 11, { out: 0.085 }),
  ];
  const top = WIN.y1 + 0.212, x = ROOM.left + 0.075, len = z1 - z0 + 1.2;
  kit.add(new THREE.CylinderGeometry(0.011, 0.011, len, 16), M.white, at(x, top, (z0 + z1) / 2, Math.PI / 2, 0, 0));
  for (const z of [z0 - 0.6, z1 + 0.6]) kit.add(new THREE.SphereGeometry(0.02, 20, 14), M.white, at(x, top, z));
  for (const z of [z0 - 0.45, (z0 + z1) / 2, z1 + 0.45]) kit.add(rbox(0.075, 0.014, 0.014, 0.004), M.white, at(ROOM.left + 0.0375, top, z));
  return panels;
}

// A bottle of coloured glass with a short neck.
function addBottle(kit, M, ao, x, y, z, r, h, material) {
  kit.add(lathe([[0, 0], [r * 0.92, 0], [r, 0.006], [r, h * 0.58], [r * 0.82, h * 0.72], [r * 0.34, h * 0.8], [r * 0.32, h * 0.96], [r * 0.4, h * 0.97], [r * 0.4, h], [0, h]], 32), material, at(x, y, z));
  ao.flat(x, y, z, r * 2, r * 2, { r, soft: 0.02, o: 0.45 });
}

// On the sill: small plants and cobalt-blue bottles. The pots stay put; the leaves of the
// snake plant and the jade plant are their own groups, returned so they can sway.
function buildSill(kit, M, ao, parent) {
  const x = ROOM.left - 0.05, y = WIN.y0 + 0.02;
  const rand = makeRandom(77);
  const leafBands = M.make('snake-plant', { map: drawLeafBands(), roughness: 0.55, side: THREE.DoubleSide });

  addBottle(kit, M, ao, x, y, WIN.z1 - 0.2, 0.04, 0.17, M.cobalt);
  addBottle(kit, M, ao, x + 0.01, y, WIN.z0 + 0.62, 0.03, 0.13, M.cobalt);
  addBottle(kit, M, ao, x - 0.02, y, WIN.z0 + 0.72, 0.022, 0.09, M.cobalt);

  // A snake plant in terracotta.
  const z1 = WIN.z0 + 1.15;
  addPot(kit, M, x, y, z1, 0.05, 0.09, M.terracotta);
  const snake = mover(parent, 'snake-plant', [x, y + 0.08, z1], (own) => {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + rand() * 0.6, r = 0.008 + rand() * 0.02;
      const g = bladeGeometry(0.16 + rand() * 0.13, 0.03 + rand() * 0.01, 0.02 + rand() * 0.03, (rand() - 0.5) * 1.4);
      own.add(g, leafBands, at(Math.cos(a) * r, 0, Math.sin(a) * r, 0.05 + rand() * 0.14, -a + Math.PI / 2, 0));
    }
  });
  ao.flat(x, y, z1, 0.1, 0.1, { r: 0.05, soft: 0.03, o: 0.5 });

  // A small cactus in a speckled pot, and a jade plant in a green one.
  const z2 = WIN.z0 + 1.48;
  addPot(kit, M, x, y, z2, 0.036, 0.056, M.stoneware);
  addCactus(kit, M, x, y + 0.044, z2, 0.027);
  ao.flat(x, y, z2, 0.07, 0.07, { r: 0.035, soft: 0.025, o: 0.5 });
  const z3 = WIN.z1 - 0.72;
  addPot(kit, M, x, y, z3, 0.044, 0.07, M.glazeGreen);
  const jade = mover(parent, 'jade-plant', [x, y + 0.06, z3], (own) => {
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4, t = (i + 1) / 22;
      const r = 0.012 + 0.045 * Math.sqrt(t) * (0.7 + rand() * 0.3), hy = 0.018 + 0.085 * (1 - t * 0.75) + rand() * 0.02, s = 0.9 + rand() * 0.5;
      own.add(new THREE.SphereGeometry(1, 10, 6), M.leaf, at(Math.cos(a) * r, hy, Math.sin(a) * r, 0.5 - t * 1.1, -a, 0.3, 0.016 * s, 0.0055 * s, 0.011 * s));
    }
  });
  ao.flat(x, y, z3, 0.09, 0.09, { r: 0.045, soft: 0.03, o: 0.5 });
  return { snake, jade };
}

// ---------------------------------------------------------------------------------------------
// The balcony door and the balcony
// ---------------------------------------------------------------------------------------------

// A sliding glass door: a white frame, one fixed panel and one sliding panel, and a pelmet.
function buildBalconyDoor(kit, M, ao) {
  const { x0, x1, y1 } = DOOR;
  const cx = (x0 + x1) / 2, w = x1 - x0, zf = -0.14, bar = 0.055;
  kit.add(rbox(w, bar, 0.09, 0.006), M.trim, at(cx, y1 - bar / 2, zf));
  kit.add(rbox(w, 0.03, 0.12, 0.006), M.aluminium, at(cx, 0.012, zf));
  for (const x of [x0 + bar / 2, x1 - bar / 2]) kit.add(rbox(bar, y1, 0.09, 0.006), M.trim, at(x, y1 / 2, zf));
  // The two panels overlap a little in the middle; the left one stands a track further out.
  const pw = (w - bar * 2) / 2 + 0.03, stile = 0.05;
  [[x0 + bar + pw / 2, zf - 0.02], [x1 - bar - pw / 2, zf + 0.02]].forEach(([px, pz]) => {
    for (const s of [-1, 1]) kit.add(rbox(stile, y1 - bar - 0.03, 0.03, 0.005), M.trim, at(px + s * (pw - stile) / 2, (y1 - bar) / 2 + 0.015, pz));
    for (const py of [0.055, y1 - bar - 0.025]) kit.add(rbox(pw - stile * 2 + 0.002, 0.05, 0.03, 0.005), M.trim, at(px, py, pz));
    kit.add(new THREE.PlaneGeometry(pw - stile * 2, y1 - bar - 0.1), M.glass, at(px, (y1 - bar) / 2 + 0.015, pz));
  });
  kit.add(rbox(0.012, 0.16, 0.02, 0.004), M.aluminium, at(x1 - bar - pw + stile + 0.02, 1.0, zf + 0.04));
  // The pelmet above the doorway.
  kit.add(rbox(w + 0.3, 0.1, 0.09, 0.01), M.white, at(cx, y1 + 0.1, 0.045));
  ao.back(cx, y1 + 0.04, 0, w + 0.3, 0, { soft: 0.06, o: 0.3 });
}

// The balcony: a slab, a low stucco wall, pots and a tall stool with a plant on it.
function buildBalcony(kit, M, ao) {
  const zw = -0.24, depth = 1.35, x0 = DOOR.x0 - 0.75, x1 = DOOR.x1 + 0.75, cx = (x0 + x1) / 2;
  kit.add(new THREE.BoxGeometry(x1 - x0, 0.1, depth), M.concrete, at(cx, -0.07, zw - depth / 2));
  kit.add(uvWorld(rbox(x1 - x0, 1.02, 0.14, 0.02), 1.5, 1.5, 0), M.stucco, at(cx, 0.49, zw - depth));
  for (const x of [x0, x1]) kit.add(uvWorld(rbox(0.14, 1.02, depth, 0.02), 1.5, 1.5, 2), M.stucco, at(x, 0.49, zw - depth / 2));
  kit.add(rbox(x1 - x0 + 0.1, 0.04, 0.2, 0.01), M.white, at(cx, 1.02, zw - depth));

  const rand = makeRandom(4242);
  const bush = (x, y, z, r, material) => {
    for (let i = 0; i < 9; i++) {
      const a = rand() * Math.PI * 2, d = rand() * r * 0.6;
      kit.add(new THREE.SphereGeometry(r * (0.45 + rand() * 0.3), 10, 8), material, at(x + Math.cos(a) * d, y + r * (0.4 + rand() * 0.7), z + Math.sin(a) * d));
    }
  };
  // Pots on the floor.
  [[0.12, -1.2, 0.15, 0.24], [-0.74, -1.25, 0.11, 0.18], [0.3, -0.62, 0.09, 0.14]].forEach(([x, z, r, h], i) => {
    addPot(kit, M, x, -0.02, z, r, h, M.terracotta);
    bush(x, h - 0.04, z, r * 1.25, i === 1 ? M.leafDark : M.leaf);
    ao.flat(x, -0.02, z, r * 2, r * 2, { r, soft: 0.06, o: 0.4 });
  });
  // The stool: four splayed legs, two rungs, a round seat, and a pot on top.
  const sx = -0.42, sz = -0.95, seat = 0.72;
  for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const span = between([sx + dx * 0.15, -0.02, sz + dz * 0.15], [sx + dx * 0.09, seat, sz + dz * 0.09]);
    kit.add(new THREE.CylinderGeometry(0.016, 0.016, span.length, 12), M.white, span.matrix);
  }
  for (const y of [0.22, 0.46]) kit.add(new THREE.TorusGeometry(0.155 - y * 0.06, 0.009, 8, 28).rotateX(Math.PI / 2), M.white, at(sx, y, sz));
  kit.add(puck(0.15, 0.03, 0.008, 32), M.white, at(sx, seat, sz));
  addPot(kit, M, sx, seat + 0.03, sz, 0.085, 0.13, M.terracotta);
  bush(sx, seat + 0.12, sz, 0.12, M.leaf);
}

// ---------------------------------------------------------------------------------------------
// Outside: the sky, the view in three layers, and the rooftop sign
// ---------------------------------------------------------------------------------------------

// A strip of a wide cylinder round the room carrying one layer of the view. Below the
// picture it carries on downwards in the picture's bottom colour, so looking steeply down
// from the window never runs off the view.
function outsideStrip(radius, e0, e1) {
  const { b0, b1 } = OUTSIDE;
  const N = 72, positions = [], uvs = [], index = [];
  const rad = Math.PI / 180;
  for (let i = 0; i <= N; i++) {
    const b = (b0 + (b1 - b0) * (i / N)) * rad;
    const x = -radius * Math.sin(b), z = 4 - radius * Math.cos(b);
    positions.push(x, EYE + radius * Math.tan(e1 * rad), z, x, EYE + radius * Math.tan(e0 * rad), z, x, EYE - radius * 1.1, z);
    uvs.push(1 - i / N, 1, 1 - i / N, 0.004, 1 - i / N, 0.004);
    if (i < N) { const a = i * 3; index.push(a, a + 1, a + 3, a + 3, a + 1, a + 4, a + 1, a + 2, a + 4, a + 4, a + 2, a + 5); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  return g;
}

// The rooftop sign as its own two flat pictures (day, and the evening glow) standing far out
// over the roofs and turned to face the room. To move or resize it, change SIGN.
function buildSign(group, viewFrom) {
  const rad = Math.PI / 180;
  const picture = drawSign();
  const d = SIGN.distance;
  const x = viewFrom.x - d * Math.sin(SIGN.bearing * rad), z = viewFrom.z - d * Math.cos(SIGN.bearing * rad);
  const y0 = viewFrom.y + d * Math.tan(SIGN.foot * rad), y1 = viewFrom.y + d * Math.tan(SIGN.top * rad);
  const geometry = new THREE.PlaneGeometry(2 * d * Math.tan(SIGN.width / 2 * rad), y1 - y0);
  const day = new THREE.MeshBasicMaterial({ name: 'sign', map: picture.map, transparent: true, depthWrite: false });
  const lit = new THREE.MeshBasicMaterial({ name: 'sign-lights', map: picture.lights, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0x000000 });
  const meshes = [day, lit].map((material, i) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = material.name;
    mesh.position.set(x, (y0 + y1) / 2, z);
    mesh.lookAt(viewFrom.x, (y0 + y1) / 2, viewFrom.z);
    mesh.renderOrder = -4 + i * 0.5;
    group.add(mesh);
    return mesh;
  });
  return { day, lit, meshes };
}

// Everything beyond the glass. Returns the materials the light presets tint.
function buildOutside(group, viewFrom) {
  // The sky: a dome with soft cloud, lighter towards the horizon.
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(380, 32, 16),
    new THREE.ShaderMaterial({
      name: 'sky',
      side: THREE.BackSide, depthWrite: false,
      uniforms: {
        uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() },
        uGlow: { value: new THREE.Color() }, uCloud: { value: new THREE.Color() },
      },
      vertexShader: /* glsl */`
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uTop;
        uniform vec3 uHorizon;
        uniform vec3 uGlow;
        uniform vec3 uCloud;
        varying vec3 vDir;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        void main() {
          vec3 d = normalize(vDir);
          float t = smoothstep(-0.02, 0.45, d.y);
          vec3 c = mix(uHorizon, uTop, t);
          // Cloud: long soft bands, drawn on a flat ceiling far overhead.
          vec2 p = d.xz / (abs(d.y) + 0.16) * 1.6;
          float n = noise(p * vec2(0.7, 1.9)) * 0.55 + noise(p * vec2(1.6, 4.3) + 7.0) * 0.3 + noise(p * 9.0) * 0.15;
          c = mix(c, uCloud, smoothstep(0.38, 0.78, n) * 0.8 * smoothstep(-0.02, 0.06, d.y));
          c += uGlow * exp(-pow(d.y / 0.075, 2.0)); // a band of afterglow along the horizon
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  sky.name = 'sky';
  sky.position.set(0, EYE, 4);
  sky.renderOrder = -8;
  sky.frustumCulled = false;
  group.add(sky);

  // [name, distance, bottom and top of the strip in degrees]
  const layers = [['far', 300, -7, 9.9], ['mid', 120, -11, 5.9], ['near', 26, -24, 14]];
  const outside = { sky: sky.material.uniforms, layers: [], lights: [] };
  layers.forEach(([name, radius, e0, e1], i) => {
    const picture = drawOutsideLayer(name, e0, e1);
    const geometry = outsideStrip(radius, e0, e1);
    const order = [-7, -6, -3][i];
    const material = new THREE.MeshBasicMaterial({ name: 'outside-' + name, map: picture.map, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = material.name;
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    group.add(mesh);
    outside.layers.push(material);
    if (picture.lights) {
      const glowing = new THREE.MeshBasicMaterial({
        name: 'outside-lights-' + name, map: picture.lights, transparent: true, depthWrite: false, side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending, color: 0x000000,
      });
      const lit = new THREE.Mesh(geometry, glowing);
      lit.name = glowing.name;
      lit.renderOrder = order + 0.5;
      lit.frustumCulled = false;
      group.add(lit);
      outside.lights.push(glowing);
    }
  });
  outside.sign = buildSign(group, viewFrom);
  return outside;
}

// One book cover as a unit shape: 1 thick (x), 1 tall (y), 1 deep (z), spine towards +z.
// Two boards and a gently rounded spine, like a real hardback. Only the spine carries the
// picture; every other face reads a clear pixel, so it shows the book's own colour.
function bookCoverGeometry() {
  const board = 0.07, spine = 0.03, cx = 0.2, cz = 0.035;
  const s = new THREE.Shape();
  s.moveTo(-0.5, -0.5);
  s.lineTo(-0.5, 0.5 - cz);
  s.quadraticCurveTo(-0.5, 0.5, -0.5 + cx, 0.5 + 0.004);
  s.quadraticCurveTo(0, 0.5 + 0.014, 0.5 - cx, 0.5 + 0.004);
  s.quadraticCurveTo(0.5, 0.5, 0.5, 0.5 - cz);
  s.lineTo(0.5, -0.5);
  s.lineTo(0.5 - board, -0.5);
  s.lineTo(0.5 - board, 0.5 - spine);
  s.lineTo(-0.5 + board, 0.5 - spine);
  s.lineTo(-0.5 + board, -0.5);
  s.closePath();
  let g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 6 });
  g.rotateX(Math.PI / 2);   // the shape's y becomes z, the extrusion runs down y
  g.translate(0, 0.5, 0);
  g = crease(g, 0.55);
  const pos = g.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
    n.copy(b).sub(a).cross(c.clone().sub(a)).normalize();
    const onSpine = n.z > 0.2 && Math.min(a.z, b.z, c.z) > 0.5 - cz - 0.002;
    for (let k = 0; k < 3; k++) {
      const v = k === 0 ? a : (k === 1 ? b : c);
      uv[(i + k) * 2] = onSpine ? v.x + 0.5 : 0.5;
      uv[(i + k) * 2 + 1] = onSpine ? v.y + 0.5 : 0.012;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

const COVER_COLOURS = {
  warm: [PALETTE.rust, PALETTE.mustard, PALETTE.burgundy, PALETTE.blush, '#e6dcc4', PALETTE.oat, '#9d4a35', PALETTE.plum, '#d9c9a3', PALETTE.charcoal],
  cool: [PALETTE.navy, PALETTE.teal, PALETTE.forest, PALETTE.sage, PALETTE.dustyBlue, PALETTE.charcoal, '#e6dcc4', '#52708a', PALETTE.oat],
  earth: [PALETTE.olive, PALETTE.oat, PALETTE.plum, PALETTE.charcoal, PALETTE.terracotta, '#e6dcc4', PALETTE.forest, '#8c857a', PALETTE.navy],
};

// A cover picture laid on the side of a book or sleeve that faces the room.
// `matrix` places a w by h rectangle standing in its local xy plane, facing local +z.
function addCoverArt(kit, M, matrix, w, h, cover) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, (cover + uv.getX(i)) / 4);
  kit.add(g, M.covers, matrix);
}

function addPot(kit, M, x, y, z, r, h, material) {
  const base = at(x, y, z);
  kit.add(lathe([
    [0, 0], [r * 0.7, 0], [r * 0.74, 0.004], [r, h - 0.02], [r + 0.005, h - 0.018], [r + 0.005, h - 0.002],
    [r + 0.003, h], [r - 0.004, h], [r - 0.006, h - 0.004], [r - 0.006, h - 0.016], [0, h - 0.016],
  ], 36, true), material, base);
  kit.add(new THREE.CircleGeometry(r - 0.006, 28).rotateX(-Math.PI / 2), M.soil, inside(base, 0, h - 0.014, 0));
}

// A round ribbed cactus with a small flower.
function addCactus(kit, M, x, y, z, r) {
  const g = new THREE.SphereGeometry(r, 48, 24);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
    const rib = 1 + 0.075 * Math.cos(Math.atan2(pz, px) * 11) * Math.min(1, Math.hypot(px, pz) / r * 1.6);
    pos.setXYZ(i, px * rib, py * 1.08, pz * rib);
  }
  g.computeVertexNormals();
  kit.add(g, M.cactus, at(x, y + r * 0.8, z));
  kit.add(new THREE.SphereGeometry(r * 0.2, 14, 10), M.blossom, at(x + r * 0.12, y + r * 1.86, z + r * 0.1, 0, 0, 0, 1, 0.7, 1));
}

// ---------------------------------------------------------------------------------------------
// The camera: a small rangefinder
// ---------------------------------------------------------------------------------------------

// A ring with ridges cut round it, for dials and lens rings. Its axis is y.
function knurled(radius, length, teeth = 40, cut = 0.0007) {
  const g = new THREE.CylinderGeometry(radius, radius, length, teeth * 2, 1);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < radius * 0.5) continue; // cap centres
    const step = Math.round(Math.atan2(z, x) / (Math.PI / teeth));
    const k = (step % 2 === 0 ? radius : radius - cut) / r;
    pos.setXYZ(i, x * k, pos.getY(i), z * k);
  }
  return crease(g, 0.3);
}

function buildCamera(kit, M, ao, x, y, z, yaw) {
  const place = at(x, y, z, 0, yaw, 0);
  const P = (...a) => inside(place, ...a);
  const W = 0.138, D = 0.036, foot = 0.009, mid = 0.046, cap = 0.02;
  const H = foot + mid + cap;
  const alongZ = (g) => g.rotateX(Math.PI / 2); // turn a y-axis part to point out of the front

  // Body: a chrome base plate, a leatherette band, a chrome top plate.
  kit.add(slab(W, D, foot, 0.0125, 0.0018), M.chrome, P(0, foot / 2, 0));
  kit.add(slab(W - 0.0012, D - 0.0012, mid + 0.002, 0.012, 0.0006), M.leatherette, P(0, foot + mid / 2, 0));
  kit.add(slab(W, D, cap, 0.0125, 0.0026), M.chrome, P(0, foot + mid + cap / 2, 0));

  // Lens, built outwards along z from the front of the body.
  const lx = 0.008, ly = foot + mid / 2 + 0.001, lz = D / 2;
  const ringAt = (g, material, zc) => kit.add(alongZ(g), material, P(lx, ly, lz + zc));
  ringAt(new THREE.CylinderGeometry(0.032, 0.033, 0.004, 48), M.chrome, 0.002);
  ringAt(new THREE.CylinderGeometry(0.0285, 0.0285, 0.01, 48), M.blackMetal, 0.009);
  ringAt(knurled(0.0302, 0.006, 44), M.chrome, 0.017);
  ringAt(knurled(0.0285, 0.009, 36, 0.001), M.blackMetal, 0.0245);
  ringAt(lathe([[0.021, 0], [0.027, 0], [0.027, 0.004], [0.0262, 0.0052], [0.0225, 0.0052], [0.021, 0.002], [0.021, 0]], 48, true), M.chrome, 0.029);
  // The engraved name ring and the glass.
  const nameRing = M.make('lens-ring', { map: drawLensRing(), roughness: 0.5 });
  kit.add(new THREE.RingGeometry(0.0128, 0.0212, 56), nameRing, P(lx, ly, lz + 0.0298));
  const capAngle = Math.asin(0.0132 / 0.034);
  const glass = new THREE.SphereGeometry(0.034, 36, 10, 0, Math.PI * 2, 0, capAngle);
  glass.translate(0, -0.034 * Math.cos(capAngle), 0);
  kit.add(alongZ(glass), M.lens, P(lx, ly, lz + 0.0295));

  // Windows across the front of the top plate: viewfinder, light window, rangefinder.
  const wy = foot + mid + cap * 0.5, wz = D / 2;
  const pane = (px, w, h, material) => {
    kit.add(rbox(w + 0.004, h + 0.004, 0.003, 0.0018, 2), M.blackMetal, P(px, wy, wz - 0.0006));
    kit.add(rbox(w, h, 0.003, 0.0012, 2), material, P(px, wy, wz + 0.0002));
  };
  pane(0.047, 0.019, 0.011, M.windowDark);
  pane(0.018, 0.016, 0.008, M.frosted);
  pane(-0.014, 0.008, 0.007, M.windowDark);
  // Self-timer lever on the front.
  kit.add(alongZ(new THREE.CylinderGeometry(0.0048, 0.0048, 0.004, 20)), M.chrome, P(-0.043, foot + mid * 0.62, wz + 0.002));
  kit.add(rbox(0.005, 0.02, 0.0025, 0.0012, 2), M.chrome, P(-0.043, foot + mid * 0.62 - 0.009, wz + 0.0038));

  // Top plate: shutter button, wind lever, speed dial, accessory shoe, rewind knob.
  kit.add(puck(0.0078, 0.0024, 0.0008, 24), M.chrome, P(0.041, H, 0.004));
  kit.add(puck(0.0046, 0.0052, 0.0012, 20), M.chrome, P(0.041, H, 0.004));
  kit.add(puck(0.0115, 0.0052, 0.0014, 28), M.chrome, P(0.0565, H, -0.004));
  kit.add(rbox(0.03, 0.0032, 0.0075, 0.0014, 2), M.chrome, P(0.063, H + 0.0034, 0.008, 0, 1.0, 0));
  kit.add(rbox(0.008, 0.0036, 0.009, 0.0016, 2), M.blackMetal, P(0.071, H + 0.0036, 0.0195, 0, 1.0, 0));
  kit.add(knurled(0.0105, 0.0066, 30), M.chrome, P(0.014, H + 0.0033, 0));
  kit.add(rbox(0.021, 0.0022, 0.02, 0.0008, 1), M.chrome, P(-0.016, H + 0.0011, 0));
  for (const s of [-1, 1]) kit.add(rbox(0.0034, 0.0032, 0.02, 0.0008, 1), M.chrome, P(-0.016 + s * 0.0092, H + 0.0034, 0));
  kit.add(knurled(0.0118, 0.0075, 32), M.chrome, P(-0.0505, H + 0.0037, 0));
  kit.add(rbox(0.016, 0.0016, 0.005, 0.0007, 1), M.chrome, P(-0.0505, H + 0.0082, 0, 0, 0.5, 0));

  // Strap lugs and a leather cord that trails onto the shelf.
  for (const s of [-1, 1]) {
    kit.add(new THREE.TorusGeometry(0.0042, 0.001, 8, 18), M.chrome, P(s * (W / 2 + 0.0022), foot + mid - 0.002, 0, 0, Math.PI / 2, 0));
  }
  const r = 0.0024;
  const path = new THREE.CatmullRomCurve3([
    [W / 2 + 0.003, foot + mid - 0.005, 0], [W / 2 + 0.016, 0.034, 0.006], [W / 2 + 0.03, 0.01, 0.02], [W / 2 + 0.028, r, 0.048],
    [0.058, r, 0.074], [0.01, r, 0.066], [-0.03, r, 0.083], [-0.078, r, 0.07], [-W / 2 - 0.026, r, 0.044],
    [-W / 2 - 0.028, 0.012, 0.02], [-W / 2 - 0.014, 0.036, 0.005], [-W / 2 - 0.003, foot + mid - 0.005, 0],
  ].map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.5);
  kit.add(new THREE.TubeGeometry(path, 90, r, 8, false), M.strap, place);

  ao.flat(x, y, z, W, D, { turn: yaw, r: 0.0125, soft: 0.022, o: 0.6 });
  ao.flat(x, y, z, W + 0.03, D + 0.05, { turn: yaw, r: 0.02, soft: 0.07, o: 0.22 });
}

// ---------------------------------------------------------------------------------------------
// On the desk: notebook, pen, computer, keyboard, lamp, mug
// ---------------------------------------------------------------------------------------------

// The open notebook. Each side is a stack of pages whose top curves down into the gutter.
// Returns the four corners of the spread, of each row of the list on the right page and of
// the boxed line at its foot, in room coordinates, so the page can lay real links over them.
const PAGE = { w: 0.2, h: 0.27 };
function buildNotebook(kit, M, ao, content, quality, x, y, z, yaw) {
  const place = at(x, y, z, 0, yaw, 0);
  const PW = PAGE.w, PH = PAGE.h, coverT = 0.0035;
  const spread = drawNotebookSpread(content, PAGE, quality.pageSize);
  // The paper is toned down a little so the lamp cannot burn the writing out.
  const pageMaterial = M.make('notebook-pages', { map: spread.texture, color: '#e2e2e2', roughness: 0.95 });

  // Height of the paper at distance s from the gutter, for a stack `thick` tall.
  const profile = (s, thick) => {
    const rise = Math.min(1, s / 0.03);
    const ease = rise * rise * (3 - 2 * rise);
    const hump = 0.0022 * Math.exp(-Math.pow((s - 0.036) / 0.032, 2));
    return coverT + thick * (0.3 + 0.7 * ease) + hump - 0.0012 * (s / PW);
  };

  for (const side of [-1, 1]) {
    const thick = side < 0 ? 0.0065 : 0.0095;
    // The written surface.
    const top = new THREE.PlaneGeometry(PW, PH, 28, 1);
    top.rotateX(-Math.PI / 2);
    const pos = top.attributes.position, uv = top.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const s = pos.getX(i) + PW / 2;                       // 0 at this page's left edge
      const fromGutter = side < 0 ? PW - s : s;
      pos.setXYZ(i, side < 0 ? s - PW : s, profile(fromGutter, thick), pos.getZ(i));
      uv.setX(i, (side < 0 ? 0 : 0.5) + uv.getX(i) * 0.5);
    }
    top.computeVertexNormals();
    kit.add(top, pageMaterial, place);

    // The block of pages under it, seen at the edges.
    const outline = new THREE.Shape();
    outline.moveTo(0, coverT * 0.5);
    outline.lineTo(PW, coverT * 0.5);
    for (let i = 14; i >= 0; i--) {
      const s = PW * (i / 14);
      outline.lineTo(s, profile(s, thick) - 0.0004);
    }
    outline.closePath();
    const block = new THREE.ExtrudeGeometry(outline, { depth: PH, bevelEnabled: false });
    block.translate(0, 0, -PH / 2);
    if (side < 0) block.rotateY(Math.PI); // mirror by turning: the shape is the same from both ends
    kit.add(crease(block, 0.5), M.paperEdge, place);
  }

  // The cover, a little larger than the pages all round.
  kit.add(slab(PW * 2 + 0.012, PH + 0.01, coverT, 0.006, 0.0012), M.cover, inside(place, 0, coverT / 2, 0));

  // A red ribbon down the gutter that trails off the bottom of the book onto the desk.
  const ribbon = ribbonGeometry([
    [0.001, profile(0, 0.0065) + 0.0006, -PH / 2 + 0.012], [0.0005, profile(0, 0.0065) + 0.0006, PH / 2 - 0.004],
    [0.002, coverT + 0.003, PH / 2 + 0.004], [0.006, 0.0012, PH / 2 + 0.02], [0.016, 0.0007, PH / 2 + 0.05], [0.012, 0.0007, PH / 2 + 0.078],
  ], 0.006);
  kit.add(ribbon, M.ribbon, place);

  ao.flat(x, y, z, PW * 2 + 0.012, PH + 0.01, { turn: yaw, r: 0.006, soft: 0.02, o: 0.55 });
  ao.flat(x, y, z, PW * 2 + 0.02, PH + 0.02, { turn: yaw, r: 0.01, soft: 0.06, o: 0.2 });

  // A rectangle of the spread (fractions, y down) as four corners in the room.
  const surface = coverT + 0.009;
  const corners = ([u0, v0, u1, v1]) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) =>
    new THREE.Vector3((u - 0.5) * PW * 2, surface, (v - 0.5) * PH).applyMatrix4(place).toArray());
  return {
    corners: corners([0, 0, 1, 1]),
    links: spread.links.map((link) => ({ title: link.title, href: link.href, external: link.external, corners: corners(link.rect) })),
    foot: spread.foot ? corners(spread.foot) : null,
  };
}

// A flat strip that follows a path, for the bookmark ribbon. Width lies across x.
function ribbonGeometry(points, width) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const steps = 40, positions = [], uvs = [], index = [];
  for (let i = 0; i <= steps; i++) {
    const p = curve.getPoint(i / steps);
    positions.push(p.x - width / 2, p.y, p.z, p.x + width / 2, p.y, p.z);
    uvs.push(0, i / steps, 1, i / steps);
    if (i < steps) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function buildPen(kit, M, ao, x, y, z, yaw) {
  const r = 0.0052;
  const place = at(x, y + r, z, 0, yaw, Math.PI / 2); // lying down, its length along local y
  const P = (...a) => inside(place, ...a);
  kit.add(new THREE.CylinderGeometry(r, r * 0.92, 0.082, 20), M.penBody, P(0, -0.02, 0));
  kit.add(new THREE.CylinderGeometry(r * 0.92, r * 0.5, 0.012, 20), M.penBody, P(0, -0.067, 0));
  kit.add(new THREE.CylinderGeometry(r * 1.06, r * 1.06, 0.05, 20), M.penBody, P(0, 0.046, 0));
  kit.add(new THREE.SphereGeometry(r * 1.06, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.penBody, P(0, 0.071, 0, 0, 0, 0, 1, 0.6, 1));
  kit.add(new THREE.CylinderGeometry(r * 1.1, r * 1.1, 0.004, 20), M.brass, P(0, 0.0215, 0));
  kit.add(rbox(0.0016, 0.036, 0.0026, 0.0007, 1), M.brass, P(r * 1.06 + 0.0008, 0.05, 0)); // the clip, on top
  ao.flat(x, y, z, 0.14, 0.006, { turn: yaw, r: 0.003, soft: 0.012, o: 0.5 });
}

function buildMug(kit, M, ao, x, y, z, yaw) {
  const base = at(x, y, z, 0, yaw, 0);
  // Raw clay foot, glazed above.
  kit.add(lathe([[0, 0], [0.033, 0], [0.037, 0.003], [0.0405, 0.03]], 40), M.terracotta, base);
  kit.add(lathe([[0.0405, 0.03], [0.042, 0.084], [0.0412, 0.089], [0.0396, 0.09], [0.038, 0.0885], [0.0376, 0.082], [0.037, 0.012], [0, 0.01]], 40), M.stoneware, base);
  kit.add(new THREE.CircleGeometry(0.0374, 32).rotateX(-Math.PI / 2), M.coffee, inside(base, 0, 0.073, 0));
  const handle = new THREE.TorusGeometry(0.024, 0.0062, 12, 24, Math.PI);
  handle.rotateZ(-Math.PI / 2);
  kit.add(handle, M.stoneware, inside(base, 0.039, 0.05, 0, 0, 0, 0, 1, 1.12, 1));
  ao.flat(x, y, z, 0.07, 0.07, { r: 0.035, soft: 0.022, o: 0.55 });
  ao.flat(x, y, z, 0.08, 0.08, { r: 0.04, soft: 0.06, o: 0.18 });
  return { coffee: new THREE.Vector3(x, y + 0.073, z) };
}

// Steam off the coffee: three soft wisps that rise, sway and thin out. They are flat strips
// that always face whoever is looking, shaded without a texture; `uTime` moves them, so with
// no clock running (still) they simply stand. Returns the mesh and its material.
function buildSteam(parent, at3) {
  const WISPS = 3, W = 0.055, H = 0.2;
  const strips = [];
  for (let i = 0; i < WISPS; i++) {
    const g = new THREE.PlaneGeometry(W, H, 1, 10);
    g.translate(0, H / 2, 0);
    const n = g.attributes.position.count, seed = new Float32Array(n), root = new Float32Array(n * 2);
    const a = i * 2.1 + 0.4;
    for (let k = 0; k < n; k++) { seed[k] = i * 0.37 + 0.11; root[k * 2] = Math.cos(a) * 0.012; root[k * 2 + 1] = Math.sin(a) * 0.012; }
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    g.setAttribute('aRoot', new THREE.BufferAttribute(root, 2));
    strips.push(g);
  }
  const geometry = mergeGeometries(strips, false);
  for (const g of strips) g.dispose();
  const material = new THREE.ShaderMaterial({
    name: 'steam',
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0.3 }, uColor: { value: new THREE.Color('#ffffff') }, uHeight: { value: H } },
    vertexShader: /* glsl */`
      attribute float aSeed;
      attribute vec2 aRoot;
      uniform float uTime;
      uniform float uHeight;
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        vUv = uv;
        vSeed = aSeed;
        float up = position.y / uHeight;
        // Each wisp stands on its own spot in the cup and leans as it climbs.
        vec4 mv = modelViewMatrix * vec4(aRoot.x, position.y, aRoot.y, 1.0);
        mv.x += position.x * (0.75 + 0.7 * up) + sin(up * 4.0 - uTime * 0.7 + aSeed * 17.0) * 0.012 * up;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        float y = vUv.y, t = uTime * 0.35 + vSeed * 9.0;
        float centre = 0.5 + 0.2 * sin(y * 5.5 - t * 1.6 + vSeed * 23.0) * y;
        float wide = mix(0.11, 0.24, y);
        float off = (vUv.x - centre) / wide;
        float band = exp(-off * off);
        float streak = 0.62 + 0.38 * sin(y * 9.0 - t * 2.4 + vSeed * 41.0);
        float thin = clamp(1.0 - y, 0.0, 1.0);
        float fade = smoothstep(0.0, 0.2, y) * thin * sqrt(thin);
        gl_FragColor = vec4(uColor, band * streak * fade * uOpacity);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'steam';
  mesh.position.copy(at3);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  parent.add(mesh);
  return { mesh, material };
}

// ---------------------------------------------------------------------------------------------
// Plants on the window sill, and the print on the wall
// ---------------------------------------------------------------------------------------------

// One upright blade of a snake plant: pointed, folded a little along its middle, bending out.
function bladeGeometry(height, width, bend, twist) {
  const g = new THREE.PlaneGeometry(1, 1, 4, 12);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i), v = pos.getY(i) + 0.5;     // u across (-0.5..0.5), v along (0..1)
    const half = width * Math.pow(Math.sin(Math.PI * (0.1 + 0.9 * Math.pow(v, 0.8)) * 0.98), 0.7) * (1 - Math.pow(v, 7));
    const a = twist * v;
    const x = u * half, fold = Math.abs(u) * half * 0.55;
    pos.setXYZ(i, x * Math.cos(a) - fold * Math.sin(a), v * height, x * Math.sin(a) + fold * Math.cos(a) + bend * v * v);
  }
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------------------------------------
// Soft furniture: the sofa, the rug, the coffee table and the desk chair
// ---------------------------------------------------------------------------------------------

// Gives a pushed-about rounded box smooth shading again. It comes as loose triangles, so
// working its normals out afresh leaves every triangle flat: that is used first, to lay the
// cloth's texture one whole triangle at a time (sizes in metres), and then the normals are
// blended across the edges.
function smoothSkin(geometry, sizeU = 0, sizeV = sizeU) {
  geometry.computeVertexNormals();
  if (sizeU) uvWorld(geometry, sizeU, sizeV, 0);
  return toCreasedNormals(geometry, 1.1);
}

// A cushion: a box with big round edges whose top and front are puffed out a little.
// The cloth's texture coordinates are in metres, so the weave keeps its size.
function pillow(w, h, d, r = 0.05, puff = 0.02) {
  const g = new RoundedBoxGeometry(w, h, d, 6, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const fx = 1 - Math.pow(2 * x / w, 2), fy = 1 - Math.pow(2 * y / h, 2), fz = 1 - Math.pow(2 * z / d, 2);
    pos.setXYZ(i, x + Math.sign(x) * puff * 0.4 * fy * fz * (Math.abs(x) > w * 0.3 ? 1 : 0), y + (y > 0 ? puff * fx * fz : 0), z + Math.sign(z) * puff * 0.4 * fx * fy * (Math.abs(z) > d * 0.3 ? 1 : 0));
  }
  return smoothSkin(g, 0.05);
}

// The deep-blue sofa: its long side runs along the window wall and a chaise comes out into
// the room at the near end.
function buildSofa(kit, M, ao) {
  const { x0, z0, z1, depth, chaise, chaiseWidth, seat, back } = SOFA;
  const backT = 0.2, arm = 0.17, baseH = 0.2, lift = 0.06;
  const zc = z1 - chaiseWidth; // where the chaise starts
  const boxAt = (xa, xb, ya, yb, za, zb, r = 0.045, puff = 0) =>
    kit.add(pillow(xb - xa, yb - ya, zb - za, r, puff), M.sofa, at((xa + xb) / 2, (ya + yb) / 2, (za + zb) / 2));

  // The base, the back along the wall, and an arm at each end.
  boxAt(x0, x0 + depth, lift, lift + baseH, z0, z1, 0.04);
  boxAt(x0 + depth - 0.02, x0 + chaise, lift, lift + baseH, zc, z1, 0.04);
  boxAt(x0, x0 + backT, lift, back, z0, z1, 0.07, 0.01);
  boxAt(x0, x0 + depth, lift, seat + 0.2, z0, z0 + arm, 0.07, 0.012);
  boxAt(x0, x0 + backT + 0.3, lift, seat + 0.2, z1 - arm, z1, 0.07, 0.012);
  // Seat cushions: two on the long side, one long one on the chaise.
  const sy0 = lift + baseH - 0.01, mid = (z0 + arm + zc) / 2;
  // Each has a line of piping round its top edge, a shade darker than the cloth: the seam a
  // sewn cushion has, and the one bit of tailoring that reads from across the room.
  const piping = M.make('sofa-piping', { color: new THREE.Color(PALETTE.sofa).multiplyScalar(0.5), roughness: 0.95 });
  const seatCushion = (xa, xb, za, zb) => {
    boxAt(xa, xb, sy0, seat, za, zb, 0.06, 0.028);
    const inset = 0.02, r = 0.04, w = xb - xa - inset * 2, d = zb - za - inset * 2;
    const outline = roundedRect(new THREE.Shape(), w, d, r).getPoints(8).map((q) => new THREE.Vector3(q.x, 0, q.y));
    outline.pop(); // the outline ends where it began
    kit.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(outline, true, 'centripetal'), 120, 0.0055, 6, true), piping, at((xa + xb) / 2, seat - 0.0135, (za + zb) / 2));
  };
  seatCushion(x0 + backT - 0.02, x0 + depth + 0.02, z0 + arm - 0.01, mid - 0.004);
  seatCushion(x0 + backT - 0.02, x0 + depth + 0.02, mid + 0.004, zc - 0.004);
  seatCushion(x0 + backT - 0.02, x0 + chaise + 0.02, zc + 0.004, z1 - arm + 0.01);
  // Back cushions, leaning on the back.
  const bz = [z0 + arm, mid, zc, z1 - arm];
  for (let i = 0; i < 3; i++) {
    const g = pillow(0.2, 0.42, bz[i + 1] - bz[i] - 0.012, 0.075, 0.03);
    kit.add(g, M.sofa, at(x0 + backT + 0.085, seat + 0.2, (bz[i] + bz[i + 1]) / 2, 0, 0, 0.17));
  }
  // Two scatter cushions in the far corner.
  const mustard = M.make('cushion-mustard', { color: PALETTE.mustard, bumpMap: M.cushion.bumpMap, bumpScale: 0.0004, roughness: 1 });
  kit.add(pillow(0.12, 0.36, 0.36, 0.06, 0.035), mustard, at(x0 + backT + 0.25, seat + 0.2, z0 + arm + 0.24, 0.06, 0.35, 0.3));
  kit.add(pillow(0.11, 0.32, 0.32, 0.055, 0.03), M.cushion, at(x0 + backT + 0.33, seat + 0.16, z0 + arm + 0.58, -0.04, -0.15, 0.42));
  // And one at the chaise end.
  const rust = M.make('cushion-rust', { color: PALETTE.rust, bumpMap: M.cushion.bumpMap, bumpScale: 0.0004, roughness: 1 });
  kit.add(pillow(0.12, 0.34, 0.34, 0.06, 0.035), rust, at(x0 + backT + 0.27, seat + 0.19, z1 - arm - 0.26, -0.05, -0.3, 0.34));
  // A folded oat throw with two rust stripes, lying on the end of the chaise.
  const tx = x0 + backT + 0.62, tz = z1 - arm - 0.33;
  const throwAt = at(tx, seat + 0.006, tz, 0, 0.12, 0);
  kit.add(pillow(0.46, 0.035, 0.34, 0.016, 0.006), M.throwCloth, inside(throwAt, 0, 0.017, 0));
  kit.add(pillow(0.44, 0.03, 0.3, 0.014, 0.006), M.throwCloth, inside(throwAt, -0.005, 0.048, 0.012, 0, 0.03, 0));
  const stripe = M.make('throw-stripe', { color: PALETTE.rust, bumpMap: M.cushion.bumpMap, bumpScale: 0.0006, roughness: 1 });
  for (const sx of [0.1, 0.15]) kit.add(pillow(0.022, 0.031, 0.302, 0.012, 0.004), stripe, inside(throwAt, sx, 0.0486, 0.012, 0, 0.03, 0));
  // Small dark feet, set in from the corners.
  for (const [fx, fz] of [[x0 + 0.08, z0 + 0.08], [x0 + depth - 0.08, z0 + 0.08], [x0 + 0.08, z1 - 0.08], [x0 + chaise - 0.08, z1 - 0.08], [x0 + chaise - 0.08, zc + 0.08], [x0 + depth - 0.08, mid]]) {
    kit.add(new THREE.CylinderGeometry(0.022, 0.018, lift, 12), M.blackMetal, at(fx, lift / 2, fz));
  }
  // The shadow a sofa keeps under itself, on the floor and against the wall.
  ao.flat(x0 + depth / 2, 0, (z0 + z1) / 2, depth, z1 - z0, { r: 0.06, soft: 0.14, o: 0.6 });
  ao.flat(x0 + chaise / 2, 0, (zc + z1) / 2, chaise, chaiseWidth, { r: 0.06, soft: 0.14, o: 0.6 });
  ao.side(ROOM.left, back / 2, (z0 + z1) / 2, z1 - z0, back, { r: 0.06, soft: 0.16, o: 0.3 });
  ao.flat(x0 + backT + 0.36, seat, (z0 + zc) / 2, 0.2, zc - z0 - arm, { soft: 0.12, o: 0.3 });
}

// The rug, flat-woven and thick enough to show its edge.
function buildRug(kit, M, ao) {
  const { cx, cz, w, d, h } = RUG;
  const g = slab(w, d, h, 0.02, 0.006);
  const pos = g.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = pos.getX(i) / w + 0.5;
    uv[i * 2 + 1] = pos.getZ(i) / d + 0.5;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  kit.add(g, M.rug, at(cx, h / 2, cz));
  ao.flat(cx, 0, cz, w, d, { r: 0.02, soft: 0.04, o: 0.5 });
  ao.flat(cx, 0, cz, w + 0.02, d + 0.02, { r: 0.04, soft: 0.14, o: 0.2 });
}

// A round board with a soft edge, with the wood grain laid straight across it.
function disc(radius, height, bevel = 0.006) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, radius, 0, Math.PI * 2, false);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: height - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 40,
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, bevel, 0);
  return uvWorld(crease(g, 0.6), 1.2, 0.6, 0, 0.3, 0.2);
}

// The round coffee table on thin wire legs. Things on it are placed by buildRoom.
function buildCoffeeTable(kit, M, ao) {
  const { cx, cz, r, top } = TABLE;
  const floorY = RUG.h, thick = 0.028;
  kit.add(disc(r, thick, 0.008), M.teak, at(cx, top - thick, cz));
  // Four wire legs, each a V of two rods that meet at the floor, and a ring that ties them.
  const rod = 0.0045;
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2;
    const foot = [cx + Math.cos(a) * r * 0.62, floorY + rod, cz + Math.sin(a) * r * 0.62];
    for (const da of [-0.42, 0.42]) {
      const span = between(foot, [cx + Math.cos(a + da) * r * 0.5, top - thick, cz + Math.sin(a + da) * r * 0.5]);
      kit.add(new THREE.CylinderGeometry(rod, rod, span.length, 8), M.blackMetal, span.matrix);
    }
    kit.add(new THREE.SphereGeometry(rod * 1.5, 10, 8), M.blackMetal, at(...foot));
    ao.flat(foot[0], floorY, foot[2], 0.02, 0.02, { r: 0.01, soft: 0.03, o: 0.5 });
  }
  kit.add(new THREE.TorusGeometry(r * 0.5, rod * 0.8, 6, 48).rotateX(Math.PI / 2), M.blackMetal, at(cx, top - thick - 0.012, cz));
  // The soft shadow under the table.
  ao.flat(cx, floorY, cz, r * 1.7, r * 1.7, { r: r * 0.85, soft: 0.3, o: 0.34 });
}

// A small orchid in a white pot. The pot stays put; the plant is its own group, returned so
// it can sway.
function buildOrchid(kit, M, ao, parent, x, y, z) {
  const rand = makeRandom(606);
  addPot(kit, M, x, y, z, 0.05, 0.085, M.whitePot);
  ao.flat(x, y, z, 0.1, 0.1, { r: 0.05, soft: 0.03, o: 0.5 });
  const foot = 0.07; // where the plant leaves the pot
  return mover(parent, 'orchid', [x, y + foot, z], (own) => {
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + 0.4;
      own.add(bladeGeometry(0.13 + rand() * 0.05, 0.05, 0.07, 0.2), M.leafDark, at(0, 0.005, 0, 0.5 + rand() * 0.3, a, 0));
    }
    // The flower spike: an arching stem with blossoms along its far end.
    const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [0.01, 0.13, 0.005], [0.03, 0.24, 0.01], [0.085, 0.3, 0.02], [0.14, 0.29, 0.03]].map((p) => new THREE.Vector3(...p)));
    own.add(new THREE.TubeGeometry(curve, 24, 0.003, 6, false), M.stem);
    for (let i = 0; i < 5; i++) {
      const p = curve.getPoint(0.5 + i * 0.12);
      const side = i % 2 ? 1 : -1;
      const centre = at(p.x, p.y - 0.004, p.z + side * 0.016, 0.3, side * 0.8, 0);
      for (let k = 0; k < 5; k++) {
        const a = k * Math.PI * 2 / 5;
        own.add(new THREE.SphereGeometry(1, 8, 6), M.petal, inside(centre, Math.cos(a) * 0.013, Math.sin(a) * 0.013, 0, 0, 0, a, 0.015, 0.009, 0.003));
      }
      own.add(new THREE.SphereGeometry(0.004, 8, 6), M.blossom, inside(centre, 0, 0, 0.003));
    }
  });
}

// A thin board with rounded corners that can be bent: `w` along x, `h` along y, `d` thick along z.
// (RoundedBoxGeometry has no points across its flat faces, so there is nothing in it to bend.)
// `corner` rounds its outline, `r` its edges, `puff` swells its front, `seam` presses a stitched
// line across the front at that height, and `bend(x, y)` says how far each point moves along z.
function board(w, h, d, { r = 0.007, corner = 0.04, puff = 0, seam = null, across = 18, down = 8, bend = null }) {
  const places = (length, parts, extra = []) => {
    const edge = length / 2, flat = edge - r, list = [-edge, -edge + r * 0.4, edge - r * 0.4, edge, ...extra];
    for (let i = 0; i <= parts; i++) list.push(-flat + 2 * flat * i / parts);
    return list.sort((a, b) => a - b);
  };
  const xs = places(w, across), ys = places(h, down, seam === null ? [] : [-0.012, -0.005, 0, 0.005, 0.012].map((s) => seam + s)), zs = places(d, 1);
  const g = new THREE.BoxGeometry(1, 1, 1, xs.length - 1, ys.length - 1, zs.length - 1);
  const pos = g.attributes.position, p = new THREE.Vector3(), core = new THREE.Vector3();
  const nearest = (list, share) => list[Math.round((share + 0.5) * (list.length - 1))];
  for (let i = 0; i < pos.count; i++) {
    p.set(nearest(xs, pos.getX(i)), nearest(ys, pos.getY(i)), nearest(zs, pos.getZ(i)));
    const front = p.z > 0, fx = 1 - Math.pow(2 * p.x / w, 2), fy = 1 - Math.pow(2 * p.y / h, 2);
    // Round the edges: keep each point within `r` of a box that much smaller.
    core.set(THREE.MathUtils.clamp(p.x, r - w / 2, w / 2 - r), THREE.MathUtils.clamp(p.y, r - h / 2, h / 2 - r), THREE.MathUtils.clamp(p.z, r - d / 2, d / 2 - r));
    p.sub(core);
    if (p.lengthSq() > 0) p.setLength(r);
    p.add(core);
    if (front && puff) p.z += puff * Math.sqrt(Math.max(0, fx * fy));
    if (front && seam !== null) p.z -= 0.008 * Math.exp(-Math.pow((p.y - seam) / 0.005, 2));
    // Round the outline: each square corner is drawn in to a quarter circle.
    const ox = Math.abs(p.x) - (w / 2 - corner), oy = Math.abs(p.y) - (h / 2 - corner);
    if (ox > 0 && oy > 0) {
      const k = Math.max(ox, oy) / Math.hypot(ox, oy);
      p.x = Math.sign(p.x) * (w / 2 - corner + ox * k); p.y = Math.sign(p.y) * (h / 2 - corner + oy * k);
    }
    pos.setXYZ(i, p.x, p.y, p.z + (bend ? bend(p.x, p.y) : 0));
  }
  return g.toNonIndexed();
}

// The mid-century desk chair: dark green leather pads in a bent walnut shell, slim walnut arms
// that grow out of the shell and stand on a chrome hoop, and a four-star chrome base. Its back
// stays low so the monitor is never hidden. Faces local +z.
function buildDeskChair(kit, M, ao, x, z, yaw) {
  const base = at(x, 0, z, 0, yaw, 0);
  const P = (...a) => inside(base, ...a);
  const wood = (g) => smoothSkin(g, 1.2, 0.6), leather = (g) => smoothSkin(g, 0.6);
  // The base: four arms sloping down to small black feet, from a hub on the column.
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    kit.add(rbox(0.3, 0.02, 0.034, 0.009, 3), M.chairChrome, P(Math.sin(a) * 0.16, 0.069, Math.cos(a) * 0.16, 0, a - Math.PI / 2, -0.14));
    kit.add(new THREE.CylinderGeometry(0.015, 0.02, 0.042, 18), M.blackPlastic, P(Math.sin(a) * 0.29, 0.021, Math.cos(a) * 0.29));
    const foot = new THREE.Vector3(Math.sin(a) * 0.29, 0, Math.cos(a) * 0.29).applyMatrix4(base);
    ao.flat(foot.x, 0, foot.z, 0.05, 0.05, { r: 0.025, soft: 0.03, o: 0.5 });
  }
  kit.add(puck(0.036, 0.045, 0.008, 28), M.chairChrome, P(0, 0.066, 0));
  kit.add(new THREE.CylinderGeometry(0.021, 0.026, 0.33, 24), M.chairChrome, P(0, 0.245, 0));
  kit.add(new THREE.CylinderGeometry(0.095, 0.05, 0.022, 32), M.chairChrome, P(0, 0.404, 0));
  // The seat: a walnut pan that curves up at the sides and rolls over at the front, with a thick
  // leather cushion in it. (Both are made upright and laid down: their top is the seat's front.)
  const pan = (px, py) => 0.55 * px * px - 1.1 * Math.pow(Math.max(0, -py - 0.12), 2);
  const lay = (g) => g.rotateX(-Math.PI / 2);
  kit.add(lay(wood(board(0.53, 0.46, 0.018, { corner: 0.07, bend: pan }))), M.walnut, P(0, 0.425, 0.045));
  kit.add(lay(leather(board(0.49, 0.43, 0.075, { r: 0.026, corner: 0.06, puff: 0.012, seam: 0.03, bend: pan }))), M.greenLeather, P(0, 0.471, 0.05));
  // The back: two leather pads against one bent walnut shell, all wrapped round the sitter.
  const wrap = (px) => 0.95 * px * px;
  const tilt = -0.17;
  const back = P(0, 0.685, -0.245, tilt, 0, 0);
  kit.add(wood(board(0.54, 0.35, 0.016, { corner: 0.055, bend: wrap })), M.walnut, back);
  for (const y of [-0.08, 0.08]) {
    kit.add(leather(board(0.485, 0.148, 0.046, { r: 0.018, corner: 0.032, puff: 0.007, down: 6, bend: wrap })), M.greenLeather, inside(back, 0, y, 0.032));
  }
  // The chrome spine: up the shell's back from a bracket that runs out from under the seat.
  kit.add(rbox(0.055, 0.34, 0.012, 0.005, 2), M.chairChrome, inside(back, 0, -0.108, -0.0135));
  kit.add(rbox(0.055, 0.012, 0.232, 0.005, 2), M.chairChrome, P(0, 0.406, -0.103));
  // The arms: a chrome hoop under the pan and up each side, and a walnut rest from it back to
  // the edge of the shell.
  kit.add(new THREE.CylinderGeometry(0.008, 0.008, 0.572, 14).rotateZ(Math.PI / 2), M.chairChrome, P(0, 0.402, 0.085));
  for (const s of [-1, 1]) {
    kit.add(new THREE.CylinderGeometry(0.008, 0.008, 0.232, 14), M.chairChrome, P(s * 0.286, 0.518, 0.085));
    kit.add(new THREE.SphereGeometry(0.0085, 14, 10), M.chairChrome, P(s * 0.286, 0.402, 0.085));
    kit.add(rbox(0.045, 0.02, 0.33, 0.009, 3), M.walnut, P(s * 0.28, 0.638, -0.022, 0.04, 0, 0));
  }
  ao.flat(x, 0, z, 0.5, 0.5, { turn: yaw, r: 0.24, soft: 0.22, o: 0.3 });
}

// ---------------------------------------------------------------------------------------------
// The desk and what is on it
// ---------------------------------------------------------------------------------------------

// A white top with a plywood edge on a black two-leg frame.
function buildDesk(kit, M, ao) {
  const { cx, cz, w, d, top } = DESK;
  kit.add(uvWorld(rbox(w, 0.024, d, 0.003, 2), 1.2, 0.6, 0, 0.2, 0.4), M.ply, at(cx, top - 0.02, cz));
  kit.add(rbox(w + 0.001, 0.009, d + 0.001, 0.003, 2), M.laminate, at(cx, top - 0.0045, cz));
  const legX = w / 2 - 0.16, colH = top - 0.032 - 0.03;
  for (const s of [-1, 1]) {
    const x = cx + s * legX;
    kit.add(rbox(0.07, 0.03, d - 0.06, 0.008, 2), M.blackMetal, at(x, 0.015, cz));
    kit.add(rbox(0.075, colH, 0.05, 0.008, 2), M.blackMetal, at(x, 0.03 + colH / 2, cz));
    kit.add(rbox(0.05, 0.03, d - 0.12, 0.006, 2), M.blackMetal, at(x, top - 0.047, cz));
    ao.flat(x, 0, cz, 0.07, d - 0.06, { r: 0.01, soft: 0.04, o: 0.5 });
  }
  kit.add(rbox(legX * 2, 0.04, 0.03, 0.006, 2), M.blackMetal, at(cx, top - 0.06, cz - 0.1));
  ao.flat(cx, 0, cz, w - 0.1, d - 0.1, { r: 0.1, soft: 0.3, o: 0.38 });
  ao.back(cx, top / 2, 0, w, top, { r: 0.05, soft: 0.2, o: 0.2 });
  ao.side(ROOM.left, top / 2, cz, d, top, { r: 0.05, soft: 0.2, o: 0.2 });
}

// Paper notes stuck to the monitor's rim. `x` and `y` are the middle of the note from the middle
// of the panel, in metres. `size` is its side (0.062 if left
// out). Each hangs off the edge, so none covers the picture.
// The lines are placeholders: change them here.
const STICKY_NOTES = [
  { x: -0.285, y: -0.253, turn: 0.07, paper: '#ffe06a', lines: ['call the', 'record', 'shop'] },
  { x: 0.232, y: -0.252, turn: -0.12, paper: '#ffb59c', lines: ['water', 'the ferns!'] },
  { x: 0.411, y: 0.118, turn: 0.17, size: 0.05, paper: '#cfe3b4', lines: ['film to', 'the lab', 'friday'] },
];

function buildStickyNotes(kit, M, head) {
  const CELL = 256;
  const canvas = makeCanvas(CELL * STICKY_NOTES.length, CELL);
  const ctx = canvas.getContext('2d');
  STICKY_NOTES.forEach((note, i) => {
    const left = i * CELL;
    ctx.fillStyle = note.paper;
    ctx.fillRect(left, 0, CELL, CELL);
    const shade = ctx.createLinearGradient(0, 0, 0, CELL);   // the glued strip, then the curl
    shade.addColorStop(0, 'rgba(60,40,10,0.14)');
    shade.addColorStop(0.2, 'rgba(60,40,10,0)');
    shade.addColorStop(1, 'rgba(255,255,255,0.18)');
    ctx.fillStyle = shade;
    ctx.fillRect(left, 0, CELL, CELL);
    ctx.fillStyle = '#2c2a33';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold 52px ${HAND}`;
    const step = 62, first = CELL / 2 + 8 - step * (note.lines.length - 1) / 2;
    note.lines.forEach((line, n) => ctx.fillText(line, left + CELL / 2, first + n * step, CELL - 28));
  });
  // They hang in the panel's shade, so they carry a little light of their own (see lightPresets).
  const map = toTexture(canvas);
  const paper = M.stickyNotes = M.make('sticky-notes', { map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0, roughness: 0.95, side: THREE.DoubleSide });
  STICKY_NOTES.forEach((note, i) => {
    const SIZE = note.size || 0.062, sheet = new THREE.PlaneGeometry(SIZE, SIZE, 1, 8);
    const { position, uv } = sheet.attributes;
    for (let k = 0; k < position.count; k++) {
      const down = 0.5 - position.getY(k) / SIZE;             // 0 at the glue, 1 at the free edge
      position.setZ(k, 0.009 * down * down);
      uv.setX(k, (i + uv.getX(k)) / STICKY_NOTES.length);
    }
    sheet.computeVertexNormals();
    kit.add(sheet, paper, inside(head, note.x, note.y, 0.0168, 0, 0, note.turn));
  });
}

// The monitor: a large thin black panel on a silver foot. Returns where the screen is, for
// the light it gives off, for laying links over it and for the pointer that moves on it.
function buildMonitor(kit, M, ao, content, picture, x, y, z, yaw) {
  const base = at(x, y, z, 0, yaw, 0);
  kit.add(slab(0.3, 0.2, 0.01, 0.02, 0.003), M.aluminium, inside(base, 0, 0.005, -0.02));
  kit.add(rbox(0.07, 0.25, 0.016, 0.006, 2), M.aluminium, inside(base, 0, 0.13, -0.07, -0.12, 0, 0));
  const head = inside(base, 0, 0.362, -0.03, -0.05, 0, 0); // leans back a little
  const SW = 0.76, SH = SW * 0.5625, HD = 0.03;
  kit.add(rbox(SW + 0.022, SH + 0.026, HD, 0.008, 3), M.blackPlastic, head);
  const desktop = picture('wallpaper', SW, SH, { over: (ctx, W, H) => paintDesktop(ctx, W, H, content.screen), anisotropy: 16, size: 2048 });
  const screenMaterial = M.make('screen', {
    color: '#050506', roughness: 0.32, emissive: '#ffffff', emissiveMap: desktop, emissiveIntensity: 1,
  });
  screenMaterial.userData.castShadow = false;
  buildStickyNotes(kit, M, head);
  // The webcam clipped to the top edge: what the Camera on this computer looks through. A small
  // black body with a clip down the back, a glass lens in a metal ring and a green light beside it.
  const camY = (SH + 0.026) / 2 + 0.013, camZ = 0.004;
  kit.add(rbox(0.088, 0.03, 0.032, 0.013, 4), M.blackPlastic, inside(head, 0, camY, camZ));
  kit.add(rbox(0.036, 0.04, 0.006, 0.002, 2), M.blackPlastic, inside(head, 0, camY - 0.03, -HD / 2 - 0.0035));
  const faceZ = camZ + 0.016, disc = (r, d) => new THREE.CylinderGeometry(r, r, d, 28).rotateX(Math.PI / 2);
  kit.add(disc(0.0115, 0.003), M.aluminium, inside(head, 0, camY, faceZ));
  kit.add(disc(0.0092, 0.0036), M.make('webcam-lens', { color: '#07080c', roughness: 0.08, metalness: 0.6 }), inside(head, 0, camY, faceZ + 0.0002));
  kit.add(disc(0.0034, 0.004), M.make('webcam-glass', { color: '#2a3a66', roughness: 0.05, metalness: 0.9 }), inside(head, 0, camY, faceZ + 0.0003));
  const camLight = M.make('webcam-light', { color: '#0c2a12', roughness: 0.4, emissive: '#56e07a', emissiveIntensity: 1.4 });
  camLight.userData.castShadow = false;
  kit.add(new THREE.SphereGeometry(0.0022, 10, 8), camLight, inside(head, 0.03, camY, faceZ - 0.0006));
  kit.add(new THREE.PlaneGeometry(SW, SH), screenMaterial, inside(head, 0, 0.003, HD / 2 + 0.0011));
  ao.flat(x, y, z - 0.02, 0.3, 0.2, { turn: yaw, r: 0.02, soft: 0.03, o: 0.5 });
  ao.flat(x, y, z - 0.03, 0.62, 0.1, { turn: yaw, r: 0.05, soft: 0.12, o: 0.2 });

  const centre = new THREE.Vector3(0, 0.003, HD / 2 + 0.004).applyMatrix4(head);
  const normal = new THREE.Vector3(0, 0, 1).transformDirection(head);
  const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([sx, sy]) =>
    new THREE.Vector3(sx * SW / 2, 0.003 + sy * SH / 2, HD / 2 + 0.0011).applyMatrix4(head).toArray());
  return { material: screenMaterial, centre, normal, width: SW, height: SH, corners, matrix: head };
}

// The pointer arrow that moves on the monitor when the visitor's mouse is over it. `screen`
// is what buildMonitor returned. Returns place(u, v), with (0, 0) the screen's top left corner
// and (1, 1) its bottom right, and hide().
function buildScreenPointer(parent, screen) {
  const size = 0.03;
  const geometry = new THREE.PlaneGeometry(size, size);
  geometry.translate(size * (0.5 - 6 / 96), -size * (0.5 - 5 / 96), 0); // the arrow's point is the origin
  const material = new THREE.MeshBasicMaterial({ name: 'screen-pointer', map: drawPointerArrow(), transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'screen-pointer';
  mesh.renderOrder = 3;
  mesh.visible = false;
  mesh.quaternion.setFromRotationMatrix(screen.matrix);
  parent.add(mesh);
  const [tl, tr, , bl] = screen.corners.map((c) => new THREE.Vector3(...c));
  return {
    mesh,
    place(u, v) {
      u = Math.min(0.985, Math.max(0, u)); v = Math.min(0.97, Math.max(0, v));
      mesh.position.copy(tl).addScaledVector(tr.clone().sub(tl), u).addScaledVector(bl.clone().sub(tl), v).addScaledVector(screen.normal, 0.0012);
      mesh.visible = true;
    },
    hide() { mesh.visible = false; mesh.scale.setScalar(1); },
    // The arrow dips a little about its own point while the button is down.
    press(down) { mesh.scale.setScalar(down ? 0.86 : 1); },
  };
}

// A laptop, open, on a folding stand. Returns its screen material so the light presets can dim it.
function buildLaptop(kit, M, ao, x, y, z, yaw) {
  const base = at(x, y, z, 0, yaw, 0);
  const W = 0.31, D = 0.215, tilt = 0.3;
  // The stand: two rails that rise towards the back.
  for (const s of [-1, 1]) {
    kit.add(rbox(0.018, 0.012, D + 0.02, 0.004, 2), M.blackMetal, inside(base, s * 0.1, 0.006, 0));
    kit.add(rbox(0.018, 0.012, D + 0.03, 0.004, 2), M.blackMetal, inside(base, s * 0.1, 0.04, 0, tilt, 0, 0));
    kit.add(rbox(0.016, 0.07, 0.014, 0.004, 2), M.blackMetal, inside(base, s * 0.1, 0.04, -D / 2 + 0.02));
  }
  const deck = inside(base, 0, 0.056, 0.004, tilt, 0, 0);
  kit.add(slab(W, D, 0.012, 0.012, 0.003), M.graphite, deck);
  kit.add(new THREE.PlaneGeometry(W - 0.05, D * 0.5), M.darkKey, inside(deck, 0, 0.0065, -0.03, -Math.PI / 2, 0, 0));
  const lid = inside(deck, 0, 0.006, -D / 2, -1.2 + Math.PI / 2, 0, 0); // hinge at the back edge
  kit.add(slab(W, D, 0.007, 0.012, 0.002), M.graphite, inside(lid, 0, 0, -D / 2, 0, 0, 0));
  const screen = M.make('laptop-screen', { color: '#050506', roughness: 0.4, emissive: '#ffffff', emissiveMap: drawLaptopScreen(), emissiveIntensity: 0.5 });
  screen.userData.castShadow = false;
  kit.add(new THREE.PlaneGeometry(W - 0.022, D - 0.024), screen, inside(lid, 0, 0.0038, -D / 2, -Math.PI / 2, 0, 0));
  ao.flat(x, y, z, 0.24, D + 0.02, { turn: yaw, r: 0.01, soft: 0.05, o: 0.4 });
  return { material: screen };
}

// A black jointed lamp clamped to the back of the desk, aimed at (aimX, aimZ) on the top.
// Returns where the bulb is and what it points at, for the light.
function buildArmLamp(kit, M, ao, bx, by, bz, aimX, aimZ) {
  const h = new THREE.Vector2(aimX - bx, aimZ - bz).normalize();
  const up = (p, along, rise) => [p[0] + h.x * along, p[1] + rise, p[2] + h.y * along];
  const P0 = [bx, by + 0.035, bz];
  const P1 = up(P0, -0.05, 0.3);
  const P2 = up(P1, 0.3, 0.14);
  const axis = new THREE.Vector3(h.x * 0.35, -0.94, h.y * 0.35).normalize(); // the way the shade points

  kit.add(puck(0.075, 0.02, 0.007, 48), M.lampBlack, at(bx, by, bz));
  for (const [a, b] of [[P0, P1], [P1, P2]]) {
    const span = between(a, b);
    // Two thin rods side by side, like a drafting lamp.
    for (const s of [-1, 1]) kit.add(new THREE.CylinderGeometry(0.0038, 0.0038, span.length, 10), M.lampBlack, span.matrix.clone().multiply(at(s * 0.009, 0, 0)));
  }
  for (const p of [P0, P1, P2]) kit.add(new THREE.SphereGeometry(0.013, 24, 16), M.lampBlack, at(...p));

  // The shade: a small round dome, black outside and pale inside. Turned on a lathe with many
  // steps so its outline stays smooth in a close-up.
  const neck = new THREE.Vector3(...P2);
  const opening = neck.clone().addScaledVector(axis, 0.11);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().negate());
  const head = new THREE.Matrix4().compose(opening, q, new THREE.Vector3(1, 1, 1));
  const shell = [];
  for (let i = 0; i <= 28; i++) { const a = (i / 28) * Math.PI / 2; shell.push([0.07 * Math.cos(a) + 0.002, 0.004 + 0.082 * Math.sin(a)]); }
  shell.push([0.02, 0.092], [0.02, 0.112], [0, 0.114]);
  kit.add(lathe([[0.07, 0], [0.0735, 0.001], [0.0735, 0.005], ...shell], 72), M.lampBlack, head);
  kit.add(lathe(shell.slice(0, 26).map(([r, yy]) => [r - 0.0022, yy]), 72), M.lampInner, head);
  const bulb = opening.clone().addScaledVector(axis, -0.035);
  kit.add(new THREE.SphereGeometry(0.022, 24, 16), M.bulb, at(bulb.x, bulb.y, bulb.z));
  ao.flat(bx, by, bz, 0.15, 0.15, { r: 0.075, soft: 0.03, o: 0.5 });

  const reach = (bulb.y - by) / -axis.y;
  const aim = bulb.clone().addScaledVector(axis, reach);
  return { bulb, aim, axis };
}

// One keycap, one key unit wide, standing on y = 0: a short straight skirt, sides that lean in
// to a smaller top, and a shallow dish. Wide keys are this shape stretched along x, so the lean
// of the two ends is left out of the shape and put back by the key material's shader (see
// keycapMaterial), where the stretch is known: `aTaper` says how far each point moves in.
const KEYCAP = { half: 0.0087, height: 0.0096, inset: 0.0027 };
function keycapGeometry() {
  const { half, height, inset } = KEYCAP;
  const ring = [], corner = 0.0019, N = 3;
  for (let c = 0; c < 4; c++) {
    const cx = (c === 0 || c === 3 ? 1 : -1) * (half - corner), cz = (c < 2 ? 1 : -1) * (half - corner);
    for (let k = 0; k <= N; k++) {
      const a = c * Math.PI / 2 + (k / N) * Math.PI / 2;
      ring.push([cx + Math.cos(a) * corner, cz + Math.sin(a) * corner]);
    }
  }
  const n = ring.length, positions = [], taper = [], index = [];
  const levels = [[0, 0], [0.0024, 0], [height, 1]]; // [height, how far in the sides have come]
  for (const [y, t] of levels) for (const [x, z] of ring) {
    positions.push(x - t * inset * x / half, y, z * (1 - t * inset / half));
    taper.push(t * x / half);
  }
  positions.push(0, height - 0.0008, 0); taper.push(0); // the middle of the dish
  const top = levels.length * n;
  for (let l = 0; l < levels.length - 1; l++) for (let i = 0; i < n; i++) {
    const a = l * n + i, b = l * n + (i + 1) % n, c = a + n, d = b + n;
    index.push(a, c, b, b, c, d);
  }
  for (let i = 0; i < n; i++) index.push(top, 2 * n + (i + 1) % n, 2 * n + i);
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('aTaper', new THREE.Float32BufferAttribute(taper, 1));
  g.setIndex(index);
  g = crease(g, 0.5);
  // The normals were worked out with the lean in; now take the lean along x back out.
  const pos = g.attributes.position, tap = g.attributes.aTaper;
  for (let i = 0; i < pos.count; i++) pos.setX(i, pos.getX(i) + tap.getX(i) * inset);
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
  return g;
}

// The keycaps' material: white, so each key shows its own colour, and it leans the ends of
// every key in by the same real distance however long the key is.
function keycapMaterial(M) {
  const material = M.make('keycap', { color: '#ffffff', roughness: 0.58 }, THREE.MeshStandardMaterial, (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aTaper;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          transformed.x -= aTaper * ${KEYCAP.inset.toFixed(5)} / length( instanceMatrix[ 0 ].xyz );
        #endif`);
  });
  material.userData.castShadow = false; // keys are too small to throw a shadow anyone sees
  return material;
}

// A mechanical keyboard: a chunky cream case, a dark plate, and tall sculpted keycaps with
// gaps between them, in cream and slate with three accent keys. The case goes in the kit;
// every key is one instance of one mesh, which is returned for the caller to add.
function buildKeyboard(kit, M, ao, x, y, z, yaw) {
  const base = at(x, y, z, 0, yaw, 0);
  const pitch = 0.019, units = 14.5, W = units * pitch + 0.022, D = 5 * pitch + 0.02, caseH = 0.021;
  const deck = inside(base, 0, 0.004, 0, 0.075, 0, 0); // the back edge sits higher
  kit.add(slab(W, D, caseH, 0.012, 0.004), M.keyCase, inside(deck, 0, caseH / 2, 0));
  kit.add(slab(W - 0.014, D - 0.014, 0.003, 0.006, 0.001), M.keyPlate, inside(deck, 0, caseH + 0.0006, 0));
  for (const sx of [-1, 1]) kit.add(rbox(0.05, 0.008, 0.012, 0.003, 1), M.rubber, inside(base, sx * (W / 2 - 0.05), 0.004, -D / 2 + 0.014));
  // Rows from the back to the front; widths in key units.
  const rows = [
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5],
    [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1.75, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.75],
    [2.25, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.25],
    [1.25, 1.25, 1.25, 6.25, 1.25, 1.25, 1, 1],
  ];
  // The sculpted profile: back rows stand a little taller and lean towards the hands.
  const lean = [0.11, 0.055, 0, -0.045, -0.085], lift = [0.0013, 0.0005, 0, 0.0002, 0.0009];
  const alpha = new THREE.Color('#e9e3d4'), modifier = new THREE.Color('#5b666c'), rust = new THREE.Color(PALETTE.rust), mustard = new THREE.Color(PALETTE.mustard);
  const count = rows.reduce((sum, row) => sum + row.length, 0);
  const keys = new THREE.InstancedMesh(keycapGeometry(), keycapMaterial(M), count);
  keys.name = 'keyboard-keys';
  keys.castShadow = false;
  keys.receiveShadow = true;
  const base1u = pitch - KEYCAP.half * 2; // the gap between two caps
  let k = 0;
  rows.forEach((row, r) => {
    let u = -units / 2;
    row.forEach((wide, i) => {
      const stretch = (wide * pitch - base1u) / (KEYCAP.half * 2);
      keys.setMatrixAt(k, inside(deck, (u + wide / 2) * pitch, caseH + 0.0018 + lift[r], (r - 2) * pitch, lean[r], 0, 0, stretch, 1, 1));
      const accent = (r === 0 && i === 0) || (r === 4 && i === row.length - 1) ? rust : (r === 2 && i === row.length - 1 ? mustard : null);
      keys.setColorAt(k, accent || (wide > 1 && wide < 6 ? modifier : alpha));
      u += wide;
      k++;
    });
  });
  keys.instanceMatrix.needsUpdate = true;
  keys.instanceColor.needsUpdate = true;
  ao.flat(x, y, z, W, D, { turn: yaw, r: 0.012, soft: 0.022, o: 0.55 });
  return keys;
}

// A mouse on a navy mat: a low rounded body, higher at the back.
function buildMouse(kit, M, ao, x, y, z, yaw) {
  kit.add(slab(0.24, 0.2, 0.003, 0.012, 0.001), M.cover, at(x, y + 0.0015, z, 0, yaw * 0.3, 0));
  const base = at(x, y + 0.003, z, 0, yaw, 0);
  const W = 0.062, L = 0.108, H = 0.034;
  const body = new THREE.SphereGeometry(1, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2);
  const pos = body.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
    const plan = Math.pow(Math.max(1e-6, Math.hypot(px, pz)), 0.25);
    pos.setXYZ(i, px * plan * W / 2, py * (0.82 + 0.18 * pz) * H, pz * plan * L / 2);
  }
  body.computeVertexNormals();
  kit.add(body, M.graphite, base);
  kit.add(new THREE.CylinderGeometry(0.006, 0.006, 0.0056, 20).rotateZ(Math.PI / 2), M.darkKeyAlt, inside(base, 0, H * 0.6, -L * 0.2));
  ao.flat(x, y, z, 0.24, 0.2, { turn: yaw * 0.3, r: 0.012, soft: 0.02, o: 0.4 });
  ao.flat(x, y + 0.003, z, W, L, { turn: yaw, r: 0.028, soft: 0.02, o: 0.5 });
}

// The green cutting mat the keyboard sits on.
function buildCuttingMat(kit, M, ao, x, y, z, yaw) {
  const w = 0.46, d = 0.3;
  kit.add(slab(w, d, 0.003, 0.006, 0.001), M.glazeGreen, at(x, y + 0.0015, z, 0, yaw, 0));
  kit.add(new THREE.PlaneGeometry(w - 0.004, d - 0.004).rotateX(-Math.PI / 2), M.cuttingMat, at(x, y + 0.0032, z, 0, yaw, 0));
  ao.flat(x, y, z, w, d, { turn: yaw, r: 0.006, soft: 0.018, o: 0.45 });
}

// ---------------------------------------------------------------------------------------------
// Books and records: one instanced set for the whole room
// ---------------------------------------------------------------------------------------------

// Collects every book and record in the room; each is one instance of the same two shapes
// (cover, page block) with its own colour and its own spine picked from the spine picture.
// Rows are laid out in a `frame`: a placement whose x runs along the shelf, y is up and z
// points out towards whoever is looking at the spines. Call finish() once at the end.
function createBooks(M, ao) {
  const rand = makeRandom(2024);
  const books = []; // { matrix, color, cell }
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const scratch = new THREE.Color(), corner = new THREE.Vector3();
  // Spine designs are dealt in a shuffled order, so neighbours never share a design or a title.
  const order = Array.from({ length: SPINES.cols - 1 }, (_, i) => i); // the last design is kept for the photobooks
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  let dealt = 0, lastColor = null;
  const pickColor = (list) => { let c = pick(list); if (c === lastColor) c = pick(list); lastColor = c; return c; };
  const yawOf = (frame) => Math.atan2(frame.elements[8], frame.elements[10]);
  // A contact shadow on a shelf, given in the row's own coordinates.
  const shade = (frame, x, y, z, w, d, opts) => {
    corner.set(x, y, z).applyMatrix4(frame);
    ao.flat(corner.x, corner.y, corner.z, w, d, Object.assign({ turn: yawOf(frame) }, opts));
  };

  function addBook(matrix, t, h, d, color) {
    scratch.set(color);
    const pale = scratch.getHSL({}).l > 0.6;
    const col = order[dealt++ % order.length];
    books.push({ matrix: matrix.clone().multiply(new THREE.Matrix4().makeScale(t, h, d)), color, cell: [col, pale ? 0 : 1] }); // picture row 0 (light ink) is the upper half, which is v row 1
  }

  // A run of upright books from x to xEnd, standing on height y, spines at `front`.
  // Returns where it stopped.
  function run(frame, x, xEnd, y, { palette = 'warm', hMin = 0.19, hMax = 0.26, tMin = 0.016, tMax = 0.042, dMin = 0.13, dVar = 0.05, front = 0.29 } = {}) {
    const startX = x;
    let h = hMin + rand() * (hMax - hMin);
    while (true) {
      // Heights drift rather than jump.
      h = Math.min(hMax, Math.max(hMin, h + (rand() - 0.5) * (hMax - hMin) * 0.7));
      const t = tMin + Math.pow(rand(), 1.6) * (tMax - tMin);
      if (x + t > xEnd) break;
      const d = dMin + rand() * dVar + (h - hMin) * 0.25;
      const color = pickColor(rand() < 0.78 ? COVER_COLOURS[palette] : COVER_COLOURS.earth);
      addBook(inside(frame, x + t / 2, y + h / 2, front + (rand() - 0.5) * 0.012 - d / 2), t, h, d, color);
      x += t + 0.0007;
    }
    shade(frame, (startX + x) / 2, y, front - 0.08, x - startX, 0.16, { r: 0.004, soft: 0.022, o: 0.5 });
    return x;
  }

  // A pile of books lying flat, spines to the front. Returns the height of its top.
  function pile(frame, xc, y, count, { palette = 'earth', len = 0.27, yawRange = 0.12, front = 0.29 } = {}) {
    let top = y, l = len;
    for (let i = 0; i < count; i++) {
      const t = 0.022 + rand() * 0.022;
      const d = 0.19 + rand() * 0.03 - i * 0.004;
      const yaw = (rand() - 0.5) * yawRange;
      addBook(inside(frame, xc + (rand() - 0.5) * 0.012, top + t / 2, front - 0.012 - d / 2 + (rand() - 0.5) * 0.008, 0, yaw, Math.PI / 2), t, l, d, pickColor(COVER_COLOURS[palette]));
      top += t + 0.0005;
      l -= 0.008 + rand() * 0.02;
    }
    shade(frame, xc, y, front - 0.11, len, 0.2, { r: 0.006, soft: 0.025, o: 0.5 });
    return top;
  }

  // A row of records: thin square sleeves standing like books.
  const records = (frame, x, xEnd, y, front, size = 0.312) =>
    run(frame, x, xEnd, y, { palette: 'earth', hMin: size, hMax: size + 0.004, tMin: 0.0032, tMax: 0.0062, dMin: size, dVar: 0.002, front });

  // Makes the two instanced meshes and adds them to `group`.
  function finish(group) {
    const coverGeometry = bookCoverGeometry();
    const cells = new Float32Array(books.length * 2);
    books.forEach((book, i) => { cells[i * 2] = book.cell[0]; cells[i * 2 + 1] = book.cell[1]; });
    coverGeometry.setAttribute('aSpine', new THREE.InstancedBufferAttribute(cells, 2));
    // The spine picture is laid over the book's own colour instead of multiplying it.
    const coverMaterial = M.make('book-covers', { map: drawSpines(), roughness: 0.86 }, THREE.MeshStandardMaterial, (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aSpine;')
        .replace('#include <uv_vertex>', `#include <uv_vertex>
          vMapUv = ( uv + aSpine ) * vec2( ${(1 / SPINES.cols).toFixed(6)}, ${(1 / SPINES.rows).toFixed(6)} );`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <map_fragment>', '')
        .replace('#include <color_fragment>', `#include <color_fragment>
          #ifdef USE_MAP
            vec4 spineArt = texture2D( map, vMapUv );
            diffuseColor.rgb = diffuseColor.rgb * ( 1.0 - spineArt.a ) + spineArt.rgb;
          #endif`);
    });
    const covers = new THREE.InstancedMesh(coverGeometry, coverMaterial, books.length);
    const pages = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M.make('book-pages', { color: '#efe6d0', roughness: 0.95 }), books.length);
    const pageFit = new THREE.Matrix4().compose(new THREE.Vector3(0, 0, -0.012), new THREE.Quaternion(), new THREE.Vector3(0.86, 0.955, 0.945));
    const m = new THREE.Matrix4(), tint = new THREE.Color();
    books.forEach((book, i) => {
      covers.setMatrixAt(i, book.matrix);
      covers.setColorAt(i, tint.set(book.color));
      pages.setMatrixAt(i, m.copy(book.matrix).multiply(pageFit));
      pages.setColorAt(i, tint.setRGB(1, 1 - rand() * 0.05, 1 - rand() * 0.14));
    });
    for (const mesh of [covers, pages]) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      group.add(mesh);
    }
    covers.name = 'book-covers';
    pages.name = 'book-pages';
  }

  return { run, pile, records, finish };
}

// A book or a record sleeve standing face-out and leaning back: a thin board with a cover
// picture on its front. `frame` is as for the rows; (x, y, z) is the middle of its foot.
function addFaceOut(kit, M, ao, frame, x, y, z, w, h, cover, lean = 0.14, board = null) {
  const stand = inside(frame, x, y, z, -lean, 0, 0);
  kit.add(rbox(w, h, 0.012, 0.002, 1), board || M.kraft, inside(stand, 0, h / 2, -0.0062));
  addCoverArt(kit, M, inside(stand, 0, h / 2, 0.0003), w - 0.002, h - 0.002, cover);
}

// A picture in a frame. `tilt` leans it back (for standing on a shelf); 0 hangs it flat.
// (x, y, z) is the middle of the bottom edge at the back of the frame; `yaw` turns it to face
// along another wall (0 faces +z, -90 degrees faces -x).
// `art(w, h)` makes the picture for an opening of that size (see createPictures).
function addFrame(kit, M, ao, x, y, z, w, h, { art, frame, tilt = 0, mat = 0.03, bar = 0.018, yaw = 0, matOffset = 0, matte = M.trim, close = false }) {
  const base = at(x, y, z, -tilt, yaw, 0);
  const deep = 0.024;
  // One that is seen from close by has mitred corners, with the grain along each bar.
  if (close) for (let i = 0; i < 4; i++) {
    const long = (i % 2 ? h : w) / 2, out = (i % 2 ? w : h) / 2;
    const side = new THREE.Shape([[-long, out], [long, out], [long - bar, out - bar], [bar - long, out - bar]].map(([px, py]) => new THREE.Vector2(px, py)));
    kit.add(uvWorld(new THREE.ExtrudeGeometry(side, { depth: deep, bevelEnabled: false }), 1.2, 0.6, 0, i * 0.23, i * 0.31), frame, inside(base, 0, h / 2, 0).multiply(at(0, 0, 0, 0, 0, i * Math.PI / 2)));
  }
  else for (const s of [-1, 1]) {
    kit.add(uvWorld(rbox(bar, h, deep, 0.004), 1.2, 0.6, 1, s * 0.3, 0.4), frame, inside(base, s * (w - bar) / 2, h / 2, deep / 2));
    kit.add(uvWorld(rbox(w - bar * 2 + 0.002, bar, deep, 0.004), 1.2, 0.6, 0, 0.2, s * 0.3), frame, inside(base, 0, h / 2 + s * (h - bar) / 2, deep / 2));
  }
  kit.add(new THREE.BoxGeometry(w - bar, h - bar, 0.006), matte, inside(base, 0, h / 2, deep * 0.5));
  const aw = w - bar * 2 - mat * 2, ah = h - bar * 2 - mat * 2 - Math.abs(matOffset) * 2;
  const map = art(aw, ah);
  // (Seen from close by, a photo keeps more of its own colours in the evening's warm light.)
  const artMaterial = M.make('print', close ? { map, roughness: 0.9, color: '#c4c4c4', emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.2 } : { map, roughness: 0.9 });
  kit.add(new THREE.PlaneGeometry(aw, ah), artMaterial, inside(base, 0, h / 2 + matOffset, deep * 0.5 + 0.0035));
}

// ---------------------------------------------------------------------------------------------
// The white open shelf and what is on it
// ---------------------------------------------------------------------------------------------

function buildShelf(kit, M, ao) {
  const { x0, x1, depth, t, boards } = SHELF;
  const height = boards[boards.length - 1], post = 0.03;
  const cx = (x0 + x1) / 2, inner = x1 - x0 - post * 2;
  // Four square posts, and boards between them. There is no back: the wall shows through.
  for (const x of [x0 + post / 2, x1 - post / 2]) {
    for (const z of [post / 2 + 0.004, depth - post / 2]) kit.add(rbox(post, height + 0.012, post, 0.005, 2), M.white, at(x, (height + 0.012) / 2, z));
    ao.flat(x, 0, depth / 2, post, depth, { r: 0.008, soft: 0.05, o: 0.5 });
  }
  boards.forEach((top, i) => {
    kit.add(rbox(inner + 0.02, t, depth - 0.006, 0.005, 2), M.white, at(cx, top - t / 2, depth / 2));
    // On the wall: darker under each board, a little darker above it too.
    ao.back(cx, top - t, 0, inner, 0, { soft: 0.1, o: 0.3 });
    ao.back(cx, top, 0, inner, 0, { soft: 0.05, o: 0.18 });
    if (i < boards.length - 1) ao.flat(cx, top, 0, inner, 0, { soft: 0.1, o: 0.24 });
  });
  ao.back(cx, height / 2, 0, x1 - x0, height, { r: 0.02, soft: 0.2, o: 0.14 });
  ao.flat(cx, 0, depth / 2, x1 - x0, depth, { r: 0.01, soft: 0.1, o: 0.4 });
}

// A shallow bowl.
function addBowl(kit, M, ao, x, y, z, r, h, material) {
  kit.add(lathe([[0, 0], [r * 0.42, 0], [r * 0.5, 0.004], [r * 0.86, h * 0.6], [r, h], [r - 0.004, h], [r * 0.8, h * 0.6], [r * 0.42, 0.01], [0, 0.008]], 40), material, at(x, y, z));
  ao.flat(x, y, z, r * 1.2, r * 1.2, { r: r * 0.6, soft: 0.02, o: 0.5 });
}

// A twin-lens camera: a tall box with two lenses one above the other and a hood on top.
function buildTwinLens(kit, M, ao, x, y, z, yaw) {
  const P = (...a) => inside(at(x, y, z, 0, yaw, 0), ...a);
  const alongZ = (g) => g.rotateX(Math.PI / 2);
  kit.add(rbox(0.078, 0.006, 0.078, 0.002, 1), M.chrome, P(0, 0.003, 0));
  kit.add(uvWorld(rbox(0.075, 0.1, 0.075, 0.006, 2), 0.03, 0.03, 0), M.leatherette, P(0, 0.056, 0));
  kit.add(rbox(0.068, 0.03, 0.068, 0.004, 2), M.blackMetal, P(0, 0.121, 0));
  kit.add(rbox(0.058, 0.088, 0.012, 0.004, 2), M.blackMetal, P(0, 0.056, 0.042));
  for (const ly of [0.034, 0.078]) {
    kit.add(alongZ(new THREE.CylinderGeometry(0.018, 0.019, 0.016, 32)), M.chrome, P(0, ly, 0.054));
    kit.add(alongZ(new THREE.CylinderGeometry(0.013, 0.013, 0.004, 28)), M.lens, P(0, ly, 0.0625));
  }
  for (const s of [-1, 1]) kit.add(new THREE.CylinderGeometry(0.012, 0.012, 0.008, 20).rotateZ(Math.PI / 2), M.chrome, P(s * 0.041, 0.06 + s * 0.02, 0));
  ao.flat(x, y, z, 0.078, 0.078, { turn: yaw, r: 0.006, soft: 0.022, o: 0.55 });
}

// An instant camera: a chunky black box with a big lens, a flash bar and a coloured stripe.
function buildInstant(kit, M, ao, x, y, z, yaw) {
  const P = (...a) => inside(at(x, y, z, 0, yaw, 0), ...a);
  const alongZ = (g) => g.rotateX(Math.PI / 2);
  kit.add(rbox(0.118, 0.07, 0.13, 0.012, 3), M.blackPlastic, P(0, 0.035, 0));
  kit.add(rbox(0.118, 0.05, 0.06, 0.01, 3), M.blackPlastic, P(0, 0.09, 0.03, 0.25, 0, 0));
  kit.add(alongZ(new THREE.CylinderGeometry(0.027, 0.03, 0.02, 36)), M.blackMetal, P(0, 0.05, 0.072));
  kit.add(alongZ(new THREE.CylinderGeometry(0.019, 0.019, 0.004, 28)), M.lens, P(0, 0.05, 0.083));
  kit.add(rbox(0.1, 0.028, 0.02, 0.005, 2), M.frosted, P(0, 0.098, 0.062));
  kit.add(rbox(0.016, 0.03, 0.004, 0.001, 1), M.rainbow, P(0, 0.018, 0.066));
  ao.flat(x, y, z, 0.118, 0.13, { turn: yaw, r: 0.012, soft: 0.024, o: 0.55 });
}

// A single-lens reflex camera: a low body with a prism on top and a long lens.
function buildReflex(kit, M, ao, x, y, z, yaw) {
  const P = (...a) => inside(at(x, y, z, 0, yaw, 0), ...a);
  const alongZ = (g) => g.rotateX(Math.PI / 2);
  kit.add(slab(0.14, 0.05, 0.008, 0.012, 0.0018), M.chrome, P(0, 0.004, 0));
  kit.add(slab(0.139, 0.049, 0.052, 0.012, 0.0006), M.leatherette, P(0, 0.034, 0));
  kit.add(slab(0.14, 0.05, 0.016, 0.012, 0.0026), M.chrome, P(0, 0.068, 0));
  kit.add(rbox(0.05, 0.026, 0.042, 0.007, 2), M.chrome, P(0, 0.086, 0));
  kit.add(alongZ(new THREE.CylinderGeometry(0.034, 0.035, 0.006, 40)), M.chrome, P(0, 0.04, 0.028));
  kit.add(alongZ(new THREE.CylinderGeometry(0.031, 0.031, 0.05, 40)), M.blackMetal, P(0, 0.04, 0.055));
  kit.add(alongZ(knurled(0.0325, 0.014, 60, 0.0004)), M.blackMetal, P(0, 0.04, 0.06));
  kit.add(alongZ(new THREE.CylinderGeometry(0.03, 0.03, 0.004, 40)), M.chrome, P(0, 0.04, 0.082));
  kit.add(alongZ(new THREE.CylinderGeometry(0.024, 0.024, 0.003, 32)), M.lens, P(0, 0.04, 0.0845));
  kit.add(puck(0.011, 0.008, 0.0015, 24), M.chrome, P(0.048, 0.076, 0));
  kit.add(puck(0.009, 0.006, 0.0015, 24), M.chrome, P(-0.05, 0.076, 0));
  ao.flat(x, y, z + 0.02, 0.14, 0.1, { turn: yaw, r: 0.012, soft: 0.024, o: 0.55 });
}

// Binoculars, stood on their large lenses: two barrels, the prism housings with a hinge and a
// focusing wheel between them, and the eyepieces on top.
function buildBinoculars(kit, M, ao, x, y, z, yaw) {
  const P = (...a) => inside(at(x, y, z, 0, yaw, 0), ...a);
  for (const s of [-1, 1]) {
    kit.add(lathe([[0, 0], [0.027, 0], [0.0285, 0.003], [0.0285, 0.014], [0.0265, 0.017], [0.0255, 0.03], [0.02, 0.058], [0.0195, 0.072], [0, 0.072]], 40), M.blackPlastic, P(s * 0.041, 0, 0));
    kit.add(new THREE.CylinderGeometry(0.0289, 0.0289, 0.0022, 40), M.brass, P(s * 0.041, 0.0085, 0));
    kit.add(slab(0.054, 0.04, 0.046, 0.017, 0.004), M.strap, P(s * 0.036, 0.09, 0));
    kit.add(slab(0.055, 0.041, 0.004, 0.0172, 0.0012), M.blackMetal, P(s * 0.036, 0.1145, 0));
    kit.add(new THREE.CylinderGeometry(0.0125, 0.0145, 0.018, 32), M.blackMetal, P(s * 0.031, 0.125, 0));
    kit.add(new THREE.CylinderGeometry(0.0129, 0.0129, 0.0018, 32), M.brass, P(s * 0.031, 0.1345, 0));
    kit.add(lathe([[0, 0], [0.0155, 0], [0.0165, 0.003], [0.0165, 0.014], [0.0145, 0.016], [0.0115, 0.013], [0, 0.012]], 32), M.blackPlastic, P(s * 0.031, 0.1352, 0));
  }
  kit.add(new THREE.CylinderGeometry(0.0062, 0.0062, 0.075, 24), M.blackMetal, P(0, 0.093, 0.008));
  kit.add(knurled(0.0105, 0.014, 32), M.blackMetal, P(0, 0.126, 0.008));
  kit.add(rbox(0.05, 0.005, 0.014, 0.002, 2), M.blackMetal, P(0, 0.066, 0.004));
  ao.flat(x, y, z, 0.135, 0.055, { turn: yaw, r: 0.026, soft: 0.02, o: 0.55 });
}

// A Super 8 film camera: a narrow body, a lens out in front, an eyepiece behind and a grip
// underneath. Its lens points along local +z.
function buildSuper8(kit, M, ao, x, y, z, yaw) {
  const P = (...a) => inside(at(x, y, z, 0, yaw, 0), ...a);
  const alongZ = (g) => g.rotateX(Math.PI / 2);
  kit.add(rbox(0.04, 0.085, 0.05, 0.01, 2), M.blackPlastic, P(0, 0.042, -0.01, 0.16, 0, 0));
  kit.add(rbox(0.058, 0.1, 0.2, 0.012, 3), M.leatherette, P(0, 0.135, 0));
  kit.add(rbox(0.06, 0.02, 0.202, 0.006, 2), M.chrome, P(0, 0.178, 0));
  kit.add(alongZ(new THREE.CylinderGeometry(0.027, 0.027, 0.06, 36)), M.blackMetal, P(0, 0.135, 0.128));
  kit.add(alongZ(knurled(0.029, 0.016, 56, 0.0004)), M.chrome, P(0, 0.135, 0.122));
  kit.add(alongZ(new THREE.CylinderGeometry(0.021, 0.021, 0.003, 28)), M.lens, P(0, 0.135, 0.159));
  kit.add(alongZ(new THREE.CylinderGeometry(0.014, 0.017, 0.04, 24)), M.blackPlastic, P(0, 0.155, -0.118));
  kit.add(rbox(0.006, 0.03, 0.05, 0.002, 1), M.rainbow, P(0.031, 0.135, 0.02));
  ao.flat(x, y, z, 0.05, 0.07, { turn: yaw, r: 0.01, soft: 0.03, o: 0.5 });
  ao.flat(x, y, z, 0.07, 0.22, { turn: yaw, r: 0.02, soft: 0.07, o: 0.22 });
}

// A small round clock on a foot. Its hands are separate, so they can show the real time.
function buildClock(kit, M, ao, parent, x, y, z, yaw) {
  const r = 0.05, base = at(x, y, z, 0, yaw, 0);
  kit.add(rbox(0.07, 0.012, 0.04, 0.004, 2), M.brass, inside(base, 0, 0.006, 0));
  kit.add(new THREE.CylinderGeometry(r, r, 0.034, 48).rotateX(Math.PI / 2), M.redEnamel, inside(base, 0, r + 0.01, 0));
  const face = M.make('clock-face', { map: drawClockFace(), roughness: 0.7 });
  kit.add(new THREE.CircleGeometry(r - 0.005, 48), face, inside(base, 0, r + 0.01, 0.0174));
  ao.flat(x, y, z, 0.07, 0.04, { turn: yaw, r: 0.004, soft: 0.02, o: 0.5 });
  // The hands turn about the middle of the face.
  const hands = new THREE.Group();
  hands.name = 'clock-hands';
  hands.applyMatrix4(inside(base, 0, r + 0.01, 0.019));
  const hand = (length, width) => {
    const g = new THREE.BoxGeometry(width, length, 0.0012);
    g.translate(0, length / 2 - 0.004, 0);
    const mesh = new THREE.Mesh(g, M.blackPlastic);
    mesh.castShadow = false;
    hands.add(mesh);
    return mesh;
  };
  const hour = hand(0.024, 0.0045), minute = hand(0.036, 0.003);
  minute.position.z = 0.0014;
  parent.add(hands);
  return { hands, hour, minute };
}

// ---------------------------------------------------------------------------------------------
// Leaves
// ---------------------------------------------------------------------------------------------

// The pothos leaf: a flat heart one unit long and about one unit wide, its stem end at the
// origin and its tip at +y, folded a little along the midrib and drooping to the tip.
function heartLeafGeometry(fold = 0.18, droop = 0.2) {
  const pts = [];
  for (let i = 0; i < 60; i++) {
    const t = (i / 60) * Math.PI * 2;
    pts.push(new THREE.Vector2(16 * Math.pow(Math.sin(t), 3) / 32,
      (5 - (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))) / 22));
  }
  const g = new THREE.ShapeGeometry(new THREE.Shape(pts));
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, fold * Math.abs(pos.getX(i)) - droop * pos.getY(i) * pos.getY(i));
  g.computeVertexNormals();
  return g;
}

// A sheet of points bent into a leaf: `shape(u, v)` gives [x, y, z] for u across (-1..1) and
// v along (0 at the stem, 1 at the tip); `uvOf(u, v, x, y)` gives the texture coordinate.
function leafSheet(rows, cols, shape, uvOf) {
  const positions = [], uvs = [], index = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const u = i / cols * 2 - 1, v = j / rows;
    const [x, y, z] = shape(u, v);
    positions.push(x, y, z);
    uvs.push(...uvOf(u, v, x, y));
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = j * (cols + 1) + i, b = a + cols + 1;
    index.push(a, a + 1, b + 1, a, b + 1, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// The monstera's leaf: a plain curved sheet over LEAF_BOX. Its outline, splits and holes are
// cut by the leaf's picture (see drawMonsteraLeaf), so the edge is as smooth as the picture.
// The sheet folds a little along the midrib, its lobes curl down, and it droops to the tip.
function monsteraLeafGeometry(fold = 0.16, droop = 0.14) {
  const { x0, x1, y0, y1 } = LEAF_BOX;
  return leafSheet(22, 18, (u, v) => {
    const x = (x0 + x1) / 2 + u * (x1 - x0) / 2, y = y0 + v * (y1 - y0);
    const a = Math.abs(x);
    return [x, y, fold * a - 0.55 * a * a * a - droop * y * Math.abs(y) + 0.018 * Math.sin(y * 9) * a * 2];
  }, (u, v) => [(u + 1) / 2, v]);
}

// The fiddle leaf fig's leaf: narrow at the stem, a waist, widest two thirds of the way up and
// blunt at the tip, like a fiddle. Leathery: cupped a little, with a slow wave along its edge.
function figLeafGeometry(phase = 0, droop = 0.1) {
  return leafSheet(26, 8, (u, v) => {
    const body = Math.pow(Math.sin(Math.PI * Math.pow(v, 0.86)), 0.42);
    const fiddle = 0.5 + 0.5 * THREE.MathUtils.smoothstep(v, 0.3, 0.72) + 0.2 * Math.exp(-Math.pow((v - 0.14) / 0.09, 2));
    const half = 0.37 * body * fiddle * (1 + 0.035 * Math.sin(v * 23 + phase));
    const x = u * half;
    return [x, v, 0.16 * Math.abs(x) + 0.035 * Math.sin(v * 19 + phase) * u * u - droop * v * v];
  }, (u, v) => [(u + 1) / 2, v]);
}

// Places a leaf: stem end at `p`, tip towards `tip`, upper face towards `face`.
function leafMatrix(p, tip, face, width, length) {
  const y = tip.clone().normalize();
  const x = new THREE.Vector3().crossVectors(y, face).normalize();
  const z = new THREE.Vector3().crossVectors(x, y);
  return new THREE.Matrix4().makeBasis(x, y, z).scale(new THREE.Vector3(width, length, length)).setPosition(p);
}

// The pothos: a pot on top of the shelf and vines that trail down its side. The pot stays
// put (it goes in `room`); the vines are built round it so they can sway from there.
// Returns the group of vines.
function buildPothos(parent, room, M, x, y, z) {
  const kit = createKit();
  const rand = makeRandom(8080);
  addPot(room, M, x, y, z, 0.075, 0.12, M.terracotta);
  const heart = () => heartLeafGeometry(0.2, 0.25);
  const up = new THREE.Vector3(0, 1, 0);
  // [where the vine ends, relative to the pot]
  const vines = [[-0.2, -0.75, 0.16], [-0.28, -1.25, 0.2], [-0.14, -1.6, 0.24], [-0.34, -0.45, 0.1], [0.12, -0.5, 0.2], [-0.22, -1.0, 0.05], [0.3, -0.2, 0.12]];
  vines.forEach(([ex, ey, ez], v) => {
    const out = new THREE.Vector3(ex, 0, ez).normalize();
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(out.x * 0.03, 0.1, out.z * 0.03), new THREE.Vector3(out.x * 0.09, 0.16, out.z * 0.09),
      new THREE.Vector3(ex * 0.75, 0.02, ez * 0.9), new THREE.Vector3(ex * 0.95 + (rand() - 0.5) * 0.06, ey * 0.5, ez), new THREE.Vector3(ex, ey, ez * 0.9),
    ]);
    kit.add(new THREE.TubeGeometry(curve, 40, 0.0035, 5, false), M.stem);
    const count = Math.round(6 + Math.abs(ey) * 13);
    for (let i = 0; i < count; i++) {
      const t = 0.06 + 0.94 * (i / (count - 1));
      const p = curve.getPoint(t), tan = curve.getTangent(t);
      const side = new THREE.Vector3().crossVectors(tan, up).normalize().multiplyScalar(i % 2 ? 1 : -1);
      const tip = side.clone().multiplyScalar(0.8).add(new THREE.Vector3(0, -0.6, 0)).add(out.clone().multiplyScalar(0.3));
      const face = out.clone().multiplyScalar(0.7).add(new THREE.Vector3((rand() - 0.5) * 0.6, 0.6, 0.5 + rand() * 0.4));
      const size = 0.06 + rand() * 0.035;
      kit.add(heart(), i % 3 === 0 ? M.leaf : M.leafDark, leafMatrix(p, tip, face, size, size * 1.15));
    }
  });
  const group = kit.build(parent, 'pothos');
  group.position.set(x, y, z);
  return group;
}

// A photobook's front or back cover, painted from the book's own design: its background, its photos
// (those that have arrived: `images` maps an address to a loaded image) and its words, each in
// the place and at the size the book gives them, as fractions of the cover.
const BOOK_FONTS = {
  lora: 'Georgia, "Times New Roman", serif', garamond: 'Garamond, Georgia, "Times New Roman", serif',
  playfair: 'Didot, Georgia, "Times New Roman", serif', inter: SANS, mono: '"Courier New", Courier, monospace', caveat: HAND,
  ...Object.fromEntries(['dmsans', 'hanken', 'spacegrotesk', 'jost', 'manrope', 'syne', 'bricolage'].map((id) => [id, SANS])),
  bodoni: 'Didot, Georgia, serif', plexmono: '"Courier New", Courier, monospace', courier: '"Courier New", Courier, monospace', reenie: HAND, homemade: HAND,
  ...Object.fromEntries(['cormorant', 'fraunces', 'newsreader', 'caslon', 'instrument', 'dmserif'].map((id) => [id, 'Georgia, "Times New Roman", serif'])),
};
function paintBookCover(ctx, W, H, cover, fonts, images, atRight = false) { // atRight: its spine is at the right, as on a back
  ctx.fillStyle = cover.background || '#f4f1ea';
  ctx.fillRect(0, 0, W, H);
  for (const photo of cover.photos || []) {
    const image = images.get(photo.src);
    if (!image) continue;
    const bx = photo.x * W, by = photo.y * H, bw = photo.w * W, bh = photo.h * H;
    const k = Math.max(bw / image.width, bh / image.height) * (photo.zoom || 1);
    ctx.save();
    ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.clip();
    ctx.drawImage(image, bx + (bw - image.width * k) * photo.focusX, by + (bh - image.height * k) * photo.focusY, image.width * k, image.height * k);
    ctx.restore();
  }
  for (const t of cover.texts || []) {
    const bx = t.x * W, by = t.y * H, bw = t.w * W, bh = t.h * H, size = t.size * H, line = size * (t.lineHeight || 1.3);
    ctx.save();
    ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.clip();
    ctx.font = `${size.toFixed(1)}px ${fonts[t.font] || BOOK_FONTS[t.font] || t.font || BOOK_FONTS.lora}`;
    ctx.letterSpacing = (size * (t.letterSpacing || 0)).toFixed(2) + 'px';
    ctx.fillStyle = t.color || '#1c1917';
    ctx.textBaseline = 'middle';
    ctx.textAlign = t.align || 'center';
    const x = t.align === 'left' ? bx : (t.align === 'right' ? bx + bw : bx + bw / 2);
    let y = by + line / 2;
    for (const paragraph of String(t.text).split('\n')) {
      for (const row of wrapWords(ctx, paragraph.trim(), bw)) { ctx.fillText(row, x, y); y += line; }
      if (!paragraph.trim()) y += line;
    }
    ctx.restore();
  }
  // The board's edge catches a little light; the spine side falls into a little shade.
  const edge = ctx.createLinearGradient(atRight ? W : 0, 0, W * (atRight ? 0.95 : 0.05), 0);
  edge.addColorStop(0, 'rgba(40, 28, 16, 0.22)'); edge.addColorStop(0.5, 'rgba(40, 28, 16, 0.05)'); edge.addColorStop(1, 'rgba(40, 28, 16, 0)');
  ctx.fillStyle = edge;
  ctx.fillRect(atRight ? W * 0.95 : 0, 0, W * 0.05, H);
}

// The photobooks: the real ones, from the site's content, in a row on the second shelf, spines out,
// with one drawn out to face the room (see ROW). Each is its own small group, because it moves.
// Returns where they are and what moves them.
function buildPhotobooks(parent, M, words, { x, y, width, long = 1024, still = false, changed = null, failed = null }) {
  const list = (words.books || []).slice(0, ROW.most);
  const T = rowThick(list.length, width);
  const blockMaterial = M.make('photobook-block', { vertexColors: true, roughness: 0.82 });
  const tint = new THREE.Color();
  const coloured = (g, hex) => {
    tint.set(hex);
    const colours = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colours.length; i += 3) { colours[i] = tint.r; colours[i + 1] = tint.g; colours[i + 2] = tint.b; }
    g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    return g;
  };
  let loader = null, gone = false;
  const books = list.map((book) => {
    const { w, h } = rowSize(book), cover = book.cover || {}, back = book.back || { background: cover.background };
    const group = new THREE.Group();
    group.name = 'photobook:' + book.slug;
    group.position.set(x, y, 0);
    // The case, bent round the pages (seen at the top and the open edge).
    // The edges of the boards go with the spine: a front with a photo over all of it hides its own colour.
    const board = (book.spine && book.spine.background) || cover.background || '#f4f1ea', bend = bookBend(w, T, !book.soft);
    const pieces = [
      coloured(bend.case(h), board),
      coloured(new THREE.BoxGeometry(w - 0.013, h - 0.008, T - 0.0044).toNonIndexed().translate(0.003, h / 2, -T / 2), '#efe6d0'),
    ];
    const block = new THREE.Mesh(mergeGeometries(pieces, false), blockMaterial);
    for (const g of pieces) g.dispose();
    block.name = 'photobook-block';
    block.castShadow = true; block.receiveShadow = true;
    // The two covers: each its own picture, in the book's shape.
    const fonts = words.fonts || {}, images = new Map(), W = w >= h ? long : Math.round(long * w / h), H = w >= h ? Math.round(long * h / w) : long;
    const side = (design, atRight) => {
      const canvas = makeCanvas(W, H), ctx = canvas.getContext('2d'), texture = toTexture(canvas, { anisotropy: 8 });
      const paint = () => { paintBookCover(ctx, W, H, design, fonts, images, atRight); bend.shade(ctx, W, H, atRight); texture.needsUpdate = true; };
      paint();
      return { texture, paint };
    };
    const front = side(cover, false), rear = side(back, true), spine = paintSpine(book, h, T, bend, M, fonts);
    const face = new THREE.Mesh(bend.front(h), M.make('photobook-cover', { map: front.texture, roughness: 0.78, emissive: '#ffffff', emissiveMap: front.texture, emissiveIntensity: 0 }));
    face.name = 'photobook-cover';
    const behind = new THREE.Mesh(bend.rear(h), M.make('photobook-back', { map: rear.texture, roughness: 0.78 }));
    behind.name = 'photobook-back';
    face.receiveShadow = behind.receiveShadow = true;
    group.add(block, face, spine.face, behind);
    parent.add(group);
    const again = () => { if (gone) return; front.paint(); rear.paint(); spine.paint(); if (changed) changed(); };
    // Photos and the book's own fonts arrive later; a photo that cannot be loaded is left out and reported.
    for (const src of new Set([...(cover.photos || []), ...(back.photos || [])].map((photo) => photo.src))) {
      loader = loader || new THREE.ImageLoader().setCrossOrigin('anonymous');
      loader.load(src, (image) => { images.set(src, image); again(); }, undefined, () => { if (failed && !gone) failed('photobook ' + book.slug, src); });
    }
    const families = [...new Set([book.spine && book.spine.font, ...[...(cover.texts || []), ...(back.texts || [])].map((t) => t.font)])].map((id) => fonts[id]).filter(Boolean);
    if (families.length && document.fonts) Promise.all(families.map((family) => document.fonts.load('40px ' + family))).then(again, () => {});
    return { slug: book.slug, title: book.title, group, box: new THREE.Box3(), centre: new THREE.Vector3(), w, h };
  });
  return bookRow(books, { x, y, width, thick: T, still, stop: () => { gone = true; } });
}

// The shape of a bound book, seen from above: a rounded back, and in a hard cover the groove beside it
// where the board hinges. The front lies at z = 0, the back at -T, the spine at the left.
function bookBend(w, T, hard) {
  const ROUND = hard ? 0.17 * T : 0.05 * T, SHOULDER = 0.0035, GROOVE = 0.0135, WIDE = 0.0036, DEEP = hard ? 0.0021 : 0, BOARD = 0.0022;
  const left = -w / 2 + ROUND, long = w / 2 - left;
  // How far the cover lies back at a distance from its left edge.
  const dip = (s) => DEEP * Math.exp(-(((s - GROOVE) / WIDE) ** 2)) + 0.0022 * Math.max(0, 1 - s / SHOULDER) ** 2;
  const across = [];
  for (let s = 0; s < 0.028; s += 0.001) across.push(s);
  across.push(0.028, long);
  const back = (v) => -w / 2 + ROUND * v * v; // v from -1 to 1 across the spine
  // A sheet through points given as [x, z], h tall, its picture running along them.
  const sheet = (points, along, h) => {
    const g = new THREE.PlaneGeometry(1, h, points.length - 1, 1), p = g.attributes.position, uv = g.attributes.uv, n = points.length;
    for (let i = 0; i < p.count; i++) { const k = i % n; p.setXYZ(i, points[k][0], p.getY(i) + h / 2, points[k][1]); uv.setX(i, along[k]); }
    g.computeVertexNormals();
    return g;
  };
  return {
    front: (h) => sheet(across.map((s) => [left + s, 0.0004 - dip(s)]), across.map((s) => (s + ROUND) / w), h),
    // Seen from behind, the spine is at the right.
    rear: (h) => sheet([...across].reverse().map((s) => [left + s, -T - 0.0004 + dip(s)]), [...across].reverse().map((s) => 1 - (s + ROUND) / w), h),
    spine(h) {
      const v = Array.from({ length: 17 }, (_, i) => i / 8 - 1), half = T / 2 - 0.002;
      return sheet(v.map((k) => [back(k) - 0.0004, -T / 2 + k * half]), v.map((k) => (k + 1) / 2), h);
    },
    // The boards and the back in one piece, as thick as board.
    case(h) {
      const outer = [], inner = [], half = T / 2 - 0.0022;
      for (const s of [...across].reverse()) outer.push([left + s, dip(s)]);
      for (let k = -1; k <= 1.001; k += 0.125) outer.push([back(k), T / 2 + k * half]);
      for (const s of across) outer.push([left + s, T - dip(s)]);
      inner.push([w / 2, T - BOARD], [left + 0.02, T - BOARD], [left + 0.004, T - BOARD - DEEP], [left + 0.004, BOARD + DEEP], [left + 0.02, BOARD], [w / 2, BOARD]);
      const shape = new THREE.Shape([...outer, ...inner].map(([px, py]) => new THREE.Vector2(px, py)));
      return crease(new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2), 0.5);
    },
    // The soft light and shade of the hinge, painted over the cover's own picture.
    shade(ctx, W, H, atRight = false) {
      const at = (metres) => (metres + ROUND) / w, g = ctx.createLinearGradient(0, 0, W * at(0.03), 0), k = at(0.03);
      const stops = hard
        ? [[0, 'rgba(0,0,0,0.26)'], [at(0.004), 'rgba(255,255,255,0.1)'], [at(0.008), 'rgba(0,0,0,0.03)'], [at(0.0125), 'rgba(0,0,0,0.24)'], [at(0.017), 'rgba(255,255,255,0.12)'], [k, 'rgba(0,0,0,0)']]
        : [[0, 'rgba(0,0,0,0.18)'], [at(0.007), 'rgba(0,0,0,0)'], [k, 'rgba(0,0,0,0)']];
      for (const [where, colour] of stops) g.addColorStop(where / k, colour);
      ctx.save(); ctx.setTransform(atRight ? -1 : 1, 0, 0, 1, atRight ? W : 0, 0); ctx.fillStyle = g; ctx.fillRect(0, 0, W * k, H); ctx.restore();
    },
  };
}

// A photobook's spine, with its title running down it.
function paintSpine(book, h, thick, bend, M, fonts) {
  const H = 768, W = Math.round(H * thick / h), canvas = makeCanvas(W, H), ctx = canvas.getContext('2d'), spine = book.spine || {};
  const paint = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = spine.background || '#f4f1ea';
    ctx.fillRect(0, 0, W, H);
    ctx.translate(W / 2, H / 2); ctx.rotate(Math.PI / 2);
    ctx.fillStyle = spine.color || '#1c1917';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const font = spine.font || (book.cover && book.cover.texts && book.cover.texts[0] || {}).font, size = W * 0.62;
    ctx.font = `${size.toFixed(1)}px ${fonts[font] || BOOK_FONTS[font] || font || BOOK_FONTS.lora}`;
    ctx.fillText(spine.text || book.title || '', 0, W * 0.04, H * 0.88);
    // It is round, so it darkens towards both sides.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const round = ctx.createLinearGradient(0, 0, W, 0);
    for (const [at, dark] of [[0, 0.34], [0.12, 0.16], [0.32, 0.03], [0.6, 0], [0.86, 0.12], [1, 0.3]]) round.addColorStop(at, `rgba(0,0,0,${dark})`);
    ctx.fillStyle = round; ctx.fillRect(0, 0, W, H);
    texture.needsUpdate = true;
  };
  const texture = toTexture(canvas, { anisotropy: 8 });
  paint();
  const face = new THREE.Mesh(bend.spine(h), M.make('photobook-spine', { map: texture, roughness: 0.78 }));
  face.name = 'photobook-spine';
  face.receiveShadow = true;
  return { face, paint };
}

// Moves the photobooks: a row of spines with one drawn out to face the room. A book that is
// chosen comes out over the shelf's edge, turns, and stands in front while the row closes behind it.
function bookRow(books, { x, y, width, thick, still, stop }) {
  const EDGE = 0.305, FRONT = 0.255, TURN = 0.3, SPINE = Math.PI / 2, COVER_LIGHT = 0.22; // where spines and the one in front stand; radians
  const widths = books.map((b) => b.w), KEYS = ['x', 'z', 'yaw', 'lean', 'e'];
  let at = 0, out = false, hover = null, moved = true;
  const goalOf = (b, i, places) => (i === at
    ? { x: x + places[i], z: FRONT + (out ? 0.025 : 0), yaw: TURN, lean: -0.07, e: out ? 1 : 0.3 }
    : { x: x + places[i] + thick / 2, z: EDGE - b.w / 2 + (hover === b.slug ? 0.022 : 0), yaw: SPINE, lean: 0, e: 0 });
  const place = (b) => {
    const turned = Math.min(1, Math.max(0, (b.now.yaw - TURN) / (SPINE - TURN)));
    // Half way round, a book needs the most room: it turns in front of the shelf.
    b.group.position.set(b.now.x, b.group.position.y, b.now.z + 0.5 * b.w * turned * (1 - turned) * 4 * 0.75);
    b.group.rotation.set(b.now.lean, b.now.yaw, 0, 'YXZ');
    b.group.children[1].material.emissiveIntensity = COVER_LIGHT * Math.min(1, Math.max(0, b.now.e));
    b.group.updateMatrixWorld(true);
    b.box.setFromObject(b.group);
    b.box.getCenter(b.centre); b.centre.z = b.box.max.z;
  };
  const aim = (instant) => {
    const places = rowPlaces(widths, at, width);
    books.forEach((b, i) => {
      b.aim = goalOf(b, i, places);
      if (!b.now || still || instant) { b.now = { ...b.aim }; b.pace = { x: 0, z: 0, yaw: 0, lean: 0, e: 0 }; place(b); moved = true; }
    });
  };
  aim(true);
  const x1 = x + width, x0 = books.length ? x1 - rowTakes(widths, width) : x1;
  return {
    books, front: EDGE,
    row: new THREE.Box3(new THREE.Vector3(x0, y, 0.02), new THREE.Vector3(x1, y + 0.255, 0.32)),
    setOut(on, instant = false) { out = !!on; aim(instant); },
    setHover(slug, instant = false) { hover = slug || null; aim(instant); },
    // Which one stands in front; given a book, that one from now on.
    inFront(slug, instant = false) {
      const i = books.findIndex((b) => b.slug === slug);
      if (i >= 0 && i !== at) { at = i; aim(instant); }
      return books[at]?.slug ?? null;
    },
    step(dt) {
      let moving = false, settled = moved;
      moved = false;
      for (const b of books) {
        if (KEYS.every((k) => b.now[k] === b.aim[k])) continue;
        for (let left = dt; left > 1e-6; left -= 1 / 120) {
          const h = Math.min(left, 1 / 120), w = 11;
          for (const k of KEYS) { b.pace[k] += (-w * w * (b.now[k] - b.aim[k]) - 2 * 0.92 * w * b.pace[k]) * h; b.now[k] += b.pace[k] * h; }
        }
        if (KEYS.every((k) => Math.abs(b.now[k] - b.aim[k]) < 0.0006 && Math.abs(b.pace[k]) < 0.006)) { b.now = { ...b.aim }; for (const k of KEYS) b.pace[k] = 0; settled = true; } else moving = true;
        place(b);
      }
      return moving ? 'moving' : (settled ? 'settled' : '');
    },
    dispose: stop,
  };
}

// What stands on the white shelf: cameras on the top two shelves, a big black-and-white
// print in the tall middle bay, the photobooks on the second shelf, and plain
// books, bowls and small things along the bottom.
// Returns the clock's hands, the pothos and the photobooks, which move.
function buildShelfContents(kit, kits, M, ao, books, parent, picture, words, options) {
  const { x0, x1, depth } = SHELF;
  const [b0, b1, b2, b3, b4, b5] = SHELF.boards;
  const xL = x0 + 0.04, xR = x1 - 0.04, zMid = depth / 2;
  const frame = new THREE.Matrix4();

  // Bottom: two runs of books, and between and beside them the bowl, the mug, a pile and stones.
  const end = books.run(frame, xL, xL + 0.3, b0, { palette: 'cool', hMin: 0.25, hMax: 0.33, tMin: 0.02, tMax: 0.04, dMin: 0.2, dVar: 0.04 });
  addBowl(kit, M, ao, end + 0.11, b0, zMid + 0.04, 0.085, 0.06, M.terracotta);
  buildMug(kit, M, ao, end + 0.26, b0, zMid + 0.07, 0.7);
  const end2 = books.run(frame, end + 0.34, end + 0.56, b0, { palette: 'warm', hMin: 0.24, hMax: 0.32, tMin: 0.018, tMax: 0.036, dMin: 0.2, dVar: 0.04 });
  const pileX = Math.min(end2 + 0.14, xR - 0.125);
  const top = books.pile(frame, pileX, b0, 3, { palette: 'warm', len: 0.23 });
  addBowl(kit, M, ao, pileX, top, zMid + 0.04, 0.05, 0.035, M.stoneware);
  for (let i = 0; i < 4; i++) kit.add(new THREE.SphereGeometry(1, 12, 8), M.concrete, at(end + 0.07 + i * 0.045, b0 + 0.008, zMid + 0.125 - (i % 2) * 0.03, 0, i, 0, 0.02, 0.008, 0.016));

  // Second shelf: the photobooks. Their row ends at the shelf's right end.
  const photobooks = buildPhotobooks(parent, M, words, Object.assign({ x: xL, y: b1, width: xR - xL }, options));
  if (photobooks.books.length) {
    const { min, max } = photobooks.row;
    ao.flat((min.x + max.x) / 2, b1, 0.16, max.x - min.x - 0.06, 0.24, { r: 0.004, soft: 0.03, o: 0.4 });
    // What the row leaves free at the left holds, from the row outwards, binoculars, a vase and a
    // camera, as many as there is room for. They are only company: just the photobooks glow and open.
    const things = [
      { wide: 0.15, put: (px) => buildBinoculars(kit, M, ao, px, b1, zMid + 0.05, 0.32) },
      { wide: 0.1, put(px) {
        kit.add(lathe([[0, 0], [0.036, 0], [0.047, 0.03], [0.044, 0.07], [0.022, 0.115], [0.016, 0.15], [0.022, 0.168], [0.016, 0.166], [0, 0.15]], 36), M.terracotta, at(px, b1, zMid));
        ao.flat(px, b1, zMid, 0.09, 0.09, { r: 0.045, soft: 0.02, o: 0.5 });
      } },
      { wide: 0.17, put: (px) => buildCamera(kit, M, ao, px, b1, zMid + 0.03, 0.2) },
    ];
    const free = min.x - xL;
    let used = 0, fit = 0;
    while (fit < things.length && used + things[fit].wide + 0.03 * (fit + 2) <= free) used += things[fit++].wide;
    const gap = Math.min(0.075, (free - used) / (fit + 1));
    let edge = min.x;
    for (const { wide, put } of things.slice(0, fit)) { edge -= gap + wide; put(edge + wide / 2); }
  }
  if (!photobooks.books.length) books.pile(frame, xL + 0.2, b1, 2, { palette: 'cool', len: 0.24 });

  // The tall bay: a large print leaning on the wall, a smaller one in front of it, a vase.
  addFrame(kit, M, ao, xL + 0.66, b2, 0.03, 0.66, 0.52, { art: (w, h) => picture('shelfPrint', w, h, { seed: 3 }), frame: M.blackPlastic, tilt: 0.1, mat: 0.05, bar: 0.016 });
  ao.flat(xL + 0.66, b2, 0.06, 0.66, 0.03, { soft: 0.04, o: 0.4 });
  addFrame(kit, M, ao, xL + 0.2, b2, 0.12, 0.26, 0.32, { art: (w, h) => picture('shelfSmall', w, h, { seed: 5 }), frame: M.blackPlastic, tilt: 0.14, mat: 0.03, bar: 0.012 });
  kit.add(lathe([[0, 0], [0.032, 0], [0.04, 0.02], [0.04, 0.12], [0.03, 0.16], [0.024, 0.2], [0.028, 0.215], [0.02, 0.213], [0, 0.2]], 36), M.glazeGreen, at(xL + 0.08, b2, zMid + 0.08));
  ao.flat(xL + 0.08, b2, zMid + 0.08, 0.08, 0.08, { r: 0.04, soft: 0.02, o: 0.5 });
  addBowl(kit, M, ao, xR - 0.1, b2, zMid + 0.07, 0.06, 0.045, M.walnut);

  // Third shelf: the instant camera, a small framed picture, the clock, a few zines.
  buildInstant(kit, M, ao, xL + 0.14, b3, zMid + 0.02, 0.25);
  addFrame(kit, M, ao, xL + 0.48, b3, 0.1, 0.2, 0.16, { art: (w, h) => picture('shelfPhoto', w, h, { seed: 7 }), frame: M.walnut, tilt: 0.16, mat: 0.02, bar: 0.012 });
  const clock = buildClock(kit, M, ao, parent, xL + 0.78, b3, zMid + 0.06, -0.15);
  books.pile(frame, xR - 0.16, b3, 2, { palette: 'warm', len: 0.22 });

  // Top shelf: rangefinder, twin-lens and reflex cameras.
  buildCamera(kits.camera, M, ao, xL + 0.2, b4, zMid + 0.02, 0.22);
  buildTwinLens(kit, M, ao, xL + 0.56, b4, zMid + 0.04, 0.1);
  buildReflex(kit, M, ao, xL + 0.9, b4, zMid, -0.2);

  // On top: the pothos that trails down the side.
  const pothos = buildPothos(parent, kit, M, xL + 0.1, b5, zMid + 0.02);
  ao.flat(xL + 0.1, b5, zMid + 0.02, 0.13, 0.13, { r: 0.065, soft: 0.03, o: 0.45 });
  return { clock, pothos, photobooks, bay: { x0: xL, x1: xR, y0: b1, y1: b2 - SHELF.t } };
}

// ---------------------------------------------------------------------------------------------
// The right wall: the paper lantern, the record console, the plants and the projector
// ---------------------------------------------------------------------------------------------

// A point on the right wall's own frame: x runs along the wall towards the visitor, y is up,
// z comes out of the wall into the room.
const wallFrame = (z, y = 0, out = 0) => at(ROOM.right - out, y, z, 0, -Math.PI / 2, 0);

// The big round paper lantern in the far right corner: a globe, cut flat at its two wooden rings. It hangs from the ceiling as its
// own group, so it can swing on its cord. Returns that group and where its light sits.
function buildLantern(room, M, ao, parent) {
  const { x, z, r } = LANTERN;
  const y = LANTERN.y - ROOM.height; // everything below is measured down from the ceiling
  const k = r / 0.29;
  room.add(puck(0.035, 0.014, 0.004, 24), M.white, at(x, ROOM.height - 0.014, z));
  const group = mover(parent, 'lantern', [x, ROOM.height, z], (kit) => buildLanternParts(kit, M, y, k));
  return { group, position: new THREE.Vector3(x, LANTERN.y, z), radius: r };
}

function buildLanternParts(kit, M, y, k) {
  const x = 0, z = 0;
  // A circle of radius 0.29 about the light, cut off where it has narrowed to the neck. The
  // last points ease into the rings, so there is no crease where the paper meets the wood.
  const R = 0.29, neck = 0.075, cut = Math.sqrt(R * R - neck * neck); // the rings sit at +cut and -cut
  const a0 = Math.asin(cut / R), points = [[neck - 0.004, -cut - 0.012]];
  for (let i = 0; i <= 14; i++) {
    const a = -a0 + (2 * a0 * i) / 14;
    points.push([R * Math.cos(a), R * Math.sin(a)]);
  }
  points.push([neck - 0.004, cut + 0.012]);
  const outline = new THREE.SplineCurve(points.map(([pr, py]) => new THREE.Vector2(pr * k, py * k)));
  const shade = new THREE.LatheGeometry(outline.getPoints(56), 72);
  const uv = shade.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 2);
  kit.add(shade, M.lantern, at(x, y, z));
  // A wooden ring at the neck and at the foot, and the cord up to the ceiling.
  kit.add(new THREE.TorusGeometry((neck + 0.001) * k, 0.008, 10, 40).rotateX(Math.PI / 2), M.oakPale, at(x, y + (cut + 0.008) * k, z));
  kit.add(new THREE.TorusGeometry((neck - 0.003) * k, 0.006, 10, 40).rotateX(Math.PI / 2), M.oakPale, at(x, y - (cut + 0.008) * k, z));
  const top = y + (cut + 0.008) * k, cord = -top;
  kit.add(new THREE.CylinderGeometry(0.003, 0.003, cord, 6), M.white, at(x, top + cord / 2, z));
}

// The record console: low, honey-coloured wood, two rows of four open cubbies, on short legs.
// Returns the frame its shelves are laid out in and the height of each row.
function buildRecordConsole(kit, M, ao) {
  const { x0, z0, z1, top } = CONSOLE;
  const depth = ROOM.right - x0, len = z1 - z0, zc = (z0 + z1) / 2, xc = x0 + depth / 2;
  const board = (w, h, d, grain) => uvWorld(rbox(w, h, d, 0.005, 2), 1.2, 0.6, grain, w * 0.7, d * 0.3);
  const base = 0.08, mid = 0.44, t = 0.024;
  kit.add(board(depth + 0.02, 0.03, len + 0.03, 2), M.honey, at(xc - 0.01, top - 0.015, zc));
  kit.add(board(depth - 0.01, t, len - 0.02, 2), M.honey, at(xc, mid - t / 2, zc));
  kit.add(board(depth - 0.01, t, len - 0.02, 2), M.honey, at(xc, base - t / 2, zc));
  const cell = (len - 0.05 - 0.06) / 4;
  for (let i = 0; i <= 4; i++) {
    const thick = i === 0 || i === 4 ? 0.025 : 0.02;
    const z = i === 0 ? z0 + 0.0125 : (i === 4 ? z1 - 0.0125 : z0 + 0.025 + i * cell + (i - 0.5) * 0.02);
    kit.add(board(depth - 0.01, top - 0.03 - (base - t) + 0.002, thick, 1), M.honey, at(xc, (top - 0.03 + base - t) / 2, z));
  }
  // Legs, and a thin dark back so the wall does not show through.
  for (const z of [z0 + 0.05, z1 - 0.05]) for (const x of [x0 + 0.04, ROOM.right - 0.05]) {
    kit.add(board(0.04, base - t, 0.04, 1), M.honey, at(x, (base - t) / 2, z));
    ao.flat(x, 0, z, 0.04, 0.04, { r: 0.01, soft: 0.03, o: 0.5 });
  }
  kit.add(new THREE.BoxGeometry(0.006, top - base, len - 0.04), M.walnut, at(ROOM.right - 0.012, (top + base) / 2, zc));
  ao.flat(xc, 0, zc, depth, len, { r: 0.02, soft: 0.14, o: 0.5 });
  ao.right(ROOM.right, top / 2, zc, len, top, { r: 0.03, soft: 0.16, o: 0.22 });
  // The inside of each cubby is in shade.
  const frame = at(ROOM.right, 0, z0 + 0.025, 0, -Math.PI / 2, 0); // x runs along the console, z comes out of the wall
  return { frame, base, mid, cell: cell + 0.02, front: depth - 0.03, top };
}

// A bookshelf speaker in pale birch with a dark front. Faces local +z.
function buildSpeaker(kit, M, ao, x, y, z, yaw) {
  const base = at(x, y, z, 0, yaw, 0);
  const alongZ = (g) => g.rotateX(Math.PI / 2);
  kit.add(uvWorld(rbox(0.16, 0.25, 0.19, 0.008, 2), 1.2, 0.6, 1, x, z), M.birch, inside(base, 0, 0.125, 0));
  kit.add(rbox(0.145, 0.235, 0.008, 0.006, 2), M.speakerCloth, inside(base, 0, 0.125, 0.094));
  kit.add(alongZ(new THREE.CylinderGeometry(0.052, 0.052, 0.006, 40)), M.rubber, inside(base, 0, 0.085, 0.099));
  kit.add(alongZ(lathe([[0, 0.002], [0.02, 0.004], [0.046, 0.008], [0.046, 0.002], [0, 0]], 40)), M.graphite, inside(base, 0, 0.085, 0.1));
  kit.add(alongZ(new THREE.CylinderGeometry(0.022, 0.022, 0.006, 32)), M.rubber, inside(base, 0, 0.185, 0.099));
  kit.add(new THREE.SphereGeometry(0.012, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), M.aluminium, inside(base, 0, 0.185, 0.1));
  ao.flat(x, y, z, 0.16, 0.19, { turn: yaw, r: 0.008, soft: 0.03, o: 0.5 });
}

// The DJ deck: a wide flat controller with two jog wheels, knobs and faders. Faces local +z.
// It was first drawn 0.5 wide and 0.3 deep; `W` and `D` make it smaller and everything on it
// moves in by the same share.
function buildDeck(kit, M, ao, x, y, z, yaw, W = 0.5, D = 0.3) {
  const base = at(x, y, z, 0, yaw, 0);
  const H = 0.04, kx = W / 0.5, kz = D / 0.3, k = Math.min(kx, kz);
  kit.add(slab(W, D, H, 0.014, 0.004), M.blackPlastic, inside(base, 0, H / 2, 0));
  for (const s of [-1, 1]) {
    kit.add(puck(0.066 * k, 0.012, 0.004, 48), M.aluminium, inside(base, s * 0.155 * kx, H, -0.03 * kz));
    kit.add(puck(0.05 * k, 0.014, 0.003, 40), M.graphite, inside(base, s * 0.155 * kx, H, -0.03 * kz));
    // Pads under each wheel, the first one lit.
    for (let i = 0; i < 4; i++) kit.add(rbox(0.024 * k, 0.005, 0.02 * k, 0.003, 1), i === 0 ? M.rainbow : M.darkKeyAlt, inside(base, (s * 0.155 + (i - 1.5) * 0.03) * kx, H + 0.002, 0.095 * kz));
    // The pitch fader at the outer edge.
    kit.add(rbox(0.006, 0.002, 0.1 * kz, 0.001, 1), M.darkKey, inside(base, s * 0.235 * kx, H + 0.001, -0.02 * kz));
    kit.add(rbox(0.016 * k, 0.008, 0.008, 0.002, 1), M.aluminium, inside(base, s * 0.235 * kx, H + 0.004, (-0.04 + s * 0.02) * kz));
  }
  // The mixer in the middle: two rows of knobs and three faders.
  for (let r = 0; r < 3; r++) for (const dx of [-0.036, 0, 0.036]) kit.add(puck(0.008 * k, 0.012, 0.002, 16), r === 0 ? M.aluminium : M.darkKeyAlt, inside(base, dx * kx, H, (-0.105 + r * 0.036) * kz));
  for (const dx of [-0.036, 0, 0.036]) {
    kit.add(rbox(0.004, 0.002, 0.07 * kz, 0.001, 1), M.darkKey, inside(base, dx * kx, H + 0.001, 0.06 * kz));
    kit.add(rbox(0.014 * k, 0.008, 0.008, 0.002, 1), M.aluminium, inside(base, dx * kx, H + 0.004, (0.045 + dx * 0.5) * kz));
  }
  ao.flat(x, y, z, W, D, { turn: yaw, r: 0.014, soft: 0.03, o: 0.55 });
  return { W, D, H };
}

// The turntable. The record is its own mesh so it can turn; returned with the tonearm's pivot.
function buildTurntable(kit, M, ao, picture, parent, x, y, z, yaw) {
  const base = at(x, y, z, 0, yaw, 0);
  const W = 0.43, D = 0.35, H = 0.075;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.add(puck(0.022, 0.014, 0.003, 20), M.aluminium, inside(base, sx * (W / 2 - 0.04), 0, sz * (D / 2 - 0.04)));
  kit.add(slab(W, D, H - 0.014, 0.014, 0.004), M.blackPlastic, inside(base, 0, 0.014 + (H - 0.014) / 2, 0));
  kit.add(slab(W - 0.012, D - 0.012, 0.004, 0.01, 0.001), M.aluminium, inside(base, 0, H + 0.001, 0));
  const px = -0.04, platterTop = H + 0.003 + 0.016;
  kit.add(puck(0.152, 0.016, 0.003, 64), M.aluminium, inside(base, px, H + 0.003, 0));
  kit.add(puck(0.148, 0.003, 0.001, 64), M.rubber, inside(base, px, platterTop, 0));
  kit.add(new THREE.CylinderGeometry(0.0035, 0.0035, 0.014, 12), M.aluminium, inside(base, px, platterTop + 0.007, 0));
  // The tonearm: a pivot at the back right, an arm that reaches the record, a counterweight.
  const pivot = [0.165, platterTop + 0.03, -0.1], head = [0.045, platterTop + 0.012, 0.075];
  kit.add(puck(0.022, platterTop - H + 0.022, 0.003, 24), M.aluminium, inside(base, pivot[0], H + 0.003, pivot[2]));
  const arm = between(pivot, head);
  kit.add(new THREE.CylinderGeometry(0.0035, 0.0035, arm.length, 10), M.aluminium, base.clone().multiply(arm.matrix));
  const dirBack = new THREE.Vector3(pivot[0] - head[0], 0, pivot[2] - head[2]).normalize();
  kit.add(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 20).rotateZ(Math.PI / 2), M.graphite, inside(base, pivot[0] + dirBack.x * 0.04, pivot[1] + 0.003, pivot[2] + dirBack.z * 0.04, 0, Math.atan2(-dirBack.z, dirBack.x), 0));
  kit.add(rbox(0.016, 0.01, 0.03, 0.003, 1), M.blackPlastic, inside(base, head[0], head[1], head[2], 0, Math.atan2(dirBack.x, dirBack.z), 0));
  // Start and speed buttons at the front.
  for (const dx of [0.13, 0.165]) kit.add(puck(0.01, 0.005, 0.0015, 16), M.darkKeyAlt, inside(base, dx, H + 0.003, 0.13));
  ao.flat(x, y, z, W, D, { turn: yaw, r: 0.014, soft: 0.035, o: 0.55 });

  const map = picture('record', 1, 1, { over: paintGrooves, fit: paintRecordArt, anisotropy: 16 });
  const record = new THREE.Mesh(
    new THREE.CircleGeometry(0.147, 64).rotateX(-Math.PI / 2),
    M.make('record', { map, roughness: 0.36, metalness: 0.1 }),
  );
  record.name = 'record';
  record.receiveShadow = true;
  record.position.set(px, platterTop + 0.0036, 0).applyMatrix4(base);
  parent.add(record);
  return { record, setRecord: map.userData.show, centre: record.position.clone() };
}

// A box in a frame's own coordinates, as a box in the room.
function boxIn(frame, min, max) {
  const box = new THREE.Box3(), corner = new THREE.Vector3();
  for (const x of [min[0], max[0]]) for (const y of [min[1], max[1]]) for (const z of [min[2], max[2]]) box.expandByPoint(corner.set(x, y, z).applyMatrix4(frame));
  return box;
}

// What is on and in the record console. Returns the record, which turns, and where the four
// things a visitor can choose are: the turntable, the deck, the records and the books.
function buildConsoleContents(kit, M, ao, picture, books, parent, slots) {
  const { frame, base, mid, cell, front, top } = slots;
  const depth = ROOM.right - CONSOLE.x0, length = CONSOLE.z1 - CONSOLE.z0;
  // Top, from the far end: a speaker, the turntable, the DJ deck, the other speaker. Where each
  // stands comes from lib/roomLayout.ts, whose test proves that none of them touches another.
  // (The frame starts 0.025 in from the console's end; the layout is measured from the end.)
  const [speakerFar, player, deck, speakerNear] = consoleTop(length, depth);
  const on = (item) => new THREE.Vector3(item.centre - 0.025, top, item.across).applyMatrix4(frame);
  const yaw = -Math.PI / 2;
  let p = on(speakerFar);
  buildSpeaker(kit, M, ao, p.x, top, p.z, yaw + speakerFar.turn);
  p = on(player);
  const turntable = buildTurntable(kit, M, ao, picture, parent, p.x, top, p.z, yaw);
  p = on(deck);
  const deckSize = buildDeck(kit, M, ao, p.x, top, p.z, yaw, DECK_SIZE.width, DECK_SIZE.depth);
  p = on(speakerNear);
  buildSpeaker(kit, M, ao, p.x, top, p.z, yaw + speakerNear.turn);

  // Bottom row: records in the first two cubbies, a sleeve facing out, then photobooks.
  const x = (i) => 0.004 + i * cell;
  books.records(frame, x(0), x(0) + cell - 0.035, base, front, 0.31);
  books.records(frame, x(1), x(1) + cell * 0.55, base, front, 0.31);
  addFaceOut(kit, M, ao, frame, x(2) + cell / 2 - 0.012, base, 0.12, 0.29, 0.3, COVERS.longPlay, 0.12);
  books.run(frame, x(3), x(3) + cell - 0.1, base, { palette: 'earth', hMin: 0.24, hMax: 0.31, dMin: 0.2, front });
  // Top row: a few books, a small yellow synth, a pile, and another sleeve.
  books.run(frame, x(0), x(0) + 0.16, mid, { palette: 'warm', hMin: 0.17, hMax: 0.24, front });
  books.pile(frame, x(1) + cell / 2 - 0.02, mid, 3, { palette: 'cool', len: 0.25, front });
  const synth = inside(frame, x(2) + cell / 2 - 0.012, mid, front - 0.12, 0, 0, 0);
  kit.add(slab(0.24, 0.13, 0.04, 0.012, 0.003), M.make('synth', { color: PALETTE.mustard, roughness: 0.5 }), inside(synth, 0, 0.02, 0));
  for (let i = 0; i < 8; i++) kit.add(rbox(0.02, 0.006, 0.05, 0.002, 1), i % 3 === 1 ? M.darkKey : M.white, inside(synth, -0.084 + i * 0.024, 0.042, 0.03));
  addFaceOut(kit, M, ao, frame, x(3) + cell / 2 - 0.012, mid, 0.14, 0.28, 0.28, COVERS.sideA, 0.14);

  // site: where the things are. Each is a flat patch (for its glow) and a box (for the mouse).
  // A thing on the top: its footprint, lying on the top. A row of cubbies: its opening, standing
  // in the console's front face, its `centre` at `high` of the way up: the lower row runs off the
  // foot of the picture at the turntable stop, so its point is near the top (the box starts a hair proud of the wood, so the console itself
  // does not hide it from the mouse).
  const onTop = (item, w, d, h) => {
    const c = on(item);
    return {
      box: new THREE.Box3(new THREE.Vector3(c.x - d / 2, top, c.z - w / 2), new THREE.Vector3(c.x + d / 2, top + h, c.z + w / 2)),
      centre: [c.x, top + h, c.z],
      patches: [{ matrix: at(c.x, top + 0.0012, c.z, -Math.PI / 2, 0, 0), hw: d / 2, hh: w / 2, r: 0.016 }],
    };
  };
  const cubbies = (y0, y1, seam, high = 0.5) => {
    const x0 = -0.012, x1 = x(1) + cell - 0.012, face = depth + 0.004;
    return {
      box: boxIn(frame, [x0, y0, depth - 0.2], [x1, y1, face + 0.004]),
      centre: new THREE.Vector3((x0 + x1) / 2, y0 + (y1 - y0) * high, face).applyMatrix4(frame).toArray(),
      patches: [{ matrix: inside(frame, (x0 + x1) / 2, (y0 + y1) / 2, face), hw: (x1 - x0) / 2, hh: (y1 - y0) / 2, r: 0.012, out: 0.05, into: 0.04, seam }],
    };
  };
  turntable.parts = {
    turntable: onTop(player, player.width, player.depth, 0.11),
    deck: onTop(deck, deckSize.W, deckSize.D, deckSize.H + 0.016),
    records: cubbies(base, mid - 0.012, 1, 0.86),
    musicBooks: cubbies(mid - 0.012, top - 0.03, -1),
  };
  return turntable;
}

// The gallery wall (lib/galleryWall.ts): each frame at the place and size it has in the Designer. The small
// copy of its photo hangs there; `show(id)` puts the big one in the frame that is looked at closely, and the
// small one back in the one before the last, so that at most two big photos are held.
function buildGalleryWall(kit, M, ao, picture, frames, low) {
  const made = new Map();
  const paint = (name, color) => { if (!made.has(name)) made.set(name, M.make(name, { color, roughness: 0.6 })); return made.get(name); };
  const wood = { black: M.blackPlastic, white: M.trim, oak: M.oak, walnut: M.walnut };
  const hung = frames.map((f) => {
    const { w, h } = boxOf(f), corners = cornersOf(f), z = (corners[0][2] + corners[1][2]) / 2, foot = corners[2][1];
    let texture = null;
    addFrame(kit, M, ao, ROOM.right - 0.003, foot, z, w / 100, h / 100, {
      art: (aw, ah) => (texture = picture('', aw, ah, { given: { draw: 'paper', src: f.photo.small, at: f.photo.at }, size: low ? 384 : 640, anisotropy: 16 })),
      frame: wood[f.color] || paint('frame-' + f.color, f.color), matte: f.mat ? paint('mat-' + f.mat, hexOf(MATS, f.mat)) : M.trim,
      mat: matOf(f) / 100, bar: BAR / 100, yaw: -Math.PI / 2, close: true,
    });
    ao.right(ROOM.right, foot + h / 200 - 0.01, z, w / 100, h / 100, { r: 0.006, soft: 0.045, o: 0.3 });
    return { id: f.id, corners, photo: f.photo, texture, z, y: foot + h / 200, hw: w / 200, hh: h / 200 };
  });
  let big = [];
  return {
    hung,
    show(id) {
      const next = hung.find((f) => f.id === id) || null, before = big;
      if (next ? before[0] === next : !before.length) return;
      big = next ? [next, ...before.filter((f) => f !== next)].slice(0, 2) : [];
      for (const f of before) if (!big.includes(f)) f.texture.userData.show(f.photo.small, low ? 384 : 640);
      if (next) next.texture.userData.show(next.photo.src, low ? 1536 : 2048);
    },
  };
}

// The monstera on a red stool. The stool and the pot stay put (they go in `room`); the stalks
// and leaves are built round the top of the pot so they can sway. Returns that group.
function buildMonstera(parent, room, M, ao, x, z) {
  const seat = 0.44, half = 0.15;
  for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const span = between([x + dx * (half + 0.03), 0, z + dz * (half + 0.03)], [x + dx * (half - 0.02), seat - 0.02, z + dz * (half - 0.02)]);
    room.add(new THREE.CylinderGeometry(0.014, 0.014, span.length, 12), M.redEnamel, span.matrix);
    ao.flat(x + dx * (half + 0.03), 0, z + dz * (half + 0.03), 0.03, 0.03, { r: 0.015, soft: 0.03, o: 0.5 });
  }
  room.add(slab(half * 2 + 0.04, half * 2 + 0.04, 0.03, 0.05, 0.006), M.redEnamel, at(x, seat - 0.015, z));
  ao.flat(x, 0, z, 0.36, 0.36, { r: 0.1, soft: 0.2, o: 0.3 });
  const potH = 0.24;
  addPot(room, M, x, seat, z, 0.15, potH, M.slatePot);

  const rand = makeRandom(3131);
  // Each leaf: [which way it leans (angle round the pot), how far out, how high, size]
  // It stands in the far right corner under the lantern, so its leaves lean out into the room
  // and towards the visitor, and stay below the lantern and clear of the gallery wall.
  const leaves = [
    [2.85, 0.24, 0.66, 0.34], [2.95, 0.3, 0.56, 0.36], [3.4, 0.2, 0.62, 0.32], [2.95, 0.12, 0.8, 0.3],
    [2.75, 0.34, 0.34, 0.28], [2.95, 0.32, 0.35, 0.27], [3.4, 0.22, 0.42, 0.24],
  ];
  return mover(parent, 'monstera', [x, seat + potH - 0.02, z], (kit) => {
    for (const [a, out, rise, size] of leaves) {
      const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const end = new THREE.Vector3(dir.x * out, rise, dir.z * out);
      const start = new THREE.Vector3(dir.x * 0.04, -0.01, dir.z * 0.04);
      const midPoint = new THREE.Vector3(dir.x * out * 0.3, rise * 0.8, dir.z * out * 0.3);
      kit.add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(start, midPoint, end), 18, 0.0075, 8, false), M.stem);
      const tip = dir.clone().multiplyScalar(0.85).add(new THREE.Vector3(0, -0.55, 0));
      const face = dir.clone().multiplyScalar(0.6).add(new THREE.Vector3(-0.3 + (rand() - 0.5) * 0.2, 0.7, 0.25 + (rand() - 0.5) * 0.2));
      kit.add(monsteraLeafGeometry(0.14 + rand() * 0.06, 0.1 + rand() * 0.08), M.monstera, leafMatrix(end, tip, face, size, size * 1.1));
    }
  });
}

// The tall fiddle leaf fig in a white pot: one thin trunk, bare for its lower half, with leaves
// from there up and a crown of big leaves where it forks. The pot stays put; the tree is built round
// the soil so it can sway. Returns that group.
function buildFig(parent, room, M, ao, x, z) {
  const potH = 0.3;
  room.add(lathe([[0, 0], [0.115, 0], [0.126, 0.01], [0.15, potH - 0.03], [0.155, potH], [0.143, potH], [0.139, potH - 0.03], [0, potH - 0.03]], 48, true), M.whitePot, at(x, 0, z));
  room.add(new THREE.CircleGeometry(0.139, 32).rotateX(-Math.PI / 2), M.soil, at(x, potH - 0.028, z));
  ao.flat(x, 0, z, 0.26, 0.26, { r: 0.13, soft: 0.1, o: 0.5 });
  const rand = makeRandom(6161);
  let V = (px, py, pz) => new THREE.Vector3(px, py, pz);
  const up = V(0, 1, 0);
  return mover(parent, 'fig', [x, potH - 0.03, z], (kit) => {
    // The trunk stands straight beside the projector's picture and leans into the room only
    // above it; three short branches leave it near the top. `low` is the share of a limb's
    // leaves that sit below the crown.
    const V0 = V;
    { const squash = 0.95; V = (px, py, pz) => V0(px, py * squash, pz); } // kept under the top of the wide view
    const limbs = [
      { curve: new THREE.CatmullRomCurve3([V(0, 0, 0), V(0.02, 0.5, 0.01), V(0.03, 1.0, 0.0), V(0.0, 1.38, 0.02), V(-0.08, 1.72, 0.03)]), r0: 0.02, r1: 0.011, from: 0.5, leaves: 24 },
      { curve: new THREE.CatmullRomCurve3([V(0.03, 1.22, 0.02), V(0.1, 1.42, 0.1), V(0.15, 1.64, 0.16)]), r0: 0.011, r1: 0.008, from: 0.3, leaves: 9 },
      { curve: new THREE.CatmullRomCurve3([V(0.01, 1.34, 0.02), V(-0.1, 1.5, -0.04), V(-0.26, 1.7, -0.08)]), r0: 0.011, r1: 0.008, from: 0.5, leaves: 9 },
      { curve: new THREE.CatmullRomCurve3([V(0.02, 1.05, 0.01), V(0.06, 1.2, 0.12), V(0.07, 1.4, 0.2)]), r0: 0.01, r1: 0.007, from: 0.35, leaves: 6 },
    ];
    // Below this height a leaf that reached towards the far wall or into the room would stand
    // in front of the projector's picture in the wide view, so the low leaves keep to the side
    // of the trunk that faces the visitor and the wall.
    const CLEAR = 1.44;
    V = V0;
    let n = 0;
    for (const limb of limbs) {
      const tube = new THREE.TubeGeometry(limb.curve, 40, 1, 8, false);
      // The tube is made one unit thick and thinned towards its top.
      const pos = tube.attributes.position, centre = V(0, 0, 0), p = V(0, 0, 0);
      for (let i = 0; i < pos.count; i++) {
        const t = Math.floor(i / 9) / 40;
        limb.curve.getPointAt(t, centre);
        p.fromBufferAttribute(pos, i).sub(centre).multiplyScalar(limb.r0 + (limb.r1 - limb.r0) * t).add(centre);
        pos.setXYZ(i, p.x, p.y, p.z);
      }
      tube.computeVertexNormals();
      kit.add(tube, M.bark);
      // Leaves go round the limb in a spiral, bigger and flatter low down, smaller and more
      // upright at the top.
      for (let i = 0; i < limb.leaves; i++, n++) {
        const t = limb.from + (1 - limb.from) * (i / (limb.leaves - 1));
        const at3 = limb.curve.getPoint(t), tangent = limb.curve.getTangent(t);
        const high = i / (limb.leaves - 1), low = at3.y < CLEAR;
        // Low on the tree the spiral is folded into the quarter that faces the visitor.
        const a = low ? 0.1 + ((n * 0.618) % 1) * 1.5 : n * 2.4 + rand() * 0.5;
        const out = V(Math.cos(a), 0, Math.sin(a));
        const reach = out.clone().multiplyScalar(1 - 0.45 * high).add(tangent.clone().multiplyScalar(0.3 + 0.6 * high)).add(V(0, low ? -0.25 : 0.1 * (1 - high), 0)).normalize();
        const length = (low ? 0.27 : 0.36 - 0.1 * high) * (0.85 + rand() * 0.3);
        const stalk = at3.clone().addScaledVector(reach, 0.035);
        kit.add(new THREE.CylinderGeometry(0.004, 0.0045, 0.04, 6), M.stem, between(at3.toArray(), stalk.toArray()).matrix);
        // The upper face looks up and a little outward, so the room and the visitor see it.
        const face = up.clone().multiplyScalar(0.8).add(out.clone().multiplyScalar(low ? 0.45 : -0.15 + 0.5 * high)).add(V((rand() - 0.5) * 0.3, 0, (rand() - 0.5) * 0.3));
        kit.add(figLeafGeometry(rand() * 6, 0.06 + rand() * 0.1), M.figLeaf, leafMatrix(stalk, reach, face, length * 1.05, length));
      }
    }
  });
}

// The projector's console: a low black-topped cabinet with a slatted wooden front on thin legs.
function buildProjectorConsole(kit, M, ao) {
  const { x0, z0, z1, top } = PROJECTOR;
  const depth = ROOM.right - x0, len = z1 - z0, zc = (z0 + z1) / 2, xc = x0 + depth / 2, legs = 0.13;
  kit.add(rbox(depth + 0.012, 0.022, len + 0.012, 0.005, 2), M.blackPlastic, at(xc - 0.006, top - 0.011, zc));
  kit.add(rbox(depth - 0.02, top - 0.022 - legs, len - 0.02, 0.006, 2), M.blackPlastic, at(xc + 0.01, (top - 0.022 + legs) / 2, zc));
  // The slats: half-round strips down the front.
  const slatH = top - 0.022 - legs - 0.012, pitch = 0.034, count = Math.floor((len - 0.03) / pitch);
  for (let i = 0; i < count; i++) {
    const z = zc + (i - (count - 1) / 2) * pitch;
    kit.add(uvWorld(rbox(0.012, slatH, 0.024, 0.005, 2), 1.2, 0.6, 1, i * 0.13, 0.2), M.oak, at(x0 - 0.002, legs + 0.006 + slatH / 2, z));
  }
  for (const z of [z0 + 0.06, z1 - 0.06]) for (const x of [x0 + 0.04, ROOM.right - 0.05]) {
    kit.add(new THREE.CylinderGeometry(0.011, 0.009, legs, 12), M.blackMetal, at(x, legs / 2, z));
    ao.flat(x, 0, z, 0.024, 0.024, { r: 0.012, soft: 0.03, o: 0.5 });
  }
  ao.flat(xc, 0, zc, depth, len, { r: 0.02, soft: 0.16, o: 0.46 });
  ao.right(ROOM.right, top / 2, zc, len, top, { r: 0.03, soft: 0.14, o: 0.2 });
}

// The short-throw projector: a pale box close to the wall, its lens in a well on top.
// Returns where its light comes from.
function buildProjector(kit, M, ao, x, y, z) {
  const base = at(x, y, z, 0, -Math.PI / 2, 0); // its back, with the lens, is towards the wall
  kit.add(slab(0.36, 0.26, 0.1, 0.03, 0.006), M.white, inside(base, 0, 0.056, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.add(puck(0.014, 0.008, 0.002, 14), M.rubber, inside(base, sx * 0.14, 0, sz * 0.09));
  kit.add(slab(0.16, 0.09, 0.006, 0.02, 0.001), M.blackPlastic, inside(base, 0, 0.107, -0.06));
  kit.add(new THREE.SphereGeometry(0.03, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), M.lens, inside(base, 0, 0.104, -0.06, 0, 0, 0, 1, 0.5, 1));
  kit.add(rbox(0.2, 0.05, 0.004, 0.002, 1), M.darkKeyAlt, inside(base, 0, 0.056, 0.13));
  // site: the projector is switched on: a small bright spot in the middle of the lens.
  const lamp = M.make('projector-lamp', { color: '#17120c', roughness: 0.4, emissive: '#ffe9c4', emissiveIntensity: 1 });
  lamp.userData.castShadow = false;
  kit.add(new THREE.SphereGeometry(0.014, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), lamp, inside(base, 0, 0.1125, -0.06, 0, 0, 0, 1, 0.55, 1));
  ao.flat(x, y, z, 0.26, 0.36, { r: 0.03, soft: 0.04, o: 0.5 });
  const lens = new THREE.Vector3(0, 0.11, -0.06).applyMatrix4(base);
  return {
    position: lens, lamp, lens: [lens.x, y + 0.108, lens.z],
    box: new THREE.Box3(new THREE.Vector3(x - 0.13, y, z - 0.18), new THREE.Vector3(x + 0.13, y + 0.122, z + 0.18)),
    foot: [x, y, z],
  };
}

// A few DVD cases on the projector's console: a small pile lying flat with their spines to
// the room, and two standing against the wall with their fronts out. `wall` is the right
// wall's own frame at the console's far end (x runs towards the visitor, z out of the wall).
function buildDvds(kit, M, ao, wall, top) {
  const W = 0.136, H = 0.19, T = 0.015;
  // One case, standing in its own xy plane and facing +z, its foot at the origin: a black
  // shell, the printed sleeve on its front, and the sleeve's spine on its left edge.
  const dvd = (place, film) => {
    kit.add(rbox(W, H, T, 0.003, 2), M.blackPlastic, inside(place, 0, H / 2, 0));
    const part = (g, u0, u1, matrix) => {
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, (film + u0 + uv.getX(i) * (u1 - u0)) / DVDS.cells);
      kit.add(g, M.dvdCovers, matrix);
    };
    part(new THREE.PlaneGeometry(W - 0.008, H - 0.008), DVDS.spine, 1, inside(place, 0.002, H / 2, T / 2 + 0.0004));
    part(new THREE.PlaneGeometry(T - 0.003, H - 0.008), 0, DVDS.spine, inside(place, -W / 2 - 0.0004, H / 2, 0, 0, -Math.PI / 2, 0));
  };
  // The pile, at the far end: each case lies on its back, turned so its spine faces the room.
  const pile = [[0.13, 0.2, 0.06, 2], [0.135, 0.205, -0.1, 0], [0.128, 0.198, 0.16, 3]];
  pile.forEach(([lx, lz, turn, film], i) => {
    dvd(inside(wall, lx, top + T / 2 + i * (T + 0.0006), lz, 0, 0, 0).multiply(at(0, 0, 0, 0, Math.PI / 2 + turn, 0)).multiply(at(0, 0, H / 2, -Math.PI / 2, 0, 0)), film);
  });
  const foot = new THREE.Vector3(0.13, top, 0.2).applyMatrix4(wall);
  ao.flat(foot.x, top, foot.z, H, W, { r: 0.006, soft: 0.022, o: 0.5 });
  // Two standing at the near end, leaning back on the wall, one a little turned.
  for (const [lx, turn, film] of [[1.0, 0.04, 1], [1.15, -0.1, 2]]) {
    dvd(inside(wall, lx, top, 0.035, -0.13, turn, 0), film);
    const p = new THREE.Vector3(lx, top, 0.03).applyMatrix4(wall);
    ao.flat(p.x, top, p.z, 0.03, W, { r: 0.004, soft: 0.02, o: 0.5 });
  }
}

// What the projector throws on the wall. It is drawn as light
// (it does not take the room's light), so it shows by day and glows in the evening.
// site: the projector is always on. Its picture is drawn by a small shader of its own, so that
// it can also play the projector's start-up: the lamp warming (a dim warm white), a test card
// out of focus, the focus pulled sharp, then its bare light. `start` holds where that has got to
// (gain: how bright; white: how much of it is plain lamp light and not the test card; blur: how far out of focus) and refresh() writes it, with the light's own
// numbers, to everything the projector lights: the picture, its day twin, the beam, the lens.
// At rest (Vishesh, 25 Dec 2026) it shows no picture, only light: sun through leaves, as it falls
// on a wall. `rest` is how much of that there is (1 at rest, 0 while a film starts), and sway(seconds)
// moves the leaves. Its colours come with the light: a late, warm sun by day, embers in the evening.
function buildProjection(parent, projector) {
  const { z0, z1, y0, y1 } = PROJECTOR.picture;
  const testCanvas = makeCanvas(1024, 576), testCtx = testCanvas.getContext('2d');
  paintTestCard(testCtx);
  paintLensEdge(testCtx, 1024, 576);
  const test = toTexture(testCanvas, { anisotropy: 4 });
  const shared = { uTest: { value: test }, uGain: { value: 1 }, uWhite: { value: 0 }, uBlur: { value: 0 }, uRest: { value: 1 }, uTime: { value: 40 }, uSun: { value: new THREE.Color() }, uShade: { value: new THREE.Color() }, uCast: { value: 0 } };
  const make = (name, rest, extra) => {
    const material = new THREE.ShaderMaterial(Object.assign({
      name,
      uniforms: Object.assign({ uColor: { value: new THREE.Color(1, 1, 1) }, uOpacity: { value: 1 } }, shared),
      vertexShader: /* glsl */`
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uTest;
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform float uGain;
        uniform float uWhite;
        uniform float uBlur;
        uniform float uRest;
        uniform float uTime;
        uniform vec3 uSun;
        uniform vec3 uShade;
        uniform float uCast;
        varying vec2 vUv;
        ${LEAVES}
        // Out of focus: a smaller copy of the picture (a mip level), taken at five places.
        vec4 soft(sampler2D picture, vec2 uv) {
          if (uBlur < 0.01) return texture2D(picture, uv);
          vec2 d = vec2(0.0035, 0.006) * uBlur;
          return (texture2D(picture, uv, uBlur) * 2.0 + texture2D(picture, uv + d, uBlur) + texture2D(picture, uv - d, uBlur)
            + texture2D(picture, uv + vec2(d.x, -d.y), uBlur) + texture2D(picture, uv - vec2(d.x, -d.y), uBlur)) / 6.0;
        }
        void main() {
          // While the lamp warms or the picture is out of focus its own soft edge is lost, so the
          // edge is made here: rounded, and softer the further out of focus it is.
          vec2 side = abs(vUv - 0.5) * vec2(1.7778, 1.0) - vec2(0.8889, 0.5) + 0.075;
          float past = length(max(side, 0.0)) + min(max(side.x, side.y), 0.0);
          float frame = mix(1.0, 1.0 - smoothstep(0.075 - 0.02 - 0.014 * uBlur, 0.07, past), min(1.0, max(uBlur, uWhite)));
          vec4 shown = soft(uTest, vUv);
          vec3 lamp = vec3(1.0, 0.9, 0.74) * 0.6;
          vec4 film = vec4(mix(shown.rgb, lamp, uWhite) * uColor, mix(shown.a, 1.0, min(1.0, max(uBlur, uWhite))) * frame * uOpacity * uGain);
          if (uRest > 0.0) {
            // No frame to it: the light thins out toward the edges of what the projector reaches.
            float light = leaves(vUv);
            vec2 edge = smoothstep(vec2(0.0), vec2(0.2, 0.28), vUv) * smoothstep(vec2(0.0), vec2(0.2, 0.28), 1.0 - vUv);
            float reach = edge.x * edge.y;
            REST
            film = mix(film, rest, uRest);
          }
          gl_FragColor = film;
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false,
    }, extra));
    material.fragmentShader = material.fragmentShader.replace('REST', rest);
    return material;
  };
  // The first sheet lays the shade between the patches on the wall, the second adds the light.
  const material = make('projection', 'vec4 rest = vec4(uShade, uCast * reach * (1.0 - light));', {});
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, y1 - y0), material);
  mesh.name = 'projection';
  mesh.position.set(ROOM.right - 0.004, (y0 + y1) / 2, (z0 + z1) / 2);
  mesh.rotation.y = -Math.PI / 2;
  mesh.renderOrder = 1;
  parent.add(mesh);
  // By day a projector cannot darken a sunlit wall: the same picture, only added as light.
  const wash = make('projection-day', 'vec4 rest = vec4(uSun, light * reach);', { blending: THREE.AdditiveBlending });
  wash.uniforms.uColor.value.setRGB(0, 0, 0);
  const washMesh = new THREE.Mesh(mesh.geometry, wash);
  washMesh.name = 'projection-day';
  washMesh.position.copy(mesh.position);
  washMesh.position.x -= 0.001;
  washMesh.rotation.y = -Math.PI / 2;
  washMesh.renderOrder = 1.5;
  parent.add(washMesh);
  const corners = [[z0, y1], [z1, y1], [z1, y0], [z0, y0]].map(([z, y]) => [ROOM.right - 0.004, y, z]);

  // The beam: a very faint fan of light from the lens up to the picture's lower edge,
  // brightest near the lens, drawn as light and fading to nothing at both sides and at its far
  // end, so it has no edges. (Only the fan's underside is drawn: its other sides lie in front
  // of the picture and would wash it out.)
  const beamGeometry = new THREE.BufferGeometry();
  const apex = projector.position, points = [], shades = [], faces = [];
  {
    const a = new THREE.Vector3(...corners[3]).add(new THREE.Vector3(-0.006, 0.02, 0.03));
    const b = new THREE.Vector3(...corners[2]).add(new THREE.Vector3(-0.006, 0.02, -0.03));
    const LONG = 8, WIDE = 12, end = new THREE.Vector3(), spot = new THREE.Vector3();
    for (let i = 0; i <= LONG; i++) for (let j = 0; j <= WIDE; j++) {
      const t = i / LONG, s = j / WIDE;
      spot.copy(apex).lerp(end.copy(a).lerp(b, s), t);
      const shade = Math.pow(1 - t, 1.3) * Math.pow(Math.sin(Math.PI * s), 1.4);
      points.push(spot.x, spot.y, spot.z);
      shades.push(shade, shade, shade);
      if (i < LONG && j < WIDE) { const k = i * (WIDE + 1) + j, up = k + WIDE + 1; faces.push(k, k + 1, up, k + 1, up + 1, up); }
    }
    beamGeometry.setIndex(faces);
  }
  beamGeometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  beamGeometry.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
  const beam = new THREE.MeshBasicMaterial({ name: 'projector-beam', vertexColors: true, color: 0x000000, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const beamMesh = new THREE.Mesh(beamGeometry, beam);
  beamMesh.name = 'projector-beam';
  beamMesh.renderOrder = 1.6;
  parent.add(beamMesh);

  const lit = { color: new THREE.Color(1, 1, 1), opacity: 1, wash: new THREE.Color(0, 0, 0), beam: 0, lens: 1 };
  const start = { gain: 1, white: 1, blur: 0, rest: 1 };
  const warm = new THREE.Color(1.0, 0.9, 0.74);
  function refresh() {
    material.uniforms.uColor.value.copy(lit.color);
    material.uniforms.uOpacity.value = lit.opacity;
    wash.uniforms.uColor.value.copy(lit.wash);
    shared.uGain.value = start.gain; shared.uWhite.value = start.white; shared.uBlur.value = start.blur; shared.uRest.value = start.rest;
    beam.color.copy(warm).multiplyScalar(lit.beam * start.gain);
    beamMesh.visible = lit.beam * start.gain > 0.0005;
    projector.lamp.emissiveIntensity = lit.lens * (0.35 + 0.65 * Math.min(1, start.gain * 1.6));
  }
  return {
    material, wash, centre: mesh.position.clone(), corners, start, refresh,
    sway(seconds) { shared.uTime.value = seconds % 3600; },
    leaves(sun, shade, cast) { shared.uSun.value.copy(sun); shared.uShade.value.copy(shade); shared.uCast.value = cast; },
    // The light's own numbers (see lightPresets): the picture's colour and strength, its day
    // twin, the beam and the lens.
    light(color, opacity, washColor, beamStrength, lens) {
      lit.color.copy(color); lit.opacity = opacity; lit.wash.copy(washColor); lit.beam = beamStrength; lit.lens = lens;
      refresh();
    },
  };
}

// The floor lamp by the near end of the sofa: a round black foot, a thin stem and a linen drum
// shade. Off by day; in the evening it is what lights the near left corner. Returns where its
// light sits.
function buildFloorLamp(kit, M, ao) {
  const { x, z, shade } = FLOOR_LAMP;
  const h = 0.25, r0 = 0.14, r1 = 0.115; // the shade: height, radius at its foot and at its top
  kit.add(puck(0.14, 0.022, 0.008, 48), M.lampBlack, at(x, 0, z));
  kit.add(new THREE.CylinderGeometry(0.009, 0.009, shade - 0.02, 12), M.lampBlack, at(x, (shade + 0.02) / 2, z));
  const drum = new THREE.CylinderGeometry(r1, r0, h, 56, 1, true);
  const uv = drum.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * Math.PI * r0 / 0.045, uv.getY(i) * h / 0.045);
  kit.add(drum, M.lampShade, at(x, shade, z));
  // The wire ring and spokes that hold the shade, and the bulb.
  kit.add(new THREE.TorusGeometry(r1 - 0.002, 0.0025, 6, 48).rotateX(Math.PI / 2), M.lampBlack, at(x, shade + h / 2 - 0.004, z));
  for (let i = 0; i < 3; i++) kit.add(new THREE.CylinderGeometry(0.002, 0.002, r1 * 2, 6).rotateZ(Math.PI / 2), M.lampBlack, at(x, shade + h / 2 - 0.02, z, 0, i * Math.PI / 3, 0));
  kit.add(new THREE.SphereGeometry(0.034, 24, 16), M.bulb, at(x, shade - 0.02, z));
  ao.flat(x, 0, z, 0.28, 0.28, { r: 0.14, soft: 0.05, o: 0.5 });
  // The pool of warm light it throws on the floor and the rug's near corner: a soft round
  // glow just above the floor, added as light. The lamp's real light has no shadows and falls
  // off slowly, so on its own it warms the whole corner a little and marks no place; this
  // gives it one. Unlit by day.
  const glow = makeCanvas(256, 256), g = glow.getContext('2d');
  const fade = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  fade.addColorStop(0, 'rgba(255, 190, 120, 1)'); fade.addColorStop(0.28, 'rgba(255, 180, 110, 0.6)');
  fade.addColorStop(0.62, 'rgba(255, 170, 100, 0.18)'); fade.addColorStop(1, 'rgba(255, 170, 100, 0)');
  g.fillStyle = fade; g.fillRect(0, 0, 256, 256);
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ name: 'lamp-pool', map: toTexture(glow), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }),
  );
  pool.name = 'lamp-pool';
  pool.position.set(x + 0.4, 0.02, z - 0.1);
  pool.renderOrder = 1;
  return { position: new THREE.Vector3(x, shade, z), pool };
}

// Dust in the window light: a few dozen soft specks that drift. Returns the points and a
// function that moves them.
function buildDust(parent) {
  const N = 110, rand = makeRandom(9090);
  const home = new Float32Array(N * 3), phase = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    home[i * 3] = ROOM.left + 0.3 + rand() * 2.6;
    home[i * 3 + 1] = 0.35 + rand() * 1.6;
    home[i * 3 + 2] = WIN.z0 + 0.1 + rand() * (WIN.z1 - WIN.z0);
    phase[i] = rand() * 40;
  }
  const dot = makeCanvas(32, 32), ctx = dot.getContext('2d');
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 32, 32);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(home.slice(), 3));
  const material = new THREE.PointsMaterial({
    name: 'dust', map: toTexture(dot), size: 0.011, sizeAttenuation: true, transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending, color: '#fff1d6',
  });
  const points = new THREE.Points(geometry, material);
  points.name = 'dust';
  parent.add(points);
  const pos = geometry.attributes.position;
  function drift(seconds) {
    for (let i = 0; i < N; i++) {
      const t = seconds * 0.11 + phase[i];
      pos.setXYZ(i,
        home[i * 3] + Math.sin(t * 0.7) * 0.12 + Math.sin(t * 1.9) * 0.03,
        home[i * 3 + 1] + Math.sin(t * 0.5 + 2) * 0.1 - ((seconds * 0.006 + phase[i]) % 0.3),
        home[i * 3 + 2] + Math.cos(t * 0.6) * 0.1);
    }
    pos.needsUpdate = true;
  }
  return { material, points, drift };
}

// ---------------------------------------------------------------------------------------------
// Light
// ---------------------------------------------------------------------------------------------

// The surroundings the materials reflect and are softly lit by: a rough painting of the room
// itself (bright window on the left, the glass door in the far wall, pale walls, dark floor),
// made as a small high-range picture. three.js blurs it for rough surfaces on its own. It
// only holds the big shapes of the room, so it is right enough from anywhere in it; every
// lamp is a real light instead.
function paintSurroundings(mode) {
  const W = 256, H = 128;
  const data = new Uint16Array(W * H * 4);
  const eye = new THREE.Vector3(0, 1.15, 2.6);
  const box = { x0: ROOM.left, x1: ROOM.right, y0: 0, y1: ROOM.height, z0: 0, z1: ROOM.front };
  const day = mode === 'day';
  const wall = new THREE.Color(PALETTE.wall), floor = new THREE.Color(PALETTE.floor);
  const sky = day ? new THREE.Color(3.4, 3.6, 3.9) : new THREE.Color(0.05, 0.085, 0.2);
  const level = day ? 1 : 0.035;
  const dir = new THREE.Vector3(), hit = new THREE.Vector3(), c = new THREE.Color();
  const half = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < H; j++) {
    const lat = ((j + 0.5) / H - 0.5) * Math.PI;
    for (let i = 0; i < W; i++) {
      const lon = ((i + 0.5) / W - 0.5) * Math.PI * 2;
      dir.set(Math.cos(lon) * Math.cos(lat), Math.sin(lat), Math.sin(lon) * Math.cos(lat));
      // Which face of the room box does this direction see?
      const tx = dir.x < 0 ? (box.x0 - eye.x) / dir.x : (box.x1 - eye.x) / dir.x;
      const ty = dir.y < 0 ? (box.y0 - eye.y) / dir.y : (box.y1 - eye.y) / dir.y;
      const tz = dir.z < 0 ? (box.z0 - eye.z) / dir.z : (box.z1 - eye.z) / dir.z;
      const t = Math.min(tx, ty, tz);
      hit.copy(eye).addScaledVector(dir, t);
      if (t === ty) {
        if (dir.y < 0) c.copy(floor).multiplyScalar(0.7 * level * (1 + (day ? 1.2 : 0) * Math.exp(-Math.pow((hit.x + 0.6) / 1.3, 2))));
        else c.copy(wall).multiplyScalar(0.62 * level);
      } else if (t === tx && dir.x < 0) {
        // The window wall: the window itself is the sky, the wall round it is in shade.
        const ez = Math.min(hit.z - WIN.z0, WIN.z1 - hit.z), ey = Math.min(hit.y - WIN.y0, WIN.y1 - hit.y);
        c.copy(wall).multiplyScalar(0.4 * level).lerp(sky, THREE.MathUtils.smoothstep(Math.min(ez, ey), -0.12, 0.12));
      } else if (t === tz && dir.z < 0) {
        // The far wall, with the glass door in it.
        const ex = Math.min(hit.x - DOOR.x0, DOOR.x1 - hit.x), ey = DOOR.y1 - hit.y;
        c.copy(wall).multiplyScalar(0.55 * level).lerp(sky, 0.7 * THREE.MathUtils.smoothstep(Math.min(ex, ey), -0.1, 0.1));
      } else {
        // The right wall and the wall behind the viewer catch the window light.
        c.copy(wall).multiplyScalar(0.66 * level);
      }
      const k = (j * W + i) * 4;
      data[k] = half(c.r); data[k + 1] = half(c.g); data[k + 2] = half(c.b); data[k + 3] = half(1);
    }
  }
  const texture = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// The picture the sun light shines through: the three window panes as the sun sees them,
// well blurred (the day is a little overcast), with some shade from the trees outside. This
// is what makes daylight fall in a soft window-shaped patch without the wall casting a shadow.
function drawWindowCookie(sun) {
  const S = 512;
  const canvas = makeCanvas(S, S);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, S, S);
  const eye = new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(sun.angle) * 2, 1, 1, 100);
  eye.position.copy(sun.position);
  eye.lookAt(sun.target.position);
  eye.updateMatrixWorld();
  const { z0, z1, y0, y1, side } = WIN;
  const bar = 0.05, half = 0.022, x = ROOM.left - 0.15;
  const panes = [[z0 + bar, z0 + side - half], [z0 + side + half, z1 - side - half], [z1 - side + half, z1 - bar]];
  const v = new THREE.Vector3();
  const FAR = 4000; // shapes are drawn off-canvas and only their blurred shadow lands on it
  ctx.shadowColor = '#fff';
  ctx.shadowBlur = 15;
  ctx.shadowOffsetX = FAR;
  ctx.fillStyle = '#fff';
  for (const [za, zb] of panes) {
    ctx.beginPath();
    [[za, y0 + bar], [zb, y0 + bar], [zb, y1 - bar], [za, y1 - bar]].forEach(([pz, py], i) => {
      v.set(x, py, pz).project(eye);
      const px = (v.x * 0.5 + 0.5) * S - FAR, pyy = (1 - (v.y * 0.5 + 0.5)) * S;
      if (i === 0) ctx.moveTo(px, pyy); else ctx.lineTo(px, pyy);
    });
    ctx.closePath();
    ctx.fill();
  }
  // Soft shade from leaves outside.
  const rand = makeRandom(31);
  ctx.shadowColor = 'rgba(0,0,0,0.3)';
  ctx.shadowBlur = 30;
  ctx.fillStyle = '#000';
  for (let i = 0; i < 18; i++) {
    ctx.beginPath();
    ctx.ellipse(S * (0.15 + rand() * 0.7) - FAR, S * (0.3 + rand() * 0.4), 14 + rand() * 30, 9 + rand() * 20, rand() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTexture(canvas, { anisotropy: 1 });
}

const color = (hex) => new THREE.Color(hex);
const rgb = (r, g, b) => new THREE.Color(r, g, b);

// Every number and colour that differs between day and evening, in one place.
// The `look` entries are for the finish pass (see finish.js); the page hands them over as is.
function lightPresets() {
  return {
    day: {
      // The day is overcast but it has a direction: the window is the key, warm where it
      // lands and cool in the shade, and the fills are kept well under it.
      sunColor: color('#ffe9cc'), sun: 6.0,                 // the bright patch of cloud, through the panes
      skyColor: color('#eef0ee'), sky: 1.6,                 // wide soft light from the window side
      windowColor: color('#e9eef6'), windowFill: 6.5,       // soft light spreading in from the window
      doorColor: color('#e9eef6'), doorFill: 4.6,           // and from the balcony door
      hemiSky: color('#e6e8ee'), hemiGround: color('#d2aa84'), hemi: 0.4,
      fillColor: color('#fff0dc'), fill: 0.26,              // from the rest of the flat, behind the visitor
      env: 0.32,
      lanternColor: color('#ffbd7d'), lantern: 0, lanternFill: 0, lanternGlow: 0,
      lampColor: color('#ffb469'), lamp: 0, bulb: 0, inner: 0,
      floorLampColor: color('#ffb872'), floorLamp: 0, floorLampGlow: 0, floorLampPool: 0, figLift: 0,
      screenColor: color('#8fb0f0'), screenLight: 0, screen: 0.85, laptop: 0.5,
      // By day the picture is the card itself at a little over half strength (so the navy and the
      // orange keep their colour and the small line can be read) with the same picture added as light.
      projection: rgb(0.95, 1.0, 1.16), projectionOpacity: 0.8, projectionWash: rgb(0.45, 0.45, 0.45),
      leafSun: rgb(0.95, 0.68, 0.34), leafShade: rgb(0.16, 0.14, 0.15), leafCast: 0.4, // at rest: sun through leaves
      beam: 0.022, lensLight: 0.9,                           // the projector's fan of light and its lit lens
      // The glow round the thing to click: on a sunlit wall added light hardly shows, so by day it
      // is stronger and a hair of shade is laid just outside it to give the ring an edge.
      glow: 0.72, glowShade: 0.14,
      noteLift: 0.3, chairShine: 1,
      steam: 0.34,
      ceiling: 0.2, sheer: 0.3, outdoor: 0.45, dust: 0.22,
      skyTop: rgb(0.8, 0.9, 1.05), skyHorizon: rgb(1.2, 1.26, 1.32), skyGlow: rgb(0, 0, 0), skyCloud: rgb(1.55, 1.55, 1.52),
      outsideFar: rgb(0.92, 1.0, 1.1), outsideMid: rgb(1.0, 0.96, 0.88), outsideNear: rgb(0.9, 0.96, 0.84),
      sign: rgb(1, 1, 1), signLights: rgb(0, 0, 0), outsideLights: rgb(0, 0, 0),
      lookGlow: 0.05, lookVignette: 0.26, lookSaturation: 1.06, lookContrast: 1.05,
    },
    evening: {
      sunColor: color('#ffe9c8'), sun: 0,
      skyColor: color('#5d7cc6'), sky: 0.7,
      windowColor: color('#6c8bd6'), windowFill: 2.6,
      doorColor: color('#6c8bd6'), doorFill: 1.0,
      hemiSky: color('#566aa2'), hemiGround: color('#5e4634'), hemi: 0.95,
      fillColor: color('#8f96c0'), fill: 0.5,
      env: 2.2,
      lanternColor: color('#ffbd7d'), lantern: 2.8, lanternFill: 2.4, lanternGlow: 1.15,
      lampColor: color('#ffb469'), lamp: 1.5, bulb: 6, inner: 2.4,
      floorLampColor: color('#ffb872'), floorLamp: 4.6, floorLampGlow: 0.7, floorLampPool: 0.3, figLift: 0.16,
      screenColor: color('#8fb0f0'), screenLight: 1.0, screen: 1.0, laptop: 0.7,
      projection: rgb(1.5, 1.5, 1.5), projectionOpacity: 1, projectionWash: rgb(0, 0, 0),
      leafSun: rgb(0.62, 0.32, 0.12), leafShade: rgb(0.02, 0.015, 0.03), leafCast: 0.35,
      beam: 0.05, lensLight: 2.6,
      glow: 0.35, glowShade: 0,
      noteLift: 0.04, chairShine: 0.3,
      steam: 0.2,
      ceiling: 0.02, sheer: 0.03, outdoor: 0.012, dust: 0,
      skyTop: rgb(0.03, 0.055, 0.15), skyHorizon: rgb(0.16, 0.2, 0.38), skyGlow: rgb(0.75, 0.32, 0.12), skyCloud: rgb(0.07, 0.09, 0.19),
      outsideFar: rgb(0.035, 0.045, 0.09), outsideMid: rgb(0.04, 0.048, 0.09), outsideNear: rgb(0.014, 0.019, 0.03),
      sign: rgb(0.03, 0.03, 0.04), signLights: rgb(2.2, 1.3, 0.55), outsideLights: rgb(1.6, 1.0, 0.5),
      lookGlow: 0.12, lookVignette: 0.26, lookSaturation: 1.06, lookContrast: 1.06,
    },
  };
}

function blendPresets(a, b, t, out, keys) {
  for (const key of keys) {
    if (a[key].isColor) out[key] = (out[key] || new THREE.Color()).lerpColors(a[key], b[key], t);
    else out[key] = a[key] + (b[key] - a[key]) * t;
  }
  return out;
}

// Builds every light and returns apply(state, mode), which sets them all from one preset.
// All the lights stay in the scene all the time: one that is off has strength 0. That way
// the set of lights never changes and three.js never has to rebuild a shader on a switch.
// The things that move are too small to change the shadows, so each shadow picture is drawn
// once and kept. Call invalidateShadows() after moving anything big, and after the browser
// has lost and restored its graphics context (the kept pictures are gone then).
function buildLights(scene, M, refs, quality) {
  const winCentre = new THREE.Vector3(ROOM.left - 0.15, (WIN.y0 + WIN.y1) / 2, (WIN.z0 + WIN.z1) / 2);

  // Sun: a far-away spot light with no fall-off, shining through the picture of the panes.
  const sunDir = new THREE.Vector3(1, -0.52, 0.06).normalize();
  const SUN_FAR = 40; // far enough that the rays are close to parallel
  const sun = new THREE.SpotLight(0xffffff, 1, 0, Math.atan(1.75 / SUN_FAR), 0.02, 0);
  sun.position.copy(winCentre).addScaledVector(sunDir, -SUN_FAR);
  sun.target.position.copy(winCentre).addScaledVector(sunDir, 3);
  sun.map = drawWindowCookie(sun);
  sun.castShadow = true;
  sun.shadow.mapSize.set(quality.sunMap, quality.sunMap);
  sun.shadow.camera.near = SUN_FAR - 3;
  sun.shadow.camera.far = SUN_FAR + 9;
  sun.shadow.bias = -0.00012;
  sun.shadow.normalBias = 0.004;
  sun.shadow.radius = 9 * quality.sunMap / 2048;

  // Sky: a wide light from the window and door side. The walls cast no shadows, so they never
  // block it, and its shadows are blurred wide: this is the "large soft window light".
  const skyDir = new THREE.Vector3(0.52, -0.76, 0.34).normalize();
  const sky = new THREE.DirectionalLight(0xffffff, 1);
  const skyAim = new THREE.Vector3(0, 0.8, 2.3);
  sky.position.copy(skyAim).addScaledVector(skyDir, -7);
  sky.target.position.copy(skyAim);
  sky.castShadow = true;
  sky.shadow.mapSize.set(quality.skyMap, quality.skyMap);
  Object.assign(sky.shadow.camera, { left: -4.2, right: 4.2, top: 4.2, bottom: -4.2, near: 1, far: 14 });
  sky.shadow.bias = -0.0003;
  sky.shadow.normalBias = 0.014;
  sky.shadow.radius = 11 * quality.skyMap / 2048;

  // The window and the door as wide soft sources: the wrap of light on things near them.
  const windowLight = new THREE.SpotLight(0xffffff, 1, 0, 1.35, 1, 2);
  windowLight.position.set(ROOM.left + 0.02, winCentre.y, winCentre.z);
  windowLight.target.position.set(ROOM.left + 4, winCentre.y - 1.0, winCentre.z);
  const doorLight = new THREE.SpotLight(0xffffff, 1, 0, 1.3, 1, 2);
  doorLight.position.set((DOOR.x0 + DOOR.x1) / 2, 1.25, 0.03);
  doorLight.target.position.set((DOOR.x0 + DOOR.x1) / 2 + 0.3, 0.3, 3.6);

  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);

  // The rest of the flat, behind the visitor, lights what faces them: a soft fill with no shadows.
  const fill = new THREE.DirectionalLight(0xffffff, 1);
  fill.position.set(0.4, 2.3, 7.5);
  fill.target.position.set(0, 1.0, 0);

  // The paper lantern: the main warm light of the evening, with soft shadows of its own.
  // It falls off more gently than a bare point would: the real thing is a globe half a metre
  // across, and a point that close to the corner burns the two walls beside it white.
  const lantern = new THREE.PointLight(0xffffff, 1, 0, 1.4);
  lantern.position.copy(refs.lantern.position);
  lantern.castShadow = quality.lanternShadow !== false;
  lantern.shadow.mapSize.set(quality.lanternMap, quality.lanternMap);
  lantern.shadow.camera.near = refs.lantern.radius + 0.06;
  lantern.shadow.camera.far = 10;
  lantern.shadow.bias = -0.003;
  lantern.shadow.normalBias = 0.03;
  lantern.shadow.radius = 44 * quality.lanternMap / 1024; // about two and a half degrees wide

  // The lantern's light coming back off the walls and ceiling: a warm light with no shadows
  // over the middle of the room, which makes the pool of warm light on the coffee table and
  // the rug in the evening.
  const lanternFill = new THREE.PointLight(0xffffff, 1, 7, 2);
  lanternFill.position.set(0.35, 1.7, 2.0);

  // The desk lamp: a spot with soft shadows, and its light coming back off the white top.
  const lamp = new THREE.SpotLight(0xffffff, 1, 4, 0.95, 0.9, 2);
  lamp.position.copy(refs.lamp.bulb);
  lamp.target.position.copy(refs.lamp.aim);
  lamp.castShadow = quality.lampShadow !== false;
  lamp.shadow.mapSize.set(quality.lampMap, quality.lampMap);
  lamp.shadow.camera.near = 0.04;
  lamp.shadow.camera.far = 4;
  lamp.shadow.bias = -0.0006;
  lamp.shadow.normalBias = 0.006;
  lamp.shadow.radius = 3.5 * quality.lampMap / 1024;

  // The floor lamp in the near left corner: warm light from inside its shade, all round. It
  // throws no shadows of its own (a second all-round shadow light would cost six more shadow
  // pictures); the sofa keeps the hand-placed shade under and behind it.
  const floorLamp = new THREE.PointLight(0xffffff, 1, 7.5, 1.5);
  floorLamp.position.copy(refs.floorLamp.position).add(new THREE.Vector3(0.12, 0.05, -0.1));

  // The screen lights what is in front of it: a wide, soft, blue wash.
  const screenLight = new THREE.SpotLight(0xffffff, 1, 3, 1.3, 1, 2);
  screenLight.position.copy(refs.screen.centre).addScaledVector(refs.screen.normal, 0.02);
  screenLight.target.position.copy(refs.screen.centre).addScaledVector(refs.screen.normal, 1).add(new THREE.Vector3(0, -0.5, 0));

  // Eleven lights in all. (Light off the floor, off the desk top and off the projector's picture
  // used to be three more; they are folded into the hemisphere light and the glow of things,
  // because every light is paid for in every material's shader.)
  scene.add(fill, fill.target, sun, sun.target, sky, sky.target, windowLight, windowLight.target, doorLight, doorLight.target, hemi,
    lantern, lanternFill, lamp, lamp.target, floorLamp, screenLight, screenLight.target);
  const shadowLights = [sun, sky, lantern, lamp].filter((light) => light.castShadow);
  for (const light of shadowLights) { light.shadow.autoUpdate = false; light.shadow.needsUpdate = true; }

  const surroundings = { day: paintSurroundings('day'), evening: paintSurroundings('evening') };

  function apply(s, mode, envScale = 1) {
    sun.color.copy(s.sunColor); sun.intensity = s.sun;
    sky.color.copy(s.skyColor); sky.intensity = s.sky;
    windowLight.color.copy(s.windowColor); windowLight.intensity = s.windowFill;
    doorLight.color.copy(s.doorColor); doorLight.intensity = s.doorFill;
    // (While the surroundings dip to swap, half way through a change of light, this makes up for them.)
    hemi.color.copy(s.hemiSky); hemi.groundColor.copy(s.hemiGround); hemi.intensity = s.hemi + (1 - envScale) * 0.3;
    fill.color.copy(s.fillColor); fill.intensity = s.fill;
    lantern.color.copy(s.lanternColor); lantern.intensity = s.lantern;
    lanternFill.color.copy(s.lanternColor); lanternFill.intensity = s.lanternFill;
    lamp.color.copy(s.lampColor); lamp.intensity = s.lamp;
    floorLamp.color.copy(s.floorLampColor); floorLamp.intensity = s.floorLamp;
    M.lampShade.emissiveIntensity = s.floorLampGlow;
    refs.floorLamp.pool.material.opacity = s.floorLampPool;
    refs.floorLamp.pool.visible = s.floorLampPool > 0.001;
    M.figLeaf.emissiveIntensity = s.figLift;
    M.stickyNotes.emissiveIntensity = s.noteLift;
    M.chairChrome.envMapIntensity = s.chairShine;
    refs.steam.material.uniforms.uOpacity.value = s.steam;
    screenLight.color.copy(s.screenColor); screenLight.intensity = s.screenLight;
    refs.screen.material.emissiveIntensity = s.screen;
    refs.laptop.material.emissiveIntensity = s.laptop;
    refs.projection.leaves(s.leafSun, s.leafShade, s.leafCast);
    refs.projection.light(s.projection, s.projectionOpacity, s.projectionWash, s.beam, s.lensLight);
    refs.glows.light(s.glow, s.glowShade);
    refs.dust.material.opacity = s.dust;
    M.bulb.emissiveIntensity = s.bulb;
    M.lampInner.emissiveIntensity = s.inner;
    M.lantern.emissiveIntensity = s.lanternGlow;
    M.ceiling.emissiveIntensity = s.ceiling;
    M.sheer.emissiveIntensity = s.sheer;
    M.stucco.emissiveIntensity = s.outdoor;
    M.concrete.emissiveIntensity = s.outdoor;
    const out = refs.outside;
    out.sky.uTop.value.copy(s.skyTop);
    out.sky.uHorizon.value.copy(s.skyHorizon);
    out.sky.uGlow.value.copy(s.skyGlow);
    out.sky.uCloud.value.copy(s.skyCloud);
    out.layers[0].color.copy(s.outsideFar);
    out.layers[1].color.copy(s.outsideMid);
    out.layers[2].color.copy(s.outsideNear);
    out.sign.day.color.copy(s.sign);
    out.sign.lit.color.copy(s.signLights);
    for (const glowing of out.lights) glowing.color.copy(s.outsideLights);
    scene.environment = surroundings[mode];
    scene.environmentIntensity = s.env * envScale;
  }

  function invalidateShadows() {
    for (const light of shadowLights) light.shadow.needsUpdate = true;
  }

  function dispose() {
    surroundings.day.dispose();
    surroundings.evening.dispose();
    sun.map.dispose();
    for (const light of shadowLights) light.shadow.dispose();
  }

  return { apply, invalidateShadows, dispose };
}

// ---------------------------------------------------------------------------------------------
// Things that answer the visitor's mouse
// ---------------------------------------------------------------------------------------------

// The light things in the room (plants, curtains, the lantern) swing a little when the mouse
// passes over them and then settle: each is a damped spring on two small angles about its
// pivot. This keeps them all, finds the one under a ray, pushes it and moves time on.
// With `still` there is no time, so a push simply holds the thing at the top of its swing.
function createNudges(still) {
  const things = [], byName = {}, blockers = [];
  const hit = new THREE.Vector3(), corner = new THREE.Vector3();
  const shapes = new THREE.Raycaster(); // site: for solidAt's closer look
  let active = false;

  const settle = (t) => {
    // Curtains hang flat on their wall, so they only swing along it.
    t.object.rotation.set(t.restX + t.x, t.flat ? 0 : t.y, t.flat ? 0 : t.restZ + t.z);
  };

  // A thing is found by a few boxes stacked up its height, not one box round all of it: a
  // tree is a thin trunk under a wide crown, and one box would answer over a lot of bare wall.
  function slabBoxes(object, slabs) {
    object.updateMatrixWorld(true);
    const whole = new THREE.Box3().setFromObject(object);
    if (slabs <= 1) return [whole.expandByScalar(0.015)];
    const boxes = Array.from({ length: slabs }, () => new THREE.Box3());
    const height = Math.max(1e-6, whole.max.y - whole.min.y);
    object.traverse((part) => {
      const position = part.geometry && part.geometry.attributes.position;
      if (!position) return;
      for (let i = 0; i < position.count; i++) {
        corner.fromBufferAttribute(position, i).applyMatrix4(part.matrixWorld);
        boxes[Math.min(slabs - 1, Math.floor((corner.y - whole.min.y) / height * slabs))].expandByPoint(corner);
      }
    });
    return boxes.filter((box) => !box.isEmpty()).map((box) => box.expandByScalar(0.02));
  }

  // How far along the ray the nearest box of a list is entered, or Infinity.
  function reach(ray, boxes) {
    let nearest = Infinity;
    for (const box of boxes) if (ray.intersectBox(box, hit)) nearest = Math.min(nearest, hit.distanceTo(ray.origin));
    return nearest;
  }

  return {
    things,
    byName,
    // `hang`: the thing hangs below its pivot (a lantern) instead of standing on it (a plant).
    // `flat`: it only swings in the plane of the left wall. `max` is the widest swing in
    // radians (seen from about three metres; see push), `rate` how fast it swings, `damp`
    // how soon it settles, `slabs` how many boxes it is found by.
    add(name, object, { hang = false, flat = false, max = 0.05, rate = 6.5, damp = 0.16, slabs = 6 } = {}) {
      const boxes = slabBoxes(object, slabs);
      const whole = boxes.reduce((all, box) => all.union(box), new THREE.Box3());
      const thing = { name, object, boxes, centre: whole.getCenter(new THREE.Vector3()), sign: hang ? -1 : 1, flat, max, rate, damp, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, restX: 0, restZ: 0 };
      things.push(thing);
      byName[name] = thing;
      return thing;
    },
    // Solid furniture: it answers nothing itself, but a thing behind it is not found through it.
    block(min, max) { blockers.push(new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max))); },
    // How far along the ray the nearest piece of furniture or swinging thing is.
    // site: with `exact`, a swinging thing whose box the ray enters is then asked for its real
    // shape. A tree's crown is mostly air: its boxes hid the projector's link in the wide view
    // although no leaf is in the way.
    solidAt(ray, exact = false) {
      let nearest = reach(ray, blockers);
      for (const t of things) {
        let d = reach(ray, t.boxes);
        if (d >= nearest) continue;
        if (exact) {
          shapes.ray.copy(ray); shapes.near = 0; shapes.far = nearest;
          const hits = shapes.intersectObject(t.object, true);
          d = hits.length ? hits[0].distance : Infinity;
        }
        nearest = Math.min(nearest, d);
      }
      return nearest;
    },
    // The nearest thing the ray passes through, and how far along the ray it is.
    pick(ray) {
      let best = null, distance = Infinity;
      for (const t of things) {
        const d = reach(ray, t.boxes);
        if (d < distance) { distance = d; best = t; }
      }
      return best && distance < reach(ray, blockers) ? { thing: best, distance } : null;
    },
    // Pushes a thing sideways along (dirX, dirZ) on the floor plan; `strength` is 0 to 1.
    // `distance` is how far away the visitor's eye is: a swing that reads from two metres is
    // lost from eight, so a far thing is pushed harder (up to 1.8 times) and a near one less.
    push(t, dirX, dirZ, strength, distance = 4) {
      if (t.flat) { const along = Math.abs(dirZ) > Math.abs(dirX) ? Math.sign(dirZ) : Math.sign(dirX) || 1; dirX = 0; dirZ = along; }
      const max = t.max * THREE.MathUtils.clamp(distance / 4, 0.7, 1.8);
      // Tipping the top towards +z is a turn about x; towards +x is a turn the other way about z.
      const kx = t.sign * dirZ, kz = -t.sign * dirX;
      // A plant also turns a little about its own stem, at another pace, so its leaves are
      // seen to shake and not only to lean as one piece.
      const twist = (dirX + dirZ >= 0 ? 1 : -1) * 0.6;
      if (still) { t.x = kx * max; t.z = kz * max; t.y = twist * max; settle(t); return; }
      const speed = max * t.rate * strength, top = max * t.rate * 1.15;
      t.vx = THREE.MathUtils.clamp(t.vx + kx * speed, -top, top);
      t.vz = THREE.MathUtils.clamp(t.vz + kz * speed, -top, top);
      t.vy = THREE.MathUtils.clamp(t.vy + twist * speed * 1.7, -top * 2.6, top * 2.6);
      active = true;
    },
    // Where a thing rests when nobody touches it (the slow sway of the plants).
    rest(t, x, z) { t.restX = x; t.restZ = z; },
    // Moves time on by `dt` seconds. Returns true while anything is still swinging.
    step(dt) {
      let moving = false;
      for (const t of things) {
        if (t.x !== 0 || t.z !== 0 || t.y !== 0 || t.vx !== 0 || t.vz !== 0 || t.vy !== 0) {
          for (let left = dt; left > 1e-6; left -= 1 / 120) {
            const h = Math.min(left, 1 / 120), w = t.rate, wy = t.rate * 1.7;
            t.vx += (-w * w * t.x - 2 * t.damp * w * t.vx) * h; t.x += t.vx * h;
            t.vz += (-w * w * t.z - 2 * t.damp * w * t.vz) * h; t.z += t.vz * h;
            t.vy += (-wy * wy * t.y - 2 * t.damp * 1.2 * wy * t.vy) * h; t.y += t.vy * h;
          }
          // Too small to see: stop, so the page can go back to rest.
          if (Math.abs(t.x) + Math.abs(t.z) + Math.abs(t.y) < 2e-3 && Math.abs(t.vx) + Math.abs(t.vz) + Math.abs(t.vy) < 1.2e-2) t.x = t.y = t.z = t.vx = t.vy = t.vz = 0;
          else moving = true;
        }
        settle(t);
      }
      active = moving;
      return moving;
    },
    get active() { return active; },
  };
}

// ---------------------------------------------------------------------------------------------
// The room
// ---------------------------------------------------------------------------------------------

// site: the six views (the wide view, then the five stops) are not kept here. They come in as
// the `views` option, from lib/studioHotspots.ts, so the site has one list of camera places.

const TRANSITION = 1.6; // seconds for day to become evening when the room is live

// Builds the room. (The name is kept from the corner, so the page code and the site use the
// same call; buildRoom is the same function.)
//   light:   'day' or 'evening'
//   still:   every change is instant and nothing moves, so pictures repeat
//   quality: 'high' or 'low' (see QUALITY; 'low' is meant for phones)
//   content: the words shown in the room (journal entry, newer entries, screen labels, title
//            card) and its `pictures` table (which drawing or image each picture surface shows)
//   onChange: called when the room changed by itself and wants drawing again (a supplied
//            image has arrived)
//   onPictureError: (name, src) => void, called when a supplied image could not be loaded
//            (the drawing stays). The page should say so in its console.
// Returns { scene, views, setLight, update, dispose } and, beyond the brief's contract:
//   pointerMove: (ndc, camera) => what the mouse is over, or null. `ndc` is { x, y } from -1
//            to 1 across the picture, y up. Nudges the plant, curtain or lantern under the
//            mouse and moves the arrow on the monitor. The page decides when to call it (not
//            on touch screens, not for people who asked for less motion).
//            With { nudge: false } only the arrow moves.
//   pressPointer: (down) => void, the arrow dips a little while the button is down
//   pointerLeave: () => void, when the mouse has left the picture
//   screenAt: (ndc, camera) => where on the monitor that point of the picture is, and which
//            desktop icon is there, for clicks. Changes nothing.
//   warm:    (renderer) => void, loads every picture ahead of the first frame
//   look:    numbers for the finish pass that change with the light (glow, vignette, ...)
//   handles: where the things a visitor will use are, for hover, click and camera stops
//   invalidateShadows: call it when something that casts a shadow has been moved, and after
//            the browser has restored a lost graphics context
// site: `views` is new, see the note above. The first one is the wide view.
export function buildCorner({ light = 'day', still = false, quality = 'high', content = EMPTY_CONTENT, onChange = null, onPictureError = null, views = [], kitchen = false } = {}) {
  if (!views.length) throw new Error('buildRoom needs its views (the wide view, then the stops)');
  const Q = QUALITY[quality] || QUALITY.high;
  textureScale = Q.textureScale || 1;
  maxAnisotropy = Q.anisotropy || 16;
  const words = {
    entries: content.entries || EMPTY_CONTENT.entries,
    listHeading: content.listHeading || '',
    substack: content.substack || '',
    screen: Object.assign({}, EMPTY_CONTENT.screen, content.screen),
    books: content.books || EMPTY_CONTENT.books,
    fonts: Object.assign({}, EMPTY_CONTENT.fonts, content.fonts),
    pictures: Object.assign({}, EMPTY_CONTENT.pictures, content.pictures),
    gallery: content.gallery || [],
  };
  const picture = createPictures(words, onChange, onPictureError, quality === 'low' ? 1024 : 2048);
  const scene = new THREE.Scene();
  scene.name = 'room';
  scene.background = new THREE.Color('#0b0a09');
  const M = createMaterials(Q);
  // The things a visitor will use are kept as their own named groups; the rest is one pile.
  const kits = { room: createKit(), notebook: createKit(), computer: createKit(), camera: createKit(), lamp: createKit(), turntable: createKit(), projector: createKit() };
  const kit = kits.room;
  const ao = createContactShadows();
  const glows = createGlows(still);
  const books = createBooks(M, ao);

  // The shell and what is outside it.
  buildShell(kit, M, ao, kitchen);
  if (kitchen) buildKitchen(kit, M, scene);
  buildWindow(kit, M, ao);
  const curtains = buildCurtains(kit, M, ao, scene);
  const sill = buildSill(kit, M, ao, scene);
  buildBalconyDoor(kit, M, ao);
  buildBalcony(kit, M, ao);
  const outside = buildOutside(scene, new THREE.Vector3(...views[0].position) /* site: views */);

  // The middle of the room.
  buildRug(kit, M, ao);
  buildSofa(kit, M, ao);
  buildCoffeeTable(kit, M, ao);
  const notebook = buildNotebook(kits.notebook, M, ao, words, Q, TABLE.cx - 0.02, TABLE.top, TABLE.cz + 0.1, -0.08);
  buildPen(kit, M, ao, TABLE.cx + 0.27, TABLE.top, TABLE.cz + 0.17, 1.0);
  const orchid = buildOrchid(kit, M, ao, scene, TABLE.cx - 0.2, TABLE.top, TABLE.cz - 0.25);
  const mug = buildMug(kit, M, ao, TABLE.cx + 0.23, TABLE.top, TABLE.cz - 0.22, 0.9);
  const steam = buildSteam(scene, mug.coffee);
  const floorLamp = buildFloorLamp(kit, M, ao);
  scene.add(floorLamp.pool);

  // Stop 1, the desk in the far left corner.
  const deskY = DESK.top;
  buildDesk(kit, M, ao);
  const screen = buildMonitor(kits.computer, M, ao, words, picture, DESK.cx + 0.17, deskY, DESK.cz - 0.16, 0.1);
  const pointer = buildScreenPointer(scene, screen);
  const laptop = buildLaptop(kit, M, ao, DESK.cx - 0.41, deskY, DESK.cz - 0.01, 0.5);
  const lampRefs = buildArmLamp(kits.lamp, M, ao, DESK.cx - 0.52, deskY, DESK.cz - 0.23, DESK.cx - 0.12, DESK.cz + 0.12);
  buildCuttingMat(kit, M, ao, DESK.cx + 0.12, deskY, DESK.cz + 0.14, 0.03);
  const keys = buildKeyboard(kits.computer, M, ao, DESK.cx + 0.1, deskY + 0.0034, DESK.cz + 0.15, 0.03);
  buildMouse(kits.computer, M, ao, DESK.cx + 0.47, deskY, DESK.cz + 0.15, -0.12);
  addFrame(kit, M, ao, DESK.cx + 0.1, 1.44, 0.004, 0.2, 0.44, { art: (w, h) => picture('deskPhoto', w, h, { seed: 9 }), frame: M.walnut, mat: 0.035, bar: 0.014, matOffset: 0.075 });
  ao.back(DESK.cx + 0.1, 1.65, 0, 0.2, 0.44, { r: 0.006, soft: 0.04, o: 0.3 });
  // Pushed back and turned side-on to the wide view, so its back never covers the desk.
  buildDeskChair(kit, M, ao, DESK.cx + 0.5, DESK.cz + 0.86, -1.95);

  // Stop 3, the white shelf on the far wall.
  buildShelf(kit, M, ao);
  const shelf = buildShelfContents(kit, kits, M, ao, books, scene, picture, words, { long: quality === 'low' ? 512 : 1024, still, changed: onChange, failed: onPictureError });

  // The right wall: lantern, record console (stop 4), the gallery wall over it (stop 5), plants, projector (stop 6).
  const lantern = buildLantern(kit, M, ao, scene);
  const consoleSlots = buildRecordConsole(kits.turntable, M, ao);
  const turntable = buildConsoleContents(kits.turntable, M, ao, picture, books, scene, consoleSlots);
  const gallery = buildGalleryWall(kit, M, ao, picture, words.gallery, quality === 'low');
  const monstera = buildMonstera(scene, kit, M, ao, 2.04, 0.25);
  const fig = buildFig(scene, kit, M, ao, FIG.x, FIG.z);
  buildProjectorConsole(kits.projector, M, ao);
  const pictureZ = (PROJECTOR.picture.z0 + PROJECTOR.picture.z1) / 2;
  const projectorBox = buildProjector(kits.projector, M, ao, ROOM.right - 0.17, PROJECTOR.top, pictureZ);
  buildSuper8(kits.projector, M, ao, PROJECTOR.x0 + 0.2, PROJECTOR.top, PROJECTOR.z0 + 0.88, -0.9);
  buildDvds(kits.projector, M, ao, wallFrame(PROJECTOR.z0), PROJECTOR.top);
  const projection = buildProjection(scene, projectorBox);
  const dust = buildDust(scene);

  books.finish(scene);
  const groups = {};
  for (const [name, k] of Object.entries(kits)) groups[name] = k.build(scene, name);
  groups.computer.add(keys);
  scene.add(ao.mesh);
  scene.add(glows.mesh);

  // Everything that swings when the mouse passes over it. The three big plants also sway a
  // little on their own (see update).
  const nudges = createNudges(still);
  const plants = {
    monstera: nudges.add('monstera', monstera, { max: 0.046, rate: 6.2 }),
    fig: nudges.add('fig', fig, { max: 0.065, rate: 5.2, damp: 0.16, slabs: 8 }),
    pothos: nudges.add('pothos', shelf.pothos, { hang: true, max: 0.036, rate: 5.4 }),
  };
  nudges.add('snake', sill.snake, { max: 0.09, rate: 9, damp: 0.2 });
  nudges.add('jade', sill.jade, { max: 0.08, rate: 10, damp: 0.22 });
  nudges.add('orchid', orchid, { max: 0.09, rate: 8, damp: 0.18 });
  nudges.add('lantern', lantern.group, { hang: true, max: 0.045, rate: 3.9, damp: 0.19 });
  curtains.forEach((panel, i) => nudges.add('curtain' + (i + 1), panel, { hang: true, flat: true, max: 0.036, rate: 4.6, damp: 0.2, slabs: 1 }));
  nudges.byName.curtain = nudges.byName.curtain1;
  // The big furniture hides what is behind it from the mouse.
  nudges.block([SOFA.x0, 0, SOFA.z0], [SOFA.x0 + SOFA.depth, SOFA.back, SOFA.z1]);
  nudges.block([SOFA.x0, 0, SOFA.z1 - SOFA.chaiseWidth], [SOFA.x0 + SOFA.chaise, SOFA.seat + 0.12, SOFA.z1]);
  nudges.block([DESK.cx - DESK.w / 2, DESK.top - 0.04, DESK.cz - DESK.d / 2], [DESK.cx + DESK.w / 2, DESK.top, DESK.cz + DESK.d / 2]);
  nudges.block([CONSOLE.x0, 0.05, CONSOLE.z0], [ROOM.right, CONSOLE.top, CONSOLE.z1]);
  nudges.block([PROJECTOR.x0, 0.12, PROJECTOR.z0], [ROOM.right, PROJECTOR.top, PROJECTOR.z1]);

  const lights = buildLights(scene, M, { lamp: lampRefs, screen, laptop, lantern, projection, projectorBox, outside, dust, floorLamp, steam, glows }, Q);
  const presets = lightPresets();
  const presetKeys = Object.keys(presets.day);

  // The monitor's screen as a frame: its top left corner and the two edges from it.
  const screenFrame = { tl: new THREE.Vector3(...screen.corners[0]), across: new THREE.Vector3(...screen.corners[1]), down: new THREE.Vector3(...screen.corners[3]) };
  screenFrame.across.sub(screenFrame.tl);
  screenFrame.down.sub(screenFrame.tl);
  const screenPoint = (u, v) => screenFrame.tl.clone().addScaledVector(screenFrame.across, u).addScaledVector(screenFrame.down, v);

  const boxOf = (object) => {
    const b = new THREE.Box3().setFromObject(object);
    return { min: b.min.toArray(), max: b.max.toArray() };
  };
  const handles = {
    // `icons`: the part of the screen each desktop icon covers (see desktopIconBoxes).
    // `point(u, v)`: the place in the room of a spot on the screen, (0, 0) its top left corner;
    // v may run past 1, which is below the screen in the screen's own plane.
    screen: {
      object: groups.computer, box: boxOf(groups.computer), corners: screen.corners,
      normal: screen.normal.toArray(), width: screen.width, height: screen.height,
      icons: desktopIconBoxes(words.screen), point: (u, v) => screenPoint(u, v).toArray(),
    },
    notebook: { object: groups.notebook, box: boxOf(groups.notebook), corners: notebook.corners, links: notebook.links, foot: notebook.foot },
    shelf: { object: null, box: { min: [SHELF.x0, 0, 0], max: [SHELF.x1, SHELF.boards[SHELF.boards.length - 1], SHELF.depth] } },
    camera: { object: groups.camera, box: boxOf(groups.camera) },
    turntable: { object: groups.turntable, box: boxOf(groups.turntable), record: turntable.record },
    projector: { object: groups.projector, box: boxOf(groups.projector), corners: projection.corners },
    lamp: { object: groups.lamp, box: boxOf(groups.lamp) },
    // One point per stop, just above the thing the stop is about: the page checks its own table
    // (lib/studioHotspots.ts) against these, in case the furniture is ever moved.
    anchors: {
      computer: screenPoint(0.5, -0.1).toArray(),
      notebook: [TABLE.cx - 0.02, TABLE.top + 0.03, TABLE.cz - 0.06],
      shelf: [(SHELF.x0 + SHELF.x1) / 2, SHELF.boards[1] + 0.03, SHELF.depth],
      turntable: [turntable.centre.x, turntable.centre.y + 0.1, turntable.centre.z],
      gallery: [ROOM.right - 0.01, (WALL.y0 + WALL.y1) / 2, (WALL.z0 + WALL.z1) / 2],
      projector: [ROOM.right - 0.01, PROJECTOR.picture.y1 + 0.04, (PROJECTOR.picture.z0 + PROJECTOR.picture.z1) / 2],
    },
    // One entry per thing that answers the mouse: where its middle is, and how far it is
    // swung just now (radians). `screen` is a clear spot on the monitor, right of the icons and above the dock.
    hover: { screen: { centre: screenPoint(0.8, 0.62).toArray(), deflection: () => 0 } },
  };
  for (const [name, t] of Object.entries(nudges.byName)) handles.hover[name] = { centre: t.centre.toArray(), deflection: () => Math.hypot(t.x, t.z), twist: () => t.y };

  // site: the targets. Each thing a visitor can choose has its own boxes (for the mouse), a
  // point that can be seen (its `centre`) and one or more patches of glow.
  const photobooks = shelf.photobooks;
  const targetList = [];
  const target = (id, stop, boxes, centre, patches) => {
    const whole = boxes.reduce((all, box) => all.union(box), new THREE.Box3());
    for (const patch of patches) glows.add(id, patch);
    targetList.push({ id, stop, boxes });
    return { id, stop, box: { min: whole.min.toArray(), max: whole.max.toArray() }, centre: Array.from(centre) };
  };
  const flatPatch = (x, y, z, hw, hh, turn, extra) => Object.assign({ matrix: at(x, y + 0.0012, z, -Math.PI / 2, turn, 0), hw, hh }, extra);
  const screenBox = new THREE.Box3().setFromPoints(screen.corners.map((c) => new THREE.Vector3(...c))).expandByScalar(0.016);
  const bay = shelf.bay, rowBox = photobooks.books.length ? photobooks.row : new THREE.Box3(new THREE.Vector3(bay.x0, bay.y0, 0.02), new THREE.Vector3(bay.x1, bay.y0 + 0.26, 0.2));
  const rowWide = rowBox.max.x - rowBox.min.x, rowMid = (rowBox.min.x + rowBox.max.x) / 2, rowTall = Math.min(0.25, bay.y1 - bay.y0 - 0.01);
  const console4 = turntable.parts, pbox = projectorBox.box, pic = PROJECTOR.picture;
  handles.targets = {
    screen: target('screen', 'computer', [screenBox], screen.centre.toArray(), [
      // behind the monitor and parallel to it: a rim of light round the panel
      { matrix: screen.matrix.clone().multiply(at(0, 0, -0.035)), hw: screen.width / 2 + 0.011, hh: screen.height / 2 + 0.013, r: 0.012, out: 0.13, into: 0.02 },
    ]),
    notebook: target('notebook', 'notebook', [new THREE.Box3().setFromObject(groups.notebook)], [TABLE.cx - 0.02, TABLE.top + 0.016, TABLE.cz + 0.1], [
      flatPatch(TABLE.cx - 0.02, TABLE.top, TABLE.cz + 0.1, PAGE.w + 0.006, PAGE.h / 2 + 0.005, -0.08, { r: 0.008, out: 0.075, into: 0.02 }),
    ]),
    photobooks: target('photobooks', 'shelf', [rowBox],
      photobooks.books.length ? photobooks.books[0].centre.toArray() : [rowMid, bay.y0 + 0.12, 0.2], [
        // A pool of light behind the books and on the board they stand on, even in the
        // middle and dying away slowly, with no edge to it.
        { matrix: at(rowMid + 0.03, bay.y0 + rowTall / 2 + 0.02, 0.0016), hw: rowWide / 2 - 0.08, hh: rowTall / 2 - 0.07, r: 0.05, out: 0.2, into: 9 },
        flatPatch(rowMid + 0.02, bay.y0, 0.15, rowWide / 2 - 0.08, 0.03, 0, { r: 0.03, out: 0.15, into: 9 }),
      ]),
    deck: target('deck', 'turntable', [console4.deck.box], console4.deck.centre, console4.deck.patches.map((patch) => Object.assign({ out: 0.07, into: 0.02 }, patch))),
    turntable: target('turntable', 'turntable', [console4.turntable.box], console4.turntable.centre, console4.turntable.patches.map((patch) => Object.assign({ out: 0.07, into: 0.02 }, patch))),
    records: target('records', 'turntable', [console4.records.box], console4.records.centre, console4.records.patches),
    musicBooks: target('musicBooks', 'turntable', [console4.musicBooks.box], console4.musicBooks.centre, console4.musicBooks.patches),
    // The gallery wall: every frame, with a rim of light behind it. Bare, it is the wall itself.
    gallery: target('gallery', 'gallery',
      gallery.hung.length ? gallery.hung.map((f) => new THREE.Box3().setFromPoints(f.corners.map((c) => new THREE.Vector3(...c))).expandByVector(new THREE.Vector3(0.03, 0.02, 0.02)))
        : [new THREE.Box3(new THREE.Vector3(ROOM.right - 0.02, WALL.y0, WALL.z0), new THREE.Vector3(ROOM.right, WALL.y1, WALL.z1))],
      gallery.hung.length ? [ROOM.right - 0.03, gallery.hung[0].y, gallery.hung[0].z] : [ROOM.right - 0.02, (WALL.y0 + WALL.y1) / 2, (WALL.z0 + WALL.z1) / 2],
      gallery.hung.map((f) => ({ matrix: at(ROOM.right - 0.0016, f.y, f.z, 0, -Math.PI / 2, 0), hw: f.hw, hh: f.hh, r: 0.006, out: 0.045, into: 0.01 }))),
    // The projector itself, and the picture it throws: a click on either chooses it. The
    // glow is on the cabinet under the box, round the lens, and on the wall behind it: the
    // cabinet is black and shows little light by itself.
    projector: target('projector', 'projector',
      [pbox, new THREE.Box3(new THREE.Vector3(ROOM.right - 0.03, pic.y0, pic.z0), new THREE.Vector3(ROOM.right, pic.y1, pic.z1))],
      [projectorBox.foot[0] - 0.06, pbox.max.y, projectorBox.foot[2] - 0.12], [ // clear of the film camera, seen from the wide view
        flatPatch(projectorBox.foot[0], PROJECTOR.top, projectorBox.foot[2], 0.13, 0.18, 0, { r: 0.03, out: 0.085, into: 0.02 }),
        { matrix: at(projectorBox.lens[0], projectorBox.lens[1] + 0.0016, projectorBox.lens[2], -Math.PI / 2, 0, 0), hw: 0.034, hh: 0.034, r: 0.034, out: 0.035, into: 0.03 },
        { matrix: at(ROOM.right - 0.0016, (PROJECTOR.top + pbox.max.y) / 2, projectorBox.foot[2], 0, -Math.PI / 2, 0), hw: 0.19, hh: (pbox.max.y - PROJECTOR.top) / 2 + 0.01, r: 0.04, out: 0.15, into: 0.12 },
      ]),
  };
  // Only the projector's own box gives the button its place: the picture is the wall.
  handles.targets.projector.box = { min: pbox.min.toArray(), max: pbox.max.toArray() };
  // The gallery wall's frames in walking order, each with its four corners, for the close look.
  handles.gallery = gallery.hung.map(({ id, corners }) => ({ id, corners }));
  // The photobook row, for the close look: the whole bay's four corners (top left, top right,
  // bottom right, bottom left as seen from the room), the way it faces, and each book.
  handles.photobooks = {
    corners: [[bay.x0, bay.y1], [bay.x1, bay.y1], [bay.x1, bay.y0], [bay.x0, bay.y0]].map(([bx, by]) => [bx, by, photobooks.front]),
    normal: [0, 0, 1],
    // the books move along the shelf, so their boxes are read afresh
    books: photobooks.books.map((b) => ({ slug: b.slug, title: b.title, get box() { return { min: b.box.min.toArray(), max: b.box.max.toArray() }; }, get centre() { return b.centre.toArray(); } })),
  };

  // The mouse. A ray from the camera through it finds the nearest thing that answers.
  const caster = new THREE.Raycaster(), side = new THREE.Vector3(), onScreen = new THREE.Vector3();
  const mouse = { x: 0, y: 0, known: false, over: null };
  // `nudge: false` still moves the arrow on the monitor but sets nothing swinging (less motion).
  function pointerMove(ndc, camera, { nudge = true } = {}) {
    camera.updateMatrixWorld();
    caster.setFromCamera(ndc, camera);
    const ray = caster.ray;
    const dx = mouse.known ? ndc.x - mouse.x : 0, dy = mouse.known ? ndc.y - mouse.y : 0;
    mouse.x = ndc.x; mouse.y = ndc.y; mouse.known = true;
    const found = nudges.pick(ray);
    // The monitor's screen: where the ray meets its plane, as (u, v) from its top left corner.
    const facing = ray.direction.dot(screen.normal);
    if (facing < -1e-4) {
      const reach = onScreen.copy(screenFrame.tl).sub(ray.origin).dot(screen.normal) / facing;
      if (reach > 0 && reach < nudges.solidAt(ray)) {
        onScreen.copy(ray.origin).addScaledVector(ray.direction, reach).sub(screenFrame.tl);
        const u = onScreen.dot(screenFrame.across) / screenFrame.across.lengthSq(), v = onScreen.dot(screenFrame.down) / screenFrame.down.lengthSq();
        if (u >= 0 && u <= 1 && v >= 0 && v <= 1) {
          pointer.place(u, v);
          mouse.over = 'screen';
          return { target: 'screen', u, v };
        }
      }
    }
    pointer.hide(); // the mouse has left the glass
    if (!found || !nudge) { mouse.over = found ? found.thing.name : null; return found ? { target: found.thing.name } : null; }
    // A push the way the mouse is going, as the camera sees left and right. Coming onto a
    // thing always nudges it; moving about on it nudges it by how far the mouse went.
    const t = found.thing, moved = Math.hypot(dx, dy), entered = mouse.over !== t.name;
    const strength = entered ? 0.55 + Math.min(0.45, moved * 6) : Math.min(1, moved * 9);
    mouse.over = t.name;
    if (strength > 0.02) {
      side.setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize();
      const way = dx < 0 ? -1 : 1;
      nudges.push(t, side.x * way, side.z * way, strength, found.distance);
    }
    return { target: t.name };
  }
  function pointerLeave() {
    mouse.known = false;
    mouse.over = null;
    pointer.hide();
  }
  // Where on the monitor a point of the picture falls, for clicks: null, or { u, v, icon }
  // with `icon` the name of the desktop icon there (or null). It moves and nudges nothing.
  // A plant, a curtain or a big piece of furniture in front of the screen hides it (the desk
  // chair is not one of those boxes, so a click can still pass through the chair).
  function screenAt(ndc, camera) {
    camera.updateMatrixWorld();
    caster.setFromCamera(ndc, camera);
    const ray = caster.ray, facing = ray.direction.dot(screen.normal);
    if (facing > -1e-4) return null;
    const reach = onScreen.copy(screenFrame.tl).sub(ray.origin).dot(screen.normal) / facing;
    if (reach <= 0 || reach > nudges.solidAt(ray)) return null;
    onScreen.copy(ray.origin).addScaledVector(ray.direction, reach).sub(screenFrame.tl);
    const u = onScreen.dot(screenFrame.across) / screenFrame.across.lengthSq(), v = onScreen.dot(screenFrame.down) / screenFrame.down.lengthSq();
    if (u < 0 || u > 1 || v < 0 || v > 1) return null;
    const icon = handles.screen.icons.find((box) => u >= box.u0 && u <= box.u1 && v >= box.v0 && v <= box.v1);
    return { u, v, icon: icon ? icon.name : null };
  }

  // site: what is under a point of the picture: the nearest target whose own boxes the ray
  // meets, unless furniture or a plant is in front of it. For the photobooks, `book` is the one
  // the ray meets (its real shape first; failing that, the box it entered).
  const bookShapes = new THREE.Raycaster(), entered = new THREE.Vector3();
  function pick(ndc, camera) {
    camera.updateMatrixWorld();
    caster.setFromCamera(ndc, camera);
    const ray = caster.ray;
    let best = null, distance = Infinity, which = -1;
    for (const t of targetList) {
      t.boxes.forEach((box, i) => {
        if (!ray.intersectBox(box, entered)) return;
        const d = entered.distanceTo(ray.origin);
        if (d < distance) { distance = d; best = t; which = i; }
      });
    }
    if (!best || nudges.solidAt(ray, true) < distance - 0.06) return null;
    const found = { target: best.id, distance };
    if (best.id === 'photobooks' && photobooks.books.length) {
      bookShapes.ray.copy(ray); bookShapes.near = 0; bookShapes.far = distance + 0.6;
      const hits = bookShapes.intersectObjects(photobooks.books.map((b) => b.group), true);
      found.book = hits.length ? hits[0].object.parent.name.slice('photobook:'.length) : undefined;
    }
    if (best.id === 'gallery' && gallery.hung.length) found.frame = gallery.hung[which].id;
    return found;
  }

  // site: the projector's start-up, played on the wall: the lamp warms, a test card shows out
  // of focus, the focus is pulled, and its bare light fills the frame, for the page to open in.
  const STARTUP = 2.6, SHUTDOWN = 2.3;
  const startup = { t: STARTUP, playing: false, on: false, off: false }; // on: a film is showing, or about to; off: it is being switched off
  const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  // Switched off: the page gives way to the bare lamp, which flares for a moment and dies down, and on
  // the dark wall the leaves come back.
  function showShutdown() {
    const t = startup.t - 0.35, s = projection.start; // it waits until the page over it has faded
    const flare = ease((t - 0.25) / 0.25), dying = ease((t - 0.6) / 0.6);
    s.white = 1; s.blur = 5 * ease(t / 0.3);
    s.gain = (1 - 0.35 * ease(t / 0.3) + 0.25 * flare) * (1 - dying) * (1 + 0.14 * dying * Math.sin(t * 63));
    s.rest = ease((t - 1.15) / 0.8);
    projection.refresh();
  }
  function showStartup() {
    if (startup.off) return showShutdown();
    const t = startup.t, s = projection.start;
    // The leaves give way to the lamp in the first moments, and are back once the film is over.
    s.rest = !startup.on ? 1 : 1 - ease(t / 0.6);
    if (t >= STARTUP) { s.gain = 1; s.white = 1; s.blur = 0; }
    else if (t < 0.7) {         // the lamp warms: plain warm light, coming up with a slight flicker
      s.white = 1; s.blur = 5;
      s.gain = 0.5 * ease(t / 0.7) * (1 + 0.1 * Math.sin(t * 51) + 0.06 * Math.sin(t * 117));
    } else if (t < 1.5) {       // the test card, out of focus
      s.white = 1 - ease((t - 0.7) / 0.25); s.blur = 5; s.gain = 0.5 + 0.3 * ease((t - 0.7) / 0.8);
    } else if (t < 2.2) {       // the focus is pulled sharp, then it gives way to bare light
      s.white = ease((t - 2.05) / 0.15); s.gain = 0.8;
      s.blur = 5 * (1 - ease((t - 1.5) / 0.5));
    } else {                    // full brightness
      s.white = 1; s.blur = 0; s.gain = 0.8 + 0.2 * ease((t - 2.2) / 0.4);
    }
    projection.refresh();
  }
  const projector = {
    seconds: STARTUP,
    play() {
      if (still) { projector.skip(); return; }
      startup.t = 0; startup.playing = true; startup.on = true; startup.off = false; showStartup();
      if (onChange) onChange();
    },
    skip(on = true) { startup.t = STARTUP; startup.playing = false; startup.on = on; startup.off = false; showStartup(); if (onChange) onChange(); },
    rest() { projector.skip(false); },
    off() {
      if (still) { projector.rest(); return; }
      startup.t = 0; startup.playing = true; startup.off = true; showStartup();
      if (onChange) onChange();
    },
    progress: () => (startup.off ? 0 : Math.min(1, startup.t / STARTUP)),
  };

  // The clock shows the real time; for pictures (still) it is always ten past ten.
  function setClock(hours, minutes) {
    shelf.clock.hour.rotation.z = -((hours % 12) + minutes / 60) * Math.PI / 6;
    shelf.clock.minute.rotation.z = -minutes * Math.PI / 30;
  }
  setClock(10, 10);

  // Day and evening are two ends of one dial: 0 is day, 1 is evening.
  let dial = light === 'evening' ? 1 : 0, goal = dial, lastTime = null, lastMinute = -1, lastSecond = -1;
  const spin = { now: 0, goal: 0 }; // the record: 0 stands still, 1 turns at its full speed
  const state = {};
  const look = { glow: 0, vignette: 0, saturation: 1, contrast: 1 };
  function show() {
    const e = dial * dial * (3 - 2 * dial);
    blendPresets(presets.day, presets.evening, e, state, presetKeys);
    // The surroundings cannot be blended, so they dip to nothing as they swap half way.
    lights.apply(state, e < 0.5 ? 'day' : 'evening', Math.abs(e - 0.5) * 2);
    look.glow = state.lookGlow; look.vignette = state.lookVignette;
    look.saturation = state.lookSaturation; look.contrast = state.lookContrast;
  }
  show();
  textureScale = 1;
  dust.drift(0);
  dust.points.visible = !still; // frozen specks in a still picture read as dead pixels

  return {
    scene,
    views, // site: views
    look,
    handles,
    pointerMove,
    pointerLeave,
    // site: the monitor's arrow dips while the button is down.
    pressPointer: (down) => { pointer.press(!!down); if (onChange) onChange(); },
    screenAt,
    pick,
    // site: the glow round each target, 0 (off) to 1; a target left out goes to 0. It fades
    // over 0.4 s (at once in `still`). `pulse: false` holds it steady, for less motion.
    setGlow(levels = {}, { pulse = true } = {}) {
      glows.set(levels, pulse);
      if (onChange) onChange();
    },
    // site: the target (and the photobook) the pointer is over: its glow brightens a little
    // and that book slides forward. null clears it.
    // `instant` (less motion): the book is there at once, here and below.
    setHover(id, book = null, { instant = false } = {}) {
      glows.hover(id || null);
      photobooks.setHover(id === 'photobooks' ? book : null, instant);
      if (still) lights.invalidateShadows();
      if (onChange) onChange();
    },
    // site: the shelf's step-in. true brings the book in front a little nearer, into the light.
    setBooksOut(out, { instant = false } = {}) {
      photobooks.setOut(out, instant);
      if (still) lights.invalidateShadows();
      if (onChange) onChange();
    },
    // site: which photobook stands in front; given one, it comes to the front.
    bookInFront(slug = null, { instant = false } = {}) {
      const front = photobooks.inFront(slug, instant);
      if (still) lights.invalidateShadows();
      if (onChange && slug) onChange();
      return front;
    },
    // site: the frame that is looked at closely gets its big photo; null puts the small one back.
    showPhoto: gallery.show,
    projector,
    invalidateShadows: lights.invalidateShadows,
    // Switches day and evening without rebuilding anything.
    // site: `instant` switches at once, for the button that saves the wide view in both lights.
    setRecord: turntable.setRecord,
    // site: the record turns only while music plays. It takes a moment to get going and to stop.
    setPlaying(on) { spin.goal = on ? 1 : 0; },
    setLight(mode, { instant = false } = {}) {
      goal = mode === 'evening' ? 1 : 0;
      if (still || instant) { dial = goal; show(); }
    },
    // site: true when a big piece of furniture or a swinging thing (a plant, a curtain, the
    // lantern) lies between the camera and a point of the room. Furniture is simple boxes, as
    // for the mouse; a swinging thing is looked at closely only when the line enters its box,
    // so this stays cheap enough to ask for a few points on every frame.
    hidden(point, camera) {
      side.set(point[0], point[1], point[2]).sub(camera.position);
      const distance = side.length();
      if (distance < 1e-4) return false;
      caster.ray.origin.copy(camera.position);
      caster.ray.direction.copy(side).divideScalar(distance);
      return nudges.solidAt(caster.ray, true) < distance - 0.06;
    },
    // Everything that moves: the change of light, the record turning, dust drifting in the
    // window light, steam off the coffee, the plants swaying a little, whatever the mouse has
    // set swinging, and the clock. Does nothing when `still` is on. Returns true while the
    // light is changing or something is still swinging from a nudge, which has to be drawn
    // every frame; the small movements never ask for a frame, so the page decides how often
    // to draw them and when to let the room rest.
    update(seconds, { ambient = true } = {}) {
      if (still) return false;
      const dt = lastTime === null ? 0 : Math.min(0.1, Math.max(0, seconds - lastTime));
      lastTime = seconds;
      const changing = dial !== goal;
      if (changing) {
        const step = dt / TRANSITION;
        dial = goal > dial ? Math.min(goal, dial + step) : Math.max(goal, dial - step);
        show();
      }
      // `ambient: false` (people who asked for less motion, and a room at rest): the small
      // movements hold where they are, so a picture drawn for another reason does not show
      // them jumped to a new place.
      if (ambient) {
        spin.now += (spin.goal - spin.now) * Math.min(1, dt * 4);
        if (Math.abs(spin.goal - spin.now) < 0.01) spin.now = spin.goal;
        turntable.record.rotation.y -= spin.now * dt * (100 / 3 / 60) * Math.PI * 2; // 33 1/3 turns a minute
        dust.drift(seconds);
        steam.material.uniforms.uTime.value = seconds;
        projection.sway(seconds);
        nudges.rest(plants.pothos, Math.sin(seconds * 0.5 + 1) * 0.006, Math.sin(seconds * 0.62) * 0.009);
        nudges.rest(plants.monstera, Math.sin(seconds * 0.43) * 0.01, Math.sin(seconds * 0.36 + 2) * 0.012);
        nudges.rest(plants.fig, Math.sin(seconds * 0.31 + 4) * 0.004, Math.sin(seconds * 0.4) * 0.005);
      }
      const swinging = nudges.step(dt);
      // site: the glows fade and pulse, the photobooks slide, the projector starts up.
      const glowing = glows.step(dt, ambient);
      const bookState = photobooks.step(dt);
      if (bookState === 'settled') lights.invalidateShadows(); // a book has moved: its shadow with it
      const starting = startup.playing;
      if (starting) {
        const end = startup.off ? SHUTDOWN : STARTUP;
        startup.t = Math.min(end, startup.t + dt);
        if (startup.t < end) showStartup();
        else if (startup.off) projector.rest();
        else { startup.playing = false; showStartup(); }
      }
      // The clock is read once a second, not once a frame.
      if (Math.floor(seconds) !== lastSecond) {
        lastSecond = Math.floor(seconds);
        const now = new Date();
        if (now.getMinutes() !== lastMinute) { lastMinute = now.getMinutes(); setClock(now.getHours(), lastMinute); }
      }
      return changing || swinging || glowing || bookState !== '' || starting;
    },
    // Sends every picture to the graphics card now, so the first glide to another view does
    // not stop to load what it sees there. Call it once, after the shaders are built.
    warm(renderer) {
      const seen = new Set();
      scene.traverse((object) => {
        const materials = object.material ? (Array.isArray(object.material) ? object.material : [object.material]) : [];
        for (const material of materials) {
          for (const value of Object.values(material)) if (value && value.isTexture && !seen.has(value)) { seen.add(value); renderer.initTexture(value); }
          if (material.uniforms) for (const u of Object.values(material.uniforms)) if (u.value && u.value.isTexture && !seen.has(u.value)) { seen.add(u.value); renderer.initTexture(u.value); }
        }
      });
    },
    // Frees geometries, materials, textures and shadow pictures.
    dispose() {
      picture.dispose();
      photobooks.dispose();
      const seen = new Set();
      scene.traverse((object) => {
        if (object.geometry) object.geometry.dispose();
        if (object.isInstancedMesh) object.dispose();
        const materials = object.material ? (Array.isArray(object.material) ? object.material : [object.material]) : [];
        for (const material of materials) {
          if (seen.has(material)) continue;
          seen.add(material);
          for (const value of Object.values(material)) if (value && value.isTexture) value.dispose();
          if (material.uniforms) for (const u of Object.values(material.uniforms)) if (u.value && u.value.isTexture) u.value.dispose();
          material.dispose();
        }
      });
      // Materials and textures made but not used by any mesh.
      for (const value of Object.values(M)) {
        if (value && value.isMaterial && !seen.has(value)) {
          for (const v of Object.values(value)) if (v && v.isTexture) v.dispose();
          value.dispose();
        }
      }
      for (const set of Object.values(M.textures)) for (const t of Object.values(set)) if (t && t.isTexture) t.dispose();
      lights.dispose();
      scene.environment = null;
      scene.clear();
    },
  };
}

export { buildCorner as buildRoom };
