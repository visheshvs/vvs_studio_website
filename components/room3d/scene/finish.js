// The lens and film finish.
//
// The room is drawn into a half-float buffer with multisampling, so light values above
// white survive until the end. Then:
//   1. a soft glow: the parts brighter than white are shrunk and blurred through a few
//      half-size steps and added back, so the lamp, the screen and the window bleed a little,
//   2. one full-screen pass does the vignette, the tone curve the renderer was set up with
//      (see setupRenderer in room.js), a small grade, the display colour space and film grain.
// Nothing here needs the camera to be still: every frame is finished on its own.
import * as THREE from 'three';

const VERTEX = /* glsl */`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Halves a picture. The first step also keeps only what is brighter than uThreshold.
const DOWN = /* glsl */`
  uniform sampler2D tSource;
  uniform vec2 uTexel;      // one pixel of the source
  uniform float uThreshold; // 0 means keep everything
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tSource, vUv).rgb * 4.0;
    c += texture2D(tSource, vUv + uTexel * vec2(-1.0, -1.0)).rgb;
    c += texture2D(tSource, vUv + uTexel * vec2( 1.0, -1.0)).rgb;
    c += texture2D(tSource, vUv + uTexel * vec2(-1.0,  1.0)).rgb;
    c += texture2D(tSource, vUv + uTexel * vec2( 1.0,  1.0)).rgb;
    c /= 8.0;
    if (uThreshold > 0.0) {
      float peak = max(c.r, max(c.g, c.b));
      c *= smoothstep(uThreshold * 0.8, uThreshold * 1.8, peak);
      c = min(c, vec3(12.0)); // one very bright pixel must not flood the picture
    }
    gl_FragColor = vec4(c, 1.0);
  }
`;

// Doubles a blurred picture and adds the sharper step it came from.
const UP = /* glsl */`
  uniform sampler2D tSource; // the smaller, blurrier picture
  uniform sampler2D tAdd;    // the picture of this size from the way down
  uniform vec2 uTexel;       // one pixel of the smaller picture
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tSource, vUv + uTexel * vec2(-0.5, -0.5)).rgb;
    c += texture2D(tSource, vUv + uTexel * vec2( 0.5, -0.5)).rgb;
    c += texture2D(tSource, vUv + uTexel * vec2(-0.5,  0.5)).rgb;
    c += texture2D(tSource, vUv + uTexel * vec2( 0.5,  0.5)).rgb;
    gl_FragColor = vec4(c * 0.25 + texture2D(tAdd, vUv).rgb, 1.0);
  }
`;

const FINAL = /* glsl */`
  uniform sampler2D tScene;
  uniform sampler2D tGlow;
  uniform vec2 uResolution;
  uniform float uSeed;
  uniform float uGlow;
  uniform float uVignette;
  uniform float uGrain;
  uniform float uContrast;
  uniform float uSaturation;
  uniform vec3 uShadowTint;
  uniform vec3 uHighlightTint;
  varying vec2 vUv;

  float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    vec3 c = texture2D(tScene, vUv).rgb;
    c += texture2D(tGlow, vUv).rgb * uGlow;

    // Vignette as lens falloff: applied to the light before the tone curve, so highlights
    // near the edge roll off instead of turning grey.
    vec2 q = (vUv - 0.5) * vec2(uResolution.x / uResolution.y, 1.0);
    float r = length(q) / length(vec2(0.5 * uResolution.x / uResolution.y, 0.5));
    float fall = 1.0 - uVignette * smoothstep(0.35, 1.05, r);
    c *= fall;

    #ifdef TONE_MAPPING
      c = toneMapping(c);
    #endif
    c = clamp(c, 0.0, 1.0);

    // Grade, in display-linear light.
    float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(vec3(luma), c, uSaturation);
    c = mix(c * uShadowTint, c * uHighlightTint, smoothstep(0.0, 0.6, luma));
    // Contrast around a mid grey pivot, done on a gamma-ish curve so shadows stay open.
    vec3 g = pow(max(c, 0.0), vec3(1.0 / 2.2));
    g = (g - 0.5) * uContrast + 0.5;
    g = clamp(g, 0.0, 1.0);
    c = pow(g, vec3(2.2));

    gl_FragColor = linearToOutputTexel(vec4(c, 1.0));

    // Grain in display space, a touch stronger in the mid tones than in white or black.
    vec2 px = floor(vUv * uResolution);
    float n = hash(px + uSeed * 61.7) + hash(px * 1.37 + 19.19 + uSeed * 17.3) - 1.0; // triangular
    float mid = 1.0 - abs(luma * 2.0 - 1.0);
    gl_FragColor.rgb += n * uGrain * (0.55 + 0.45 * mid);
  }
`;

// samples:    multisampling of the room's buffer (4 on a laptop, 2 on a phone)
// glowLevels: how many half-size steps the glow is blurred through (5 on a laptop, 3 on a phone)
// Returns { render(scene, camera, look, seed), setSize(), compile(scene, camera), dispose() }.
// `look` is what buildCorner returns as `look`: { glow, vignette, saturation, contrast }.
export function createFinish(renderer, { samples = 4, glowLevels = 5 } = {}) {
  const size = new THREE.Vector2();
  renderer.getDrawingBufferSize(size);

  // A browser that cannot draw into a half-float buffer would show a black page and say
  // nothing. It gets ordinary 8-bit buffers instead: highlights then clip at white before the
  // tone curve and there is nothing above white to glow, so the glow is switched off.
  const deep = renderer.extensions.has('EXT_color_buffer_half_float') || renderer.extensions.has('EXT_color_buffer_float');
  const type = deep ? THREE.HalfFloatType : THREE.UnsignedByteType;
  // Four samples a pixel on a buffer of more than about three million pixels (a laptop at 2x)
  // is a lot of memory for edges that are already fine: two are used there.
  const BIG = 3200000;
  const samplesFor = (w, h) => (w * h > BIG ? Math.min(samples, 2) : samples);

  const target = new THREE.WebGLRenderTarget(Math.max(1, size.x), Math.max(1, size.y), {
    type, samples: samplesFor(size.x, size.y), depthBuffer: true,
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
  });
  const small = () => new THREE.WebGLRenderTarget(1, 1, {
    type, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
  });
  const down = Array.from({ length: glowLevels }, small);
  const up = Array.from({ length: Math.max(0, glowLevels - 1) }, small);

  const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({
    uniforms, vertexShader: VERTEX, fragmentShader, depthTest: false, depthWrite: false,
  });
  const downPass = pass(DOWN, { tSource: { value: null }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 0 } });
  const upPass = pass(UP, { tSource: { value: null }, tAdd: { value: null }, uTexel: { value: new THREE.Vector2() } });
  const uniforms = {
    tScene: { value: target.texture },
    tGlow: { value: (up[0] || down[0]).texture },
    uResolution: { value: size.clone() },
    uSeed: { value: 0 },
    uGlow: { value: 0 },
    uVignette: { value: 0.3 },
    uGrain: { value: 0.022 },
    uContrast: { value: 1.06 },
    uSaturation: { value: 1.06 },
    uShadowTint: { value: new THREE.Vector3(0.985, 0.995, 1.03) },
    uHighlightTint: { value: new THREE.Vector3(1.015, 1.0, 0.975) },
  };
  const finalPass = pass(FINAL, uniforms);

  // One triangle that covers the screen.
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 2, 0, 0, 2, 0], 2));
  const quad = new THREE.Mesh(geometry, finalPass);
  quad.frustumCulled = false;
  const quadScene = new THREE.Scene();
  quadScene.add(quad);
  const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  function draw(material, into) {
    quad.material = material;
    renderer.setRenderTarget(into);
    renderer.render(quadScene, quadCamera);
  }

  function setSize() {
    renderer.getDrawingBufferSize(size);
    const w = Math.max(1, size.x), h = Math.max(1, size.y);
    if (target.samples !== samplesFor(w, h)) { target.samples = samplesFor(w, h); target.dispose(); }
    target.setSize(w, h);
    for (let i = 0; i < glowLevels; i++) {
      const lw = Math.max(1, Math.round(w / Math.pow(2, i + 1))), lh = Math.max(1, Math.round(h / Math.pow(2, i + 1)));
      down[i].setSize(lw, lh);
      if (up[i]) up[i].setSize(lw, lh);
    }
    uniforms.uResolution.value.copy(size);
  }

  // `seed` picks the grain pattern: pass a number that changes to make the grain move.
  function render(scene, camera, look, seed = 0) {
    renderer.info.reset(); // the counts then cover every pass of this frame, whoever asked for it
    uniforms.uSeed.value = seed;
    uniforms.uGlow.value = deep ? look.glow : 0;
    uniforms.uVignette.value = look.vignette;
    uniforms.uSaturation.value = look.saturation;
    uniforms.uContrast.value = look.contrast;

    renderer.setRenderTarget(target);
    renderer.render(scene, camera);

    // Glow: down through the steps, then back up, adding each step on the way.
    let source = target;
    for (let i = 0; i < glowLevels; i++) {
      downPass.uniforms.tSource.value = source.texture;
      downPass.uniforms.uTexel.value.set(1 / source.width, 1 / source.height);
      downPass.uniforms.uThreshold.value = i === 0 ? 1.0 : 0;
      draw(downPass, down[i]);
      source = down[i];
    }
    for (let i = glowLevels - 2; i >= 0; i--) {
      const smaller = i === glowLevels - 2 ? down[i + 1] : up[i + 1];
      upPass.uniforms.tSource.value = smaller.texture;
      upPass.uniforms.tAdd.value = down[i].texture;
      upPass.uniforms.uTexel.value.set(1 / smaller.width, 1 / smaller.height);
      draw(upPass, up[i]);
    }
    draw(finalPass, null);
  }

  // Compiles the room's shaders ahead of the first frame, without blocking the page.
  // They have to be compiled for the buffer they will be drawn into.
  async function compile(scene, camera) {
    renderer.setRenderTarget(target);
    try { await renderer.compileAsync(scene, camera); } finally { renderer.setRenderTarget(null); }
  }

  function dispose() {
    target.dispose();
    for (const t of [...down, ...up]) t.dispose();
    geometry.dispose();
    downPass.dispose(); upPass.dispose(); finalPass.dispose();
  }

  setSize();
  return { render, setSize, compile, dispose };
}
