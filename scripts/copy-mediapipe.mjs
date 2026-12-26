// The Camera on the studio computer can take the visitor out of their own background (see
// components/room3d/cutout.ts). That is done in the visitor's browser by MediaPipe, whose runtime is
// two large files. They are served from this site, not from another company's server, so they are
// copied out of node_modules into public/mediapipe/ before `npm run dev` and `npm run build`.
// They are not kept in git (.gitignore); the small model beside them (selfie_segmenter.tflite) is.
import { copyFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const from = path.join(process.cwd(), 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const to = path.join(process.cwd(), 'public', 'mediapipe');
mkdirSync(to, { recursive: true });
for (const file of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) copyFileSync(path.join(from, file), path.join(to, file));
