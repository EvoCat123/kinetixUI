import { BG_COLORS, BG_PARAMS, type BgConfig } from "@/lib/lab/bgRuntime";
import { hexToRgb, hslToRgb, normalizeHex, rgbToHex } from "@/lib/color";

/** A colour a background reads. `dark` and `light` steer the colour shuffle. */
export interface BgColorDef {
  key: string;
  label: string;
  value: string;
  role?: "dark" | "light";
}

/** One slider (or, with `options`, a dropdown whose value is the option's index). */
export interface BgParamDef {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  options?: string[];
}

export interface BgPreset {
  id: string;
  name: string;
  blurb: string;
  /** GLSL that defines `vec3 scene(vec2 fc)`. Reads its controls as P_<KEY> and its colours as C_<KEY>. */
  body: string;
  colors: BgColorDef[];
  /** The first is always Speed. */
  params: BgParamDef[];
  palettes: { name: string; colors: string[] }[];
  /** Finish values this background starts with, where they differ from the usual ones. */
  finish?: Partial<Record<FinishKey, number>>;
}

export type FinishKey = "exposure" | "contrast" | "saturation" | "hue" | "vignette" | "grain";

/** Tweaks every background shares, applied after it draws. */
export const FINISH_DEFS: (BgParamDef & { key: FinishKey })[] = [
  { key: "exposure", label: "Exposure", min: 0.2, max: 2.5, step: 0.05, value: 1 },
  { key: "contrast", label: "Contrast", min: 0.5, max: 1.6, step: 0.05, value: 1 },
  { key: "saturation", label: "Saturation", min: 0, max: 2, step: 0.05, value: 1 },
  { key: "hue", label: "Hue shift", min: -180, max: 180, step: 1, value: 0 },
  { key: "vignette", label: "Vignette", min: 0, max: 1, step: 0.05, value: 0.3 },
  { key: "grain", label: "Grain", min: 0, max: 0.3, step: 0.01, value: 0.03 },
];

const speed = (value: number): BgParamDef => ({ key: "speed", label: "Speed", min: 0, max: 3, step: 0.05, value });

const PRELUDE = `#version 300 es
precision highp float;
uniform vec2 u_res;
uniform float u_time;
uniform float u_clock;
uniform vec2 u_mouse;
uniform float u_v[${BG_PARAMS}];
uniform vec3 u_col[${BG_COLORS}];
uniform float u_fin[6];
out vec4 fragColor;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p, int oct, float gain) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 8; i++) {
    if (i >= oct) break;
    v += a * vnoise(p);
    p = p * 2.02 + vec2(17.1, 3.7);
    a *= gain;
  }
  return v;
}

mat2 rot(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}
`;

const MAIN = `
vec3 hueRotate(vec3 c, float a) {
  const vec3 k = vec3(0.57735);
  float ca = cos(a);
  return c * ca + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - ca);
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  vec3 c = max(scene(fc), 0.0);
  c *= u_fin[0];
  c = (c - 0.5) * u_fin[1] + 0.5;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, u_fin[2]);
  c = hueRotate(c, radians(u_fin[3]));
  vec2 q = fc / u_res - 0.5;
  c *= mix(1.0, smoothstep(0.85, 0.2, length(q)), u_fin[4]);
  c += (hash21(fc + fract(u_clock * 7.13) * 91.7) - 0.5) * u_fin[5];
  fragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;

// ——— Hologram Mountains ———————————————————————————————————————————————————————————————————————————————————————————

const HOLOGRAM_BODY = `
float hmRidge(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  float w = 1.0;
  int oct = int(P_DETAIL);
  for (int i = 0; i < 8; i++) {
    if (i >= oct) break;
    float n = 1.0 - abs(vnoise(p) * 2.0 - 1.0);
    n *= n;
    v += a * n * w;
    w = clamp(n * 1.6, 0.0, 1.0);
    p = rot(0.55) * p * 2.07 + vec2(3.1, 1.7);
    a *= P_ROUGHNESS;
  }
  return v;
}

// The winding valley the camera flies down.
float hmPath(float z) {
  return sin(z * 0.06) * 3.5 + sin(z * 0.021 + 1.0) * 5.0;
}

// Ranges either side of the valley, taller the further out they are. The valley floor is flat: grid only.
float hmHeight(vec2 p) {
  float h = hmRidge(p * P_SCALE * 0.32);
  float side = abs(p.x - hmPath(p.y));
  float valley = smoothstep(0.6, 3.6, side);
  float lift = 1.0 + 1.3 * smoothstep(3.0, 14.0, side);
  return h * P_HEIGHT * 2.2 * (0.02 + 0.98 * valley) * lift;
}

vec3 scene(vec2 fc) {
  vec2 uv = (fc - 0.5 * u_res) / u_res.y;
  float z = u_time * 1.4;
  vec3 ro = vec3(hmPath(z) + (u_mouse.x - 0.5) * 0.9, P_CAMHEIGHT, z);
  vec3 rd = normalize(vec3(uv.x, uv.y + P_TILT, 1.35));
  rd.xy = rot((u_mouse.x - 0.5) * -0.12) * rd.xy;
  rd.xz = rot(atan(hmPath(z + 7.0) - hmPath(z), 7.0)) * rd.xz;

  float haze = exp(-abs(rd.y) * 7.0);
  vec3 sky = mix(C_BG, C_HAZE, haze * 0.9);
  // A faint grid on the sky dome, so the hologram reads all the way up.
  vec2 dome = vec2(atan(rd.x, rd.z) * 9.0, rd.y * 22.0);
  vec2 dq = abs(fract(dome) - 0.5);
  sky += C_GLOW * smoothstep(0.47, 0.5, max(dq.x, dq.y)) * 0.05 * P_GRID * smoothstep(0.0, 0.25, rd.y);

  const float FAR = 48.0;
  float t = 0.1;
  float lastT = t;
  bool hit = false;
  for (int i = 0; i < 120; i++) {
    vec3 p = ro + rd * t;
    float d = p.y - hmHeight(p.xz);
    if (d < 0.002 * t) {
      hit = true;
      break;
    }
    lastT = t;
    t += max(0.015, d * 0.45 + 0.003 * t);
    if (t > FAR) break;
  }

  vec3 col = sky;
  if (hit) {
    float a = lastT;
    float b = t;
    for (int i = 0; i < 6; i++) {
      float m = 0.5 * (a + b);
      vec3 pm = ro + rd * m;
      if (pm.y - hmHeight(pm.xz) < 0.0) b = m;
      else a = m;
    }
    t = b;
    vec3 p = ro + rd * t;
    float e = 0.01 + 0.002 * t;
    float h0 = hmHeight(p.xz);
    vec2 grad = vec2(hmHeight(p.xz + vec2(e, 0.0)) - h0, hmHeight(p.xz + vec2(0.0, e)) - h0) / e;
    vec3 n = normalize(vec3(-grad.x, 1.0, -grad.y));
    float slope = length(grad);

    float pw = t * 1.35 / u_res.y;
    float lw = pw * P_THICKNESS;

    // The wireframe grid, laid over the ground from above.
    float D = P_GRIDDENSITY;
    vec2 gq = abs(fract(p.xz * D) - 0.5);
    float gd = (0.5 - max(gq.x, gq.y)) / D;
    float gAlias = clamp(1.0 - pw * D * 3.0, 0.0, 1.0);
    float grid = (1.0 - smoothstep(0.0, lw, gd)) * gAlias;
    float gridHalo = (1.0 - smoothstep(0.0, lw * 6.0, gd)) * gAlias;

    // Contour lines at even heights.
    float cs = P_CONTOURSTEP / max(P_HEIGHT, 0.2);
    float cd = (0.5 - abs(fract(p.y * cs + 0.5) - 0.5)) / cs / max(slope, 0.25);
    float cAlias = clamp(1.0 - pw * cs * max(slope, 0.25) * 2.5, 0.0, 1.0);
    float contour = (1.0 - smoothstep(0.0, lw * 1.2, cd)) * cAlias;
    float contourHalo = (1.0 - smoothstep(0.0, lw * 7.0, cd)) * cAlias;

    float dif = clamp(dot(n, normalize(vec3(0.3, 0.8, -0.5))), 0.0, 1.0);
    float rim = pow(1.0 - abs(dot(n, -rd)), 3.0);
    float lines = max(grid * P_GRID, contour * P_CONTOURS);
    float halo = max(gridHalo * P_GRID, contourHalo * P_CONTOURS) * 0.22;

    col = C_GLOW * (0.025 + 0.07 * dif) * P_FILL;
    col += C_GLOW * rim * 0.3 * P_GLOW;
    col += C_LINES * lines * (1.0 + 0.4 * P_GLOW);
    col += C_GLOW * halo * P_GLOW;
    col += C_LINES * smoothstep(0.55, 1.0, h0 / (P_HEIGHT * 2.2 + 0.001)) * 0.07;

    float fog = 1.0 - exp(-t * P_FOG * 0.08);
    fog = max(fog, smoothstep(FAR * 0.55, FAR, t));
    col = mix(col, sky, fog);
  }

  // Hologram: scanlines, a rolling bright band and the odd flicker.
  float sl = 0.5 + 0.5 * sin(fc.y * 1.5708 + u_clock * 3.0);
  col *= 1.0 - P_SCANLINES * 0.45 * sl;
  float band = exp(-pow((fract(fc.y / u_res.y * 0.7 - u_clock * 0.11) - 0.5) * 16.0, 2.0));
  col += C_GLOW * band * 0.07 * P_FLICKER;
  float fl = hash21(vec2(floor(u_clock * 24.0), 3.7));
  col *= 1.0 - P_FLICKER * 0.18 * step(0.86, fl);
  return col;
}
`;

// ——— Mesh Gradient ——————————————————————————————————————————————————————————————————————————————————————————————

const MESH_BODY = `
vec3 scene(vec2 fc) {
  vec2 uv = (fc - 0.5 * u_res) / u_res.y;
  uv /= max(P_ZOOM, 0.05);
  float t = u_time * 0.3;
  vec2 w = vec2(fbm(uv * P_WARPSCALE + t * 0.5, 4, 0.5), fbm(uv * P_WARPSCALE + vec2(5.2, 1.3) - t * 0.4, 4, 0.5)) - 0.5;
  uv += w * P_WARP;
  uv = rot(P_SWIRL * 3.0 * (1.0 - smoothstep(0.0, 1.3, length(uv)))) * uv;
  float aspect = u_res.x / u_res.y;
  vec3 acc = vec3(0.0);
  float wsum = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    vec2 c = vec2(sin(t * (0.7 + fi * 0.13) + fi * 1.7), cos(t * (0.6 + fi * 0.11) + fi * 2.9)) * P_SPREAD * vec2(aspect, 1.0) * 0.45;
    float d = length(uv - c);
    float wt = 1.0 / pow(d + 0.02, P_SOFTNESS);
    acc += u_col[i] * u_col[i] * wt;
    wsum += wt;
  }
  return sqrt(acc / wsum);
}
`;

// ——— Aurora ——————————————————————————————————————————————————————————————————————————————————————————————————————

const AURORA_BODY = `
vec3 scene(vec2 fc) {
  vec2 uv = fc / u_res;
  vec2 p = vec2(uv.x * u_res.x / u_res.y, uv.y);
  vec3 col = mix(C_LOW, C_SKY, smoothstep(0.0, 1.0, uv.y));

  vec2 sp = p * 180.0;
  float h = hash21(floor(sp));
  float star = step(1.0 - P_STARS * 0.06, h) * smoothstep(0.35, 0.0, length(fract(sp) - 0.5));
  star *= 1.0 - P_TWINKLE * (0.5 + 0.5 * sin(u_clock * (1.0 + h * 4.0) * 2.0 + h * 40.0));
  col += C_STARS * star * smoothstep(0.15, 0.6, uv.y);

  float t = u_time * 0.25;
  int n = int(P_RIBBONS);
  vec3 aur = vec3(0.0);
  for (int i = 0; i < 5; i++) {
    if (i >= n) break;
    float fi = float(i);
    float x = p.x + fi * 1.3;
    float y = P_HEIGHT - 0.07 * fi
      + P_WAVE * 0.1 * (sin(x * 1.7 + t * 1.3 + fi * 2.0) + 0.6 * sin(x * 3.1 - t * 1.7 + fi))
      + (fbm(vec2(x * 1.2, t * 0.5 + fi), 3, 0.5) - 0.5) * 0.2 * P_WAVE;
    float dy = p.y - y;
    float curtain = dy > 0.0 ? exp(-dy * 4.0 / max(P_TALL, 0.05)) : exp(dy * 40.0);
    float rays = pow(clamp(0.25 + fbm(vec2(x * 16.0 * P_RAYS, t * 2.0 + fi * 7.0), 3, 0.5), 0.0, 1.5), 1.5);
    vec3 c = mix(C_AURORA1, C_AURORA2, smoothstep(0.0, 0.35 * P_TALL, dy));
    aur += c * curtain * rays;
  }
  return col + aur * P_BRIGHTNESS;
}
`;

// ——— Retro Grid ——————————————————————————————————————————————————————————————————————————————————————————————————

const RETRO_BODY = `
vec3 scene(vec2 fc) {
  vec2 uv = (fc - 0.5 * u_res) / u_res.y;
  float hz = P_HORIZON - 0.5;
  float px = 1.0 / u_res.y;

  // Sky, sun, mountains.
  float k = clamp((uv.y - hz) / (0.5 - hz), 0.0, 1.0);
  vec3 sky = mix(C_SKYLOW, C_SKYTOP, smoothstep(0.0, 1.0, k));
  float R = P_SUNSIZE * 0.2;
  vec2 sc = vec2(0.0, hz + R * 0.75);
  float d = length(uv - sc);
  float sy = (uv.y - sc.y) / max(R, 0.001);
  vec3 sun = mix(C_SUNLOW, C_SUNTOP, clamp(sy * 0.5 + 0.5, 0.0, 1.0));
  float gap = mix(0.06, 0.5, clamp((0.15 - sy) / 1.15, 0.0, 1.0)) * step(sy, 0.15);
  float keep = P_STRIPES < 0.5 ? 1.0 : step(gap, fract(sy * P_STRIPES * 0.5 + u_time * 0.15));
  sky = mix(sky, sun, smoothstep(R, R - px * 1.5, d) * keep);
  sky += sun * P_GLOW * 0.35 * exp(-max(d - R, 0.0) * 9.0);
  float mh = hz + P_MOUNTAINS * 0.16 * fbm(vec2(uv.x * 3.0, 3.0), 4, 0.5) * (0.3 + 0.7 * smoothstep(0.0, 0.7, abs(uv.x)));
  sky = mix(sky, C_FLOOR, step(uv.y, mh));
  sky += C_GRID * smoothstep(px * 2.0, 0.0, abs(uv.y - mh)) * 0.7 * step(0.001, P_MOUNTAINS);

  // The floor: a grid running toward the horizon.
  float dy = max(hz - uv.y, 0.0008);
  float z = 0.32 / dy;
  vec2 g = vec2(uv.x * z, z + u_time * 2.0) * P_DENSITY;
  vec2 ld = 0.5 - abs(fract(g) - 0.5);
  vec2 fw = fwidth(g);
  vec2 line = 1.0 - smoothstep(vec2(0.0), fw * P_THICKNESS * 1.2, ld);
  float l = max(line.x, line.y) * clamp(1.0 - max(fw.x, fw.y) * 0.6, 0.0, 1.0);
  vec3 floorCol = C_FLOOR + C_GRID * l * (0.35 + 0.65 * exp(-z * 0.04));
  floorCol += C_GRID * P_GLOW * 0.3 * exp(-dy * 22.0);

  return uv.y > hz ? sky : floorCol;
}
`;

// ——— Silk Waves ——————————————————————————————————————————————————————————————————————————————————————————————————

const SILK_BODY = `
vec3 scene(vec2 fc) {
  vec2 uv = (fc - 0.5 * u_res) / u_res.y;
  vec3 col = C_BG;
  int n = int(P_LINES);
  float t = u_time * 0.6;
  float w = P_THICKNESS * 1.2 / u_res.y;
  for (int i = 0; i < 48; i++) {
    if (i >= n) break;
    float fi = float(i) / max(float(n - 1), 1.0);
    float x = uv.x;
    float y = (fi - 0.5) * P_SPREAD
      + P_AMPLITUDE * 0.2 * sin(x * P_FREQX + t + fi * P_FREQY)
      + P_AMPLITUDE * 0.08 * sin(x * P_FREQX * 2.3 - t * 1.3 + fi * P_FREQY * 1.7)
      + (vnoise(vec2(x * P_DETAIL + t * 0.4, fi * 4.0)) - 0.5) * 0.25 * P_ROUGHNESS;
    float d = abs(uv.y - y);
    float depth = mix(1.0, 0.3 + 0.7 * fi, P_DEPTH);
    float core = 1.0 - smoothstep(0.0, w, d);
    float halo = exp(-d * 90.0 / max(P_GLOW, 0.05)) * 0.3 * P_GLOW;
    vec3 lc = fi < 0.5 ? mix(C_LINE1, C_LINE2, fi * 2.0) : mix(C_LINE2, C_LINE3, fi * 2.0 - 1.0);
    col += lc * (core + halo) * depth;
  }
  return col;
}
`;

// ——— Starfield ———————————————————————————————————————————————————————————————————————————————————————————————————

const STAR_BODY = `
vec3 scene(vec2 fc) {
  vec2 uv = (fc - 0.5 * u_res) / u_res.y;
  uv = rot(u_time * P_SPIN * 0.15) * uv;
  vec3 col = C_BG;
  float nb = fbm(uv * P_NEBSCALE * 2.0 + vec2(u_time * 0.02, 0.0), 5, 0.5);
  float nb2 = fbm(uv * P_NEBSCALE * 3.0 - vec2(0.0, u_time * 0.03) + 7.0, 5, 0.5);
  col += (C_NEB1 * smoothstep(0.35, 0.9, nb) + C_NEB2 * smoothstep(0.4, 0.95, nb2)) * P_NEBULA;

  int L = int(P_LAYERS);
  vec2 dir = normalize(uv + 1e-4);
  for (int i = 0; i < 10; i++) {
    if (i >= L) break;
    float fi = float(i) / float(L);
    float depth = fract(fi + u_time * 0.08);
    float scale = mix(26.0, 0.7, depth);
    float fade = depth * smoothstep(1.0, 0.85, depth);
    vec2 sp = uv * scale + float(i) * 17.3;
    vec2 id = floor(sp);
    float h = hash21(id + float(i) * 3.1);
    if (h < 1.0 - P_DENSITY * 0.5) continue;
    vec2 o = vec2(hash21(id + 1.3), hash21(id + 7.7)) - 0.5;
    vec2 q = fract(sp) - 0.5 - o * 0.7;
    float along = dot(q, dir) / (1.0 + P_STREAK * 10.0 * depth * length(uv));
    float across = dot(q, vec2(-dir.y, dir.x));
    float d = length(vec2(along, across));
    float size = P_SIZE * 0.035 * (0.5 + h);
    float s = smoothstep(size, 0.0, d) + 0.18 * smoothstep(size * 4.0, 0.0, d);
    float tw = 1.0 - P_TWINKLE * 0.5 * (0.5 + 0.5 * sin(u_clock * (2.0 + h * 6.0) + h * 30.0));
    col += C_STAR * s * fade * tw;
  }
  return col;
}
`;

// ——— Gradient ————————————————————————————————————————————————————————————————————————————————————————————————————

const GRADIENT_BODY = `
vec3 scene(vec2 fc) {
  vec2 uv = (fc - 0.5 * u_res) / u_res.y;
  float a = radians(P_ANGLE) + u_time * 0.25;
  int style = int(P_STYLE + 0.5);
  float sc = max(P_SCALE, 0.05);
  uv += (vec2(fbm(uv * 2.5 + u_time * 0.1, 3, 0.5), fbm(uv * 2.5 + 9.0 - u_time * 0.1, 3, 0.5)) - 0.5) * P_WAVE;
  float x;
  if (style == 0) x = dot(uv, vec2(sin(a), cos(a))) / sc + 0.5; // CSS angles: 0° up, 90° right
  else if (style == 1) x = length(uv) / sc * 1.3;
  else if (style == 2) x = abs(fract(atan(uv.y, uv.x) / 6.28318 + a / 6.28318) * 2.0 - 1.0);
  else {
    vec2 r = abs(rot(a) * uv);
    x = (r.x + r.y) / sc;
  }
  x = clamp(x, 0.0, 1.0);
  if (P_BANDS > 0.5) x = floor(x * P_BANDS) / max(P_BANDS - 1.0, 1.0);
  float m = clamp(P_MIDPOINT, 0.02, 0.98);
  vec3 lo = mix(C_A * C_A, C_B * C_B, smoothstep(0.0, m, x));
  vec3 hi = mix(C_B * C_B, C_C * C_C, smoothstep(m, 1.0, x));
  return sqrt(x < m ? lo : hi);
}
`;

export const BG_PRESETS: BgPreset[] = [
  {
    id: "hologram-mountains",
    name: "Hologram Mountains",
    blurb: "A 3D wireframe flight over mountain ranges, drawn like a hologram.",
    body: HOLOGRAM_BODY,
    colors: [
      { key: "bg", label: "Background", value: "#05070a", role: "dark" },
      { key: "lines", label: "Lines", value: "#e6edf5", role: "light" },
      { key: "glow", label: "Glow", value: "#8a97a8" },
      { key: "haze", label: "Horizon haze", value: "#1a2230", role: "dark" },
    ],
    params: [
      speed(0.5),
      { key: "height", label: "Mountain height", min: 0.2, max: 3, step: 0.05, value: 1.4 },
      { key: "scale", label: "Range size", min: 0.3, max: 3, step: 0.05, value: 1 },
      { key: "detail", label: "Detail", min: 1, max: 8, step: 1, value: 5 },
      { key: "roughness", label: "Roughness", min: 0.2, max: 0.8, step: 0.01, value: 0.5 },
      { key: "grid", label: "Grid lines", min: 0, max: 1.5, step: 0.05, value: 0.55 },
      { key: "gridDensity", label: "Grid density", min: 0.3, max: 6, step: 0.1, value: 1.2 },
      { key: "contours", label: "Contour lines", min: 0, max: 1.5, step: 0.05, value: 0.85 },
      { key: "contourStep", label: "Contour count", min: 2, max: 40, step: 1, value: 9 },
      { key: "thickness", label: "Thickness", min: 0.3, max: 4, step: 0.05, value: 1.2 },
      { key: "glow", label: "Glow", min: 0, max: 2, step: 0.05, value: 0.9 },
      { key: "fill", label: "Solid fill", min: 0, max: 3, step: 0.05, value: 1 },
      { key: "fog", label: "Fog", min: 0, max: 1.5, step: 0.05, value: 0.45 },
      { key: "scanlines", label: "Scanlines", min: 0, max: 1, step: 0.05, value: 0.35 },
      { key: "flicker", label: "Flicker", min: 0, max: 1, step: 0.05, value: 0.3 },
      { key: "camHeight", label: "Camera height", min: 0.4, max: 4, step: 0.05, value: 1.5 },
      { key: "tilt", label: "Camera tilt", min: -0.6, max: 0.3, step: 0.01, value: -0.08 },
    ],
    palettes: [
      { name: "Mono", colors: ["#05070a", "#e6edf5", "#8a97a8", "#1a2230"] },
      { name: "Cyan", colors: ["#02070b", "#8ff8ff", "#1aa5c8", "#06202a"] },
      { name: "Terminal", colors: ["#010802", "#a6ff8f", "#2bd14b", "#062010"] },
      { name: "Amber", colors: ["#0a0602", "#ffd08a", "#d97a12", "#1d1206"] },
      { name: "Magenta", colors: ["#09030b", "#ffb3f1", "#c03aa8", "#1e0820"] },
    ],
  },
  {
    id: "mesh-gradient",
    name: "Mesh Gradient",
    blurb: "Five free colours melting into each other.",
    body: MESH_BODY,
    colors: [
      { key: "c1", label: "Colour 1", value: "#ff6b9d" },
      { key: "c2", label: "Colour 2", value: "#4f7cff" },
      { key: "c3", label: "Colour 3", value: "#ffd166" },
      { key: "c4", label: "Colour 4", value: "#06d6a0" },
      { key: "c5", label: "Colour 5", value: "#a78bfa" },
    ],
    params: [
      speed(0.5),
      { key: "zoom", label: "Zoom", min: 0.3, max: 3, step: 0.05, value: 1 },
      { key: "spread", label: "Spread", min: 0, max: 1.6, step: 0.05, value: 0.75 },
      { key: "softness", label: "Softness", min: 0.6, max: 6, step: 0.1, value: 2.2 },
      { key: "warp", label: "Warp", min: 0, max: 1.5, step: 0.05, value: 0.35 },
      { key: "warpScale", label: "Warp size", min: 0.2, max: 4, step: 0.05, value: 1.4 },
      { key: "swirl", label: "Swirl", min: -1, max: 1, step: 0.05, value: 0.2 },
    ],
    palettes: [
      { name: "Candy", colors: ["#ff6b9d", "#4f7cff", "#ffd166", "#06d6a0", "#a78bfa"] },
      { name: "Peach", colors: ["#ffb4a2", "#e5989b", "#ffcdb2", "#b5838d", "#fde2e4"] },
      { name: "Ocean", colors: ["#03045e", "#0077b6", "#00b4d8", "#90e0ef", "#023e8a"] },
      { name: "Lime", colors: ["#d9ed92", "#76c893", "#34a0a4", "#1a759f", "#b5e48c"] },
      { name: "Dusk", colors: ["#2b2d42", "#8d99ae", "#ef233c", "#d90429", "#edf2f4"] },
    ],
    finish: { vignette: 0, grain: 0.04 },
  },
  {
    id: "aurora",
    name: "Aurora",
    blurb: "Curtains of northern lights over a starry sky.",
    body: AURORA_BODY,
    colors: [
      { key: "sky", label: "Sky", value: "#040714", role: "dark" },
      { key: "low", label: "Horizon", value: "#0a1a2c", role: "dark" },
      { key: "aurora1", label: "Aurora low", value: "#2bffb0" },
      { key: "aurora2", label: "Aurora high", value: "#7c5cff" },
      { key: "stars", label: "Stars", value: "#e8f0ff", role: "light" },
    ],
    params: [
      speed(0.6),
      { key: "ribbons", label: "Ribbons", min: 1, max: 5, step: 1, value: 3 },
      { key: "height", label: "Height", min: 0.1, max: 0.9, step: 0.01, value: 0.45 },
      { key: "tall", label: "Curtain length", min: 0.1, max: 1.5, step: 0.05, value: 0.55 },
      { key: "wave", label: "Waviness", min: 0, max: 3, step: 0.05, value: 1 },
      { key: "rays", label: "Rays", min: 0.2, max: 3, step: 0.05, value: 1 },
      { key: "brightness", label: "Brightness", min: 0, max: 2, step: 0.05, value: 0.9 },
      { key: "stars", label: "Stars", min: 0, max: 1, step: 0.05, value: 0.6 },
      { key: "twinkle", label: "Twinkle", min: 0, max: 1, step: 0.05, value: 0.5 },
    ],
    palettes: [
      { name: "Boreal", colors: ["#040714", "#0a1a2c", "#2bffb0", "#7c5cff", "#e8f0ff"] },
      { name: "Rose", colors: ["#0b0412", "#1f0a22", "#ff5fa2", "#ffb86b", "#fff0f6"] },
      { name: "Ice", colors: ["#02060d", "#0b1e33", "#7fe7ff", "#d3f6ff", "#ffffff"] },
      { name: "Ember", colors: ["#080303", "#1c0805", "#ff7a2f", "#ff2f6b", "#ffe7cf"] },
    ],
  },
  {
    id: "retro-grid",
    name: "Retro Grid",
    blurb: "A neon floor racing toward a striped sunset.",
    body: RETRO_BODY,
    colors: [
      { key: "skyTop", label: "Sky top", value: "#0d0221", role: "dark" },
      { key: "skyLow", label: "Sky low", value: "#3b0a54" },
      { key: "sunTop", label: "Sun top", value: "#ffd319" },
      { key: "sunLow", label: "Sun bottom", value: "#ff2975" },
      { key: "grid", label: "Grid", value: "#2de2e6", role: "light" },
      { key: "floor", label: "Floor", value: "#0a0118", role: "dark" },
    ],
    params: [
      speed(0.6),
      { key: "density", label: "Grid density", min: 0.3, max: 4, step: 0.05, value: 1.2 },
      { key: "thickness", label: "Thickness", min: 0.3, max: 4, step: 0.05, value: 1.3 },
      { key: "horizon", label: "Horizon", min: 0.2, max: 0.8, step: 0.01, value: 0.45 },
      { key: "sunSize", label: "Sun size", min: 0, max: 2.5, step: 0.05, value: 1 },
      { key: "stripes", label: "Sun stripes", min: 0, max: 16, step: 1, value: 8 },
      { key: "glow", label: "Glow", min: 0, max: 2, step: 0.05, value: 0.8 },
      { key: "mountains", label: "Mountains", min: 0, max: 1.5, step: 0.05, value: 0.6 },
    ],
    palettes: [
      { name: "Outrun", colors: ["#0d0221", "#3b0a54", "#ffd319", "#ff2975", "#2de2e6", "#0a0118"] },
      { name: "Vapor", colors: ["#1a0b2e", "#ff71ce", "#fffb96", "#ff71ce", "#01cdfe", "#120624"] },
      { name: "Toxic", colors: ["#020a04", "#0b3d1a", "#eaff6b", "#39ff88", "#39ff88", "#010603"] },
      { name: "Mono", colors: ["#050505", "#2a2a2a", "#ffffff", "#9a9a9a", "#e6e6e6", "#000000"] },
    ],
    finish: { vignette: 0.25, grain: 0.03 },
  },
  {
    id: "silk-waves",
    name: "Silk Waves",
    blurb: "Glowing lines flowing like silk.",
    body: SILK_BODY,
    colors: [
      { key: "bg", label: "Background", value: "#07060b", role: "dark" },
      { key: "line1", label: "Line start", value: "#4f7cff" },
      { key: "line2", label: "Line middle", value: "#a78bfa" },
      { key: "line3", label: "Line end", value: "#ff6b9d" },
    ],
    params: [
      speed(0.5),
      { key: "lines", label: "Lines", min: 2, max: 48, step: 1, value: 24 },
      { key: "amplitude", label: "Amplitude", min: 0, max: 3, step: 0.05, value: 1 },
      { key: "freqX", label: "Frequency X", min: 0.5, max: 10, step: 0.1, value: 3 },
      { key: "freqY", label: "Frequency Y", min: 0, max: 10, step: 0.1, value: 3 },
      { key: "spread", label: "Spread", min: 0.05, max: 1.5, step: 0.01, value: 0.7 },
      { key: "detail", label: "Detail", min: 0.5, max: 10, step: 0.1, value: 2.5 },
      { key: "roughness", label: "Roughness", min: 0, max: 1, step: 0.05, value: 0.3 },
      { key: "thickness", label: "Thickness", min: 0.3, max: 5, step: 0.05, value: 1.2 },
      { key: "glow", label: "Glow", min: 0, max: 2, step: 0.05, value: 0.5 },
      { key: "depth", label: "Depth", min: 0, max: 1, step: 0.05, value: 0.6 },
    ],
    palettes: [
      { name: "Violet", colors: ["#07060b", "#4f7cff", "#a78bfa", "#ff6b9d"] },
      { name: "Gold", colors: ["#0a0704", "#ffd166", "#ff8c42", "#ef476f"] },
      { name: "Mint", colors: ["#030a08", "#06d6a0", "#22d3ee", "#e0fbfc"] },
      { name: "Paper", colors: ["#f4f1ea", "#1d3557", "#457b9d", "#e63946"] },
    ],
  },
  {
    id: "starfield",
    name: "Starfield",
    blurb: "Flying through stars and nebula clouds.",
    body: STAR_BODY,
    colors: [
      { key: "bg", label: "Space", value: "#020208", role: "dark" },
      { key: "star", label: "Stars", value: "#f1f4ff", role: "light" },
      { key: "neb1", label: "Nebula 1", value: "#4a1f8a" },
      { key: "neb2", label: "Nebula 2", value: "#0e5c7d" },
    ],
    params: [
      speed(0.6),
      { key: "layers", label: "Layers", min: 1, max: 10, step: 1, value: 7 },
      { key: "density", label: "Density", min: 0.1, max: 1, step: 0.05, value: 0.6 },
      { key: "size", label: "Star size", min: 0.3, max: 3, step: 0.05, value: 1 },
      { key: "streak", label: "Streaks", min: 0, max: 1, step: 0.05, value: 0.3 },
      { key: "twinkle", label: "Twinkle", min: 0, max: 1, step: 0.05, value: 0.4 },
      { key: "nebula", label: "Nebula", min: 0, max: 1.5, step: 0.05, value: 0.6 },
      { key: "nebScale", label: "Nebula size", min: 0.3, max: 3, step: 0.05, value: 1 },
      { key: "spin", label: "Spin", min: -1, max: 1, step: 0.05, value: 0 },
    ],
    palettes: [
      { name: "Deep", colors: ["#020208", "#f1f4ff", "#4a1f8a", "#0e5c7d"] },
      { name: "Nova", colors: ["#060203", "#fff2df", "#a8321e", "#5c1a6b"] },
      { name: "Teal", colors: ["#010506", "#e6ffff", "#00796b", "#1a237e"] },
    ],
  },
  {
    id: "gradient",
    name: "Gradient",
    blurb: "A plain gradient: linear, radial, conic or diamond.",
    body: GRADIENT_BODY,
    colors: [
      { key: "a", label: "Start", value: "#ff6b9d" },
      { key: "b", label: "Middle", value: "#a78bfa" },
      { key: "c", label: "End", value: "#4f7cff" },
    ],
    params: [
      speed(0),
      { key: "style", label: "Style", min: 0, max: 3, step: 1, value: 0, options: ["Linear", "Radial", "Conic", "Diamond"] },
      { key: "angle", label: "Angle", min: 0, max: 360, step: 1, value: 135 },
      { key: "scale", label: "Scale", min: 0.3, max: 3, step: 0.05, value: 1.6 },
      { key: "midpoint", label: "Midpoint", min: 0.05, max: 0.95, step: 0.01, value: 0.5 },
      { key: "wave", label: "Wobble", min: 0, max: 1, step: 0.01, value: 0 },
      { key: "bands", label: "Bands", min: 0, max: 16, step: 1, value: 0 },
    ],
    palettes: [
      { name: "Candy", colors: ["#ff6b9d", "#a78bfa", "#4f7cff"] },
      { name: "Sunset", colors: ["#f9c74f", "#f3722c", "#6a0572"] },
      { name: "Forest", colors: ["#d8f3dc", "#52b788", "#081c15"] },
      { name: "Night", colors: ["#0f0c29", "#302b63", "#24243e"] },
      { name: "Mono", colors: ["#ffffff", "#8a8a8a", "#000000"] },
    ],
    finish: { vignette: 0, grain: 0.02 },
  },
];

export const BG_PRESET_MAP: Record<string, BgPreset> = Object.fromEntries(BG_PRESETS.map((p) => [p.id, p]));

const define = (prefix: string, key: string) => `${prefix}_${key.toUpperCase()}`;

/** The full fragment shader for a background. */
export function buildFrag(p: BgPreset): string {
  const defs = [
    ...p.params.map((d, i) => `#define ${define("P", d.key)} u_v[${i}]`),
    ...p.colors.map((d, i) => `#define ${define("C", d.key)} u_col[${i}]`),
  ].join("\n");
  return `${PRELUDE}\n${defs}\n${p.body}\n${MAIN}`;
}

/** Everything someone can change on one background. */
export interface BgSettings {
  colors: string[];
  params: number[];
  finish: number[];
}

export function defaultSettings(p: BgPreset): BgSettings {
  return {
    colors: p.colors.map((c) => c.value),
    params: p.params.map((d) => d.value),
    finish: FINISH_DEFS.map((d) => p.finish?.[d.key] ?? d.value),
  };
}

const clampTo = (d: BgParamDef, v: unknown) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(d.max, Math.max(d.min, v)) : d.value;

/** Saved settings, checked against the background's own lists. Anything missing or broken takes its default. */
export function parseSettings(p: BgPreset, raw: unknown): BgSettings {
  const base = defaultSettings(p);
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<Record<keyof BgSettings, unknown>>;
  const arr = (v: unknown) => (Array.isArray(v) ? v : []);
  return {
    colors: base.colors.map((c, i) => (typeof arr(r.colors)[i] === "string" ? normalizeHex(arr(r.colors)[i] as string) ?? c : c)),
    params: p.params.map((d, i) => clampTo(d, arr(r.params)[i])),
    finish: FINISH_DEFS.map((d, i) => (i < arr(r.finish).length ? clampTo(d, arr(r.finish)[i]) : base.finish[i])),
  };
}

/** What the runtime reads, from settings. */
export function toConfig(p: BgPreset, s: BgSettings, extra: { paused?: boolean; scale?: number } = {}): BgConfig {
  return {
    colors: s.colors.flatMap((hex) => hexToRgb(hex).map((n) => n / 255)),
    params: s.params,
    finish: s.finish,
    speed: s.params[p.params.findIndex((d) => d.key === "speed")] ?? 1,
    paused: extra.paused ?? false,
    scale: extra.scale ?? 1,
  };
}

/** A fresh colour scheme that keeps each colour's job: dark stays dark, light stays light. */
export function shuffleColors(p: BgPreset, rand: () => number = Math.random): string[] {
  const base = rand() * 360;
  const spread = 40 + rand() * 140;
  return p.colors.map((c, i) => {
    const h = (base + (i - 1) * spread * (rand() > 0.5 ? 1 : -1) + 360) % 360;
    if (c.role === "dark") return rgbToHex(hslToRgb(h, 0.5 + rand() * 0.3, 0.03 + rand() * 0.07));
    if (c.role === "light") return rgbToHex(hslToRgb(h, 0.3 + rand() * 0.5, 0.82 + rand() * 0.12));
    return rgbToHex(hslToRgb(h, 0.65 + rand() * 0.3, 0.45 + rand() * 0.2));
  });
}

/** Random settings for every control, inside a calmer middle band of each range. */
export function shuffleParams(p: BgPreset, rand: () => number = Math.random): number[] {
  return p.params.map((d) => {
    if (d.key === "speed") return d.value;
    const lo = d.min + (d.max - d.min) * 0.15;
    const hi = d.max - (d.max - d.min) * 0.15;
    const v = d.options ? Math.floor(rand() * d.options.length) : lo + rand() * (hi - lo);
    return Math.round(v / d.step) * d.step;
  });
}

const pascal = (s: string) =>
  s
    .split(/[^a-z0-9]+/i)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join("");

const round = (n: number) => Math.round(n * 10000) / 10000;

function configLiteral(p: BgPreset, s: BgSettings): string {
  const c = toConfig(p, s);
  return `{
  colors: [${c.colors.map(round).join(", ")}],
  params: [${c.params.map(round).join(", ")}],
  finish: [${c.finish.map(round).join(", ")}],
  speed: ${round(c.speed)},
  paused: false,
  scale: 1,
}`;
}

/** The background as one React component file, with the runtime and the shader inside. */
export function exportReact(p: BgPreset, s: BgSettings, runtimeSource: string): string {
  const runtime = runtimeRegion(runtimeSource);
  const name = `${pascal(p.name)}Background`;
  return `"use client";

// ${p.name}: made in the kinetixUI Lab. Fills its parent; put it behind your content.
import { useEffect, useRef, type CSSProperties } from "react";

const FRAG = ${JSON.stringify(buildFrag(p))};

const CONFIG: BgConfig = ${configLiteral(p, s)};

${runtime}

export default function ${name}({ className, style }: { className?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (!ref.current) return;
    const bg = startBackground(ref.current, FRAG, { ...CONFIG });
    return () => bg.stop();
  }, []);
  return <canvas ref={ref} aria-hidden="true" className={className} style={{ display: "block", width: "100%", height: "100%", ...style }} />;
}
`;
}

/** The background as a standalone HTML page. */
export function exportHtml(p: BgPreset, s: BgSettings, runtimeSource: string): string {
  const js = stripTypes(runtimeRegion(runtimeSource));
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${p.name}</title>
<style>html,body{margin:0;height:100%;background:${s.colors[0]}}canvas{position:fixed;inset:0;width:100%;height:100%;display:block}</style>
</head>
<body>
<canvas id="bg" aria-hidden="true"></canvas>
<script>
${js}
startBackground(document.getElementById("bg"), ${JSON.stringify(buildFrag(p))}, ${configLiteral(p, s)});
</script>
</body>
</html>
`;
}

/** The part of bgRuntime.ts between its markers. */
export function runtimeRegion(source: string): string {
  const start = source.indexOf("// kinetix:bg-runtime:start");
  const end = source.indexOf("// kinetix:bg-runtime:end");
  if (start < 0 || end < 0) throw new Error("bg runtime markers missing");
  return source.slice(source.indexOf("\n", start) + 1, end).trim();
}

/**
 * Turns the runtime's TypeScript into plain JavaScript for the HTML export. The runtime is written to keep this
 * simple: interfaces at the top, and type annotations only of the kinds removed here.
 */
export function stripTypes(ts: string): string {
  return ts
    .replace(/(?:\/\*\*[^]*?\*\/\s*)?interface \w+ \{[^]*?\n\}\n*/g, "")
    .replace(/\): BgHandle \{/g, ") {")
    .replace(/\): Float32Array \{/g, ") {")
    .replace(/: BgHandle =/g, " =")
    .replace(/\(([^()]*?)\)( =>|\s*\{)/g, (_m, args: string, tail: string) => `(${args.replace(/:\s*[A-Za-z][\w.]*(\[\])?/g, "")})${tail}`);
}
