import { withPrelude } from "./prelude";

/**
 * Northern Lights: three aurora curtains over a pine-lined lake. Each curtain has a sharp lower edge that wanders on
 * fractal noise and fades upward, broken into fine vertical rays, with bright waves travelling along it. The lake
 * mirrors the sky with a gentle ripple. The pointer sways the curtains and brightens them where it is.
 *
 * u_p.x = intensity, u_p.y = ripple, u_p.z = height
 * u_c1 = upper curtain, u_c2 = curtain, u_c3 = lower edge and stars
 */
export const NORTHERN_LIGHTS_FRAG = withPrelude(`
float nlNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = kxHash(i);
  float b = kxHash(i + vec2(1.0, 0.0));
  float c = kxHash(i + vec2(0.0, 1.0));
  float d = kxHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float nlFbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * nlNoise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

vec3 nlAurora(vec2 s, float t, vec2 m, float height, float ripple) {
  vec3 light = vec3(0.0);
  for (int k = 0; k < 3; k++) {
    float fk = float(k);
    float x = s.x + m.x * (0.25 + fk * 0.08);
    float base = mix(-0.08, 0.12, height) + fk * 0.08
      + ripple * 0.11 * (nlFbm(vec2(x * 0.8 + fk * 3.7, t * 0.05 + fk * 1.3)) - 0.5) * 2.0
      + 0.035 * sin(x * 1.4 + t * 0.25 + fk * 2.0);
    float dy = s.y - base;
    float fold = x + 0.05 * ripple * sin(s.y * 5.0 + t * 0.6 + fk * 1.9);
    float rays = nlNoise(vec2(fold * 36.0 + fk * 11.0, t * 0.4 + fk * 5.0));
    rays = 0.3 + 0.7 * rays * rays;
    float band = smoothstep(-0.012, 0.012, dy) * exp(-max(dy, 0.0) * mix(3.2, 6.0, fk * 0.5));
    float wave = 0.55 + 0.45 * sin(x * 2.6 - t * 0.7 + fk * 1.7);
    vec3 c = mix(u_c3, u_c2, smoothstep(0.0, 0.05, dy));
    c = mix(c, u_c1, smoothstep(0.07, 0.32, dy));
    light += c * band * rays * wave * (1.0 - fk * 0.25);
  }
  return light;
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  float aspect = u_res.x / u_res.y;
  vec2 s = (fc - 0.5 * u_res) / u_res.y;
  float t = u_time;
  float px = 1.0 / u_res.y;

  // Below the shoreline, draw the mirrored sky with a ripple.
  float horizon = -0.22;
  bool lake = s.y < horizon;
  vec2 q = s;
  if (lake) {
    q.y = 2.0 * horizon - s.y;
    q.x += 0.004 * sin(s.y * 120.0 + t * 1.3) * (1.0 + (horizon - s.y) * 8.0);
  }
  vec2 m = (u_mouse - 0.5) * u_mouseAmt;

  vec3 col = mix(mix(u_bg, u_c1, 0.15), u_bg, smoothstep(horizon, 0.5, q.y));
  vec2 g = q * 90.0;
  vec2 gi = floor(g);
  vec2 sp = vec2(kxHash(gi), kxHash(gi + 3.7)) * 0.8 + 0.1;
  float dpx = length(fract(g) - sp) / 90.0 / px;
  float star = exp(-dpx * dpx / 1.2) * step(0.86, kxHash(gi + 9.1)) * (0.6 + 0.4 * sin(t * 3.0 + kxHash(gi) * 40.0));
  col += u_c3 * star * 0.7 * smoothstep(horizon, horizon + 0.2, q.y);

  vec3 aur = nlAurora(q, t, m, clamp(u_p.z, 0.0, 1.0), u_p.y) * u_p.x;
  vec2 dm = q - (u_mouse - 0.5) * vec2(aspect, 1.0);
  aur *= 1.0 + 0.5 * exp(-dot(dm, dm) * 8.0) * u_mouseAmt;
  col += 1.0 - exp(-aur * 1.3);

  // Hills rising at the sides, topped with a jagged line of pines.
  float edge = smoothstep(0.05, 0.95, abs(q.x) / (0.5 * aspect));
  float hill = horizon + 0.012 + 0.11 * edge * edge + 0.015 * sin(q.x * 3.7 + 1.0);
  float tri = abs(fract(q.x * 42.0) - 0.5) * 2.0;
  float sil = hill + (1.0 - tri) * (0.012 + 0.03 * kxHash(vec2(floor(q.x * 42.0), 4.2))) * (0.4 + 0.6 * edge);
  col = mix(col, mix(u_bg, u_c1, 0.06) * 0.6, smoothstep(px, -px, q.y - sil));
  if (lake) col = mix(u_bg * 0.8, col, 0.55);

  vec2 vq = fc / u_res - 0.5;
  col *= 1.0 - dot(vq, vq) * 0.45;
  gl_FragColor = vec4(kxFinish(col), 1.0);
}
`);
