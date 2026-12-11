import { withPrelude } from "./prelude";

/**
 * Neon Topography: glowing elevation contour lines (minor and major) over a softly hill-shaded map. The terrain is
 * 2D simplex noise; its gradient is measured one pixel over, so every line is exactly as wide on screen no matter how
 * steep the ground is. The pointer sinks a gravity well that pulls the contours into rings.
 *
 * u_p.x = contour levels, u_p.y = scale, u_p.z = glow
 * u_c1 = low ground and minor lines, u_c2 = lines, u_c3 = peaks (major lines up high)
 */
export const NEON_TOPOGRAPHY_FRAG = withPrelude(`
vec3 topoPermute(vec3 x) {
  return mod(((x * 34.0) + 1.0) * x, 289.0);
}

// 2D simplex noise (Ashima Arts / Stefan Gustavson, MIT).
float topoSimplex(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod(i, 289.0);
  vec3 p = topoPermute(topoPermute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

// Terrain height at screen point s (height = 1), with the gravity well sunk in at the pointer.
float topoHeight(vec2 s, vec2 well, float t) {
  vec2 dm = s - well;
  float pull = exp(-dot(dm, dm) * 9.0) * u_mouseAmt;
  vec2 p = (s - dm * pull * 0.35) * max(u_p.y, 0.1);
  float h = 0.0;
  float a = 0.6;
  vec2 drift = vec2(t * 0.05, t * 0.03);
  for (int i = 0; i < 4; i++) {
    h += a * topoSimplex(p + drift);
    p = mat2(0.8, 0.6, -0.6, 0.8) * p * 2.1 + vec2(1.7, 9.2);
    drift = vec2(-drift.y, drift.x) * 1.4;
    a *= 0.45;
  }
  return h - pull * 1.1;
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  float t = u_time;
  float inv = 1.0 / u_res.y;
  vec2 s = (fc - 0.5 * u_res) * inv;
  vec2 well = (u_mouse - 0.5) * vec2(u_res.x * inv, 1.0);

  float h = topoHeight(s, well, t);
  float hx = topoHeight(s + vec2(inv, 0.0), well, t);
  float hy = topoHeight(s + vec2(0.0, inv), well, t);
  vec2 gh = vec2(hx - h, hy - h);

  // Distance to the nearest contour, in pixels: level offset divided by levels-per-pixel.
  float levels = max(u_p.x, 1.0);
  float v = h * levels;
  float gv = length(gh) * levels + 1e-5;
  float k = clamp(u_res.y / 900.0, 0.75, 2.5);
  float fv = fract(v);
  float dMinor = min(fv, 1.0 - fv) / gv;
  float f5 = fract(v * 0.2);
  float dMajor = min(f5, 1.0 - f5) * 5.0 / gv;

  // Crisp anti-aliased cores; fade lines out where they crowd closer than a few pixels.
  float minor = (1.0 - smoothstep(0.35 * k, 0.35 * k + 1.0, dMinor)) * (1.0 - smoothstep(0.18, 0.45, gv));
  float major = (1.0 - smoothstep(0.9 * k, 0.9 * k + 1.1, dMajor)) * (1.0 - smoothstep(0.9, 2.2, gv));
  float glow = u_p.z;
  float gMinor = exp(-dMinor / (5.0 * k)) * (1.0 - smoothstep(0.1, 0.4, gv));
  float gMajor = exp(-dMajor / (12.0 * k)) * (1.0 - smoothstep(0.6, 2.0, gv));

  // Shaded field: elevation tint plus soft hill shading from the top left.
  float elev = smoothstep(-0.9, 0.9, h);
  vec3 n = normalize(vec3(-gh * u_res.y * 0.35, 1.0));
  float shade = dot(n, normalize(vec3(-0.5, 0.6, 0.65)));
  vec3 field = mix(u_bg, mix(u_bg, u_c1, 0.3), elev) * (0.8 + 0.3 * shade);

  vec3 lineCol = mix(u_c1, u_c2, smoothstep(0.15, 0.7, elev));
  vec3 majorCol = mix(u_c2, u_c3, smoothstep(0.3, 0.95, elev));
  vec2 dw = s - well;
  float near = exp(-dot(dw, dw) * 6.0) * u_mouseAmt;

  vec3 col = field;
  col += lineCol * gMinor * 0.35 * glow;
  col += majorCol * gMajor * 0.45 * glow;
  col = mix(col, lineCol * (1.1 + near), minor * 0.75);
  col = mix(col, majorCol * (1.28 + near * 0.6), major);
  col += u_c2 * near * 0.08 * glow;

  vec2 q = fc / u_res - 0.5;
  col *= 1.0 - dot(q, q) * 0.55;
  gl_FragColor = vec4(kxFinish(col), 1.0);
}
`);
