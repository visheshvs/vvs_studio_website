// Finds the visitor in their camera's picture, so the Camera on the studio computer can stand the
// room behind them in place of their own background. The finding is done in the visitor's browser
// by MediaPipe (Google's library, Apache licence) with its small "selfie" model. Its runtime and
// the model are served from this site (public/mediapipe/, see scripts/copy-mediapipe.mjs) and are
// only fetched when someone turns the camera on, so no picture and no request leaves for anywhere
// else.

const FILES = { wasmLoaderPath: '/mediapipe/vision_wasm_internal.js', wasmBinaryPath: '/mediapipe/vision_wasm_internal.wasm' };
const MODEL = '/mediapipe/selfie_segmenter.tflite';
const WIDE = 384; // the picture the model is shown: it works at 256, so a larger one gains nothing
// How sure the model must be that a point is the visitor: nothing of it shows under LOW, all of it
// over HIGH, and a soft edge between.
const LOW = 0.3, HIGH = 0.7;

// Given the camera's picture, returns a picture of the same shape that is see-through wherever the
// visitor is not. Null when a frame could not be read.
export type Cutout = (video: HTMLVideoElement, now: number) => HTMLCanvasElement | null;

let loading: Promise<Cutout> | null = null;
export function loadCutout(): Promise<Cutout> {
  loading ??= make().catch((error) => { loading = null; throw error; });
  return loading;
}

async function make(): Promise<Cutout> {
  const { ImageSegmenter } = await import('@mediapipe/tasks-vision');
  const create = (delegate: 'GPU' | 'CPU') => ImageSegmenter.createFromOptions(FILES, {
    baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'VIDEO', outputConfidenceMasks: true, outputCategoryMask: false,
  });
  const segmenter = await create('GPU').catch(() => create('CPU'));
  const person = segmenter.getLabels().indexOf('person');
  const seen = document.createElement('canvas'), mask = document.createElement('canvas');
  const seenCtx = seen.getContext('2d'), maskCtx = mask.getContext('2d');
  if (!seenCtx || !maskCtx) throw new Error('no canvas to draw on');
  let pixels: ImageData | null = null;

  return (video, now) => {
    if (!video.videoWidth) return null;
    const w = WIDE, h = Math.round((WIDE * video.videoHeight) / video.videoWidth);
    if (seen.width !== w || seen.height !== h) { seen.width = w; seen.height = h; }
    seenCtx.drawImage(video, 0, 0, w, h);
    let found = false;
    // The masks only last as long as this call, so they are read inside it.
    segmenter.segmentForVideo(seen, now, (result) => {
      const masks = result.confidenceMasks;
      if (!masks?.length) return;
      const one = masks[person >= 0 && person < masks.length ? person : masks.length - 1], sure = one.getAsFloat32Array();
      if (!pixels || pixels.width !== one.width || pixels.height !== one.height) {
        mask.width = one.width; mask.height = one.height;
        pixels = maskCtx.createImageData(one.width, one.height);
      }
      const data = pixels.data;
      for (let i = 0; i < sure.length; i++) {
        const t = Math.min(1, Math.max(0, (sure[i] - LOW) / (HIGH - LOW)));
        data[i * 4 + 3] = t * t * (3 - 2 * t) * 255;
      }
      maskCtx.putImageData(pixels, 0, 0);
      found = true;
    });
    return found ? mask : null;
  };
}
