// Light through leaves (komorebi), as a few lines for the graphics card. The projector shows it on
// the wall at rest (components/room3d/scene/room.js) and the computer's screensaver fills the
// screen with it. leaves(uv) is how much light falls at a point, 0 to 1. Whoever uses it declares
// `uniform float uTime`, in seconds, before it.
export const LEAVES = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// Gaps between leaves. Each throws a soft round image of the sun, and opens and closes as the
// leaves in front of it stir.
float gaps(vec2 p, float soft, float speed) {
  vec2 cell = floor(p), f = fract(p);
  float light = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y)), id = cell + g;
    float a = hash(id), b = hash(id + 17.3), c = hash(id + 41.7);
    vec2 at = g + vec2(a, b) + 0.1 * vec2(sin(uTime * speed + a * 6.28), cos(uTime * speed * 0.8 + b * 6.28));
    float open = smoothstep(0.25, 0.75, c + 0.22 * sin(uTime * speed * 0.7 + c * 20.0));
    float size = 0.42 + 0.5 * b;
    light += open * (1.0 - smoothstep(size * (1.0 - soft), size, length(f - at)));
  }
  return light;
}
float leaves(vec2 uv) {
  vec2 p = uv * vec2(1.7778, 1.0);
  // The breeze: slow, never quite regular, and stronger for the twigs further out.
  vec2 breeze = vec2(sin(uTime * 0.37) + 0.5 * sin(uTime * 0.83 + 1.0), 0.6 * sin(uTime * 0.29 + 2.0)) * 0.016;
  p = mat2(0.94, 0.34, -0.34, 0.94) * p; // the light comes down at a slant
  float far = gaps(p * vec2(4.4, 3.2) + breeze * 6.0, 0.95, 0.5);
  float close = gaps(p * vec2(9.5, 6.4) + breeze * 20.0 + 7.0, 0.8, 0.8);
  float boughs = smoothstep(0.24, 0.66, noise(p * vec2(3.4, 2.2) + breeze * 5.0 + 11.0) * 0.6 + noise(p * vec2(9.0, 5.0) + breeze * 14.0) * 0.4);
  float light = (far * 0.36 + close * 0.34) * (0.12 + 1.05 * boughs) + 0.1 * boughs;
  return 1.0 - exp(-1.5 * light);
}
`;
