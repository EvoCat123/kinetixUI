import { withPrelude } from "./prelude";

/**
 * Northern Lights: a living aurora over a frozen lake, seen from a snowy shore between tall pines. The aurora is
 * traced in 3D: a stack of glowing sheets high overhead, each cut into thin ribbons by a noise field, so in perspective
 * the ribbons rise into curtains of fine rays. The field is warped, turned and carried around by slow noise in time,
 * so the curtains wander, fold, split and fade wherever they like and never swing back and forth. The lake mirrors
 * it; snow-capped pines stand in front, rim-lit by the aurora. The pointer pulls and brightens the curtains near it.
 *
 * u_p.x = intensity, u_p.y = ripple, u_p.z = height
 * u_c1 = upper curtain, u_c2 = curtain, u_c3 = lower edge, stars and snow light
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

float nlNoise1(float x) {
  float i = floor(x);
  float f = fract(x);
  return mix(kxHash(vec2(i, 3.7)), kxHash(vec2(i + 1.0, 3.7)), f * f * (3.0 - 2.0 * f));
}

// A slow wander in time that never repeats: two octaves of 1D noise, centred on zero.
float nlWander(float t, float seed) {
  return (nlNoise1(t + seed) - 0.5) * 2.0 + (nlNoise1(t * 2.3 + seed * 1.7) - 0.5);
}

// The aurora's ribbons on one sheet: thin bright lines where a warped noise field crosses its middle.
float nlField(vec2 p, float t, float ripple, vec2 pull) {
  // The whole pattern drifts and turns on noise, so it goes wherever it likes.
  float ang = nlWander(t * 0.05, 1.0) * 1.2;
  float c = cos(ang);
  float sn = sin(ang);
  p = mat2(c, -sn, sn, c) * p;
  p += vec2(nlWander(t * 0.04, 7.0), nlWander(t * 0.04, 13.0)) * 3.0 + pull;
  vec2 w = vec2(nlNoise(p * 0.35 + t * 0.06), nlNoise(p * 0.35 + vec2(5.2, 1.3) - t * 0.05));
  p += (w - 0.5) * 2.6 * ripple;
  float n = nlNoise(p * 0.55) * 0.65 + nlNoise(p * 1.3 + 3.1) * 0.35;
  float line = pow(1.0 - abs(n * 2.0 - 1.0), 6.0);
  // Some stretches flare up and others go dark, moving on their own.
  float flare = smoothstep(0.25, 0.8, nlNoise(p * 0.18 + vec2(t * 0.11, -t * 0.07)));
  return line * (0.35 + 1.25 * flare);
}

// Sky above the horizon in direction rd: night gradient, stars and the aurora traced through its sheets.
vec3 nlSky(vec3 rd, vec2 s, float t, float px, float height, float ripple, vec2 pull, float boost) {
  float up = max(rd.y, 0.0);
  vec3 col = mix(mix(u_bg, u_c1, 0.12), u_bg, smoothstep(0.0, 0.5, up));

  vec2 g = rd.xy / max(rd.z, 0.2) * 90.0;
  vec2 gi = floor(g);
  vec2 sp = vec2(kxHash(gi), kxHash(gi + 3.7)) * 0.8 + 0.1;
  float dpx = length(fract(g) - sp) / 90.0 / px;
  float star = exp(-dpx * dpx / 1.1) * step(0.87, kxHash(gi + 9.1)) * (0.6 + 0.4 * sin(t * 3.0 + kxHash(gi) * 40.0));
  col += u_c3 * star * 0.65 * smoothstep(0.0, 0.15, up);

  vec3 aur = vec3(0.0);
  float base = mix(0.35, 0.9, height);
  // A per-pixel offset between the sheets hides the steps between them.
  float jitter = kxHash(gl_FragCoord.xy + fract(t) * 37.0);
  for (int i = 0; i < 26; i++) {
    float fi = (float(i) + jitter) / 25.0;
    float h = base + fi * 0.9;
    vec2 p = rd.xz * (h / max(rd.y, 0.02));
    float v = nlField(p * 1.4, t, ripple, pull);
    vec3 c = mix(u_c3, u_c2, smoothstep(0.0, 0.25, fi));
    c = mix(c, u_c1, smoothstep(0.3, 0.9, fi));
    aur += c * v * exp(-fi * 2.2);
  }
  aur *= 0.42 * smoothstep(0.0, 0.06, up) * boost;
  col += 1.0 - exp(-aur * 1.4);
  // The aurora lights up the haze near the horizon.
  col += u_c2 * 0.07 * boost * exp(-up * 9.0);
  return col;
}

// Coverage of a pine standing at x = cx on ground y = gy, H tall: tiers of drooping branches, jagged at the tips.
// snow is how much of the pixel is snow lying on a branch.
float nlPine(vec2 p, float cx, float gy, float H, float seed, float px, out float snow) {
  snow = 0.0;
  float y = p.y - gy;
  if (y < 0.0 || y > H) return 0.0;
  float rel = y / H;
  float tiers = 7.0 + floor(seed * 4.0);
  float tier = fract(rel * tiers + seed);
  float hw = H * 0.2 * pow(1.0 - rel, 1.05) * (0.68 + 0.32 * pow(1.0 - tier, 1.5)) + H * 0.006;
  hw *= 0.72 + 0.4 * nlNoise(vec2(y * 230.0, seed * 9.0 + sign(p.x - cx) * 3.0)) + 0.12 * nlNoise(vec2(y * 40.0, seed * 5.0));
  float dx = abs(p.x - cx);
  float cov = smoothstep(hw + px, hw - px, dx);
  // Snow on the top of each tier, from the trunk out toward the tips.
  snow = cov * smoothstep(0.75, 0.95, tier) * smoothstep(hw, hw * 0.4, dx) * step(0.55, nlNoise(vec2(p.x * 260.0, y * 120.0)));
  return cov;
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  float aspect = u_res.x / u_res.y;
  vec2 s = (fc - 0.5 * u_res) / u_res.y;
  float t = u_time;
  float px = 1.0 / u_res.y;
  float height = clamp(u_p.z, 0.0, 1.0);
  float ripple = u_p.y;
  vec2 m = (u_mouse - 0.5) * vec2(aspect, 1.0);
  vec2 pull = -m * 1.6 * u_mouseAmt;
  float horizon = -0.12;

  // The sky, or its reflection in the lake below the horizon.
  bool lake = s.y < horizon;
  vec2 q = s;
  if (lake) {
    q.y = 2.0 * horizon - s.y;
    q.x += 0.003 * sin(s.y * 140.0 + t * 1.1) * (1.0 + (horizon - s.y) * 6.0);
  }
  vec3 rd = normalize(vec3(q.x, q.y - horizon, 1.1));
  vec2 dm = q - m;
  float boost = u_p.x * (1.0 + 0.6 * exp(-dot(dm, dm) * 6.0) * u_mouseAmt);
  vec3 col = nlSky(rd, q, t, px, height, ripple, pull, boost);

  // Far mountains with snow lit by the aurora, and a fine treeline along the far shore.
  float mx = q.x * 2.2;
  float mtn = horizon + 0.035 + 0.06 * (nlNoise(vec2(mx, 1.0)) * 0.7 + nlNoise(vec2(mx * 3.1, 2.0)) * 0.3);
  float onMtn = smoothstep(px, -px, q.y - mtn);
  vec3 mtnCol = mix(u_bg, u_c1, 0.1) * 0.9 + mix(u_c2, u_c3, 0.5) * 0.12 * smoothstep(mtn - 0.03, mtn, q.y) * u_p.x;
  col = mix(col, mtnCol, onMtn);
  float tx = q.x * 95.0;
  float tri = abs(fract(tx) - 0.5) * 2.0;
  float treeline = horizon + 0.004 + (1.0 - tri) * (0.008 + 0.014 * kxHash(vec2(floor(tx), 4.2)));
  col = mix(col, u_bg * 0.6, smoothstep(px, -px, q.y - treeline));

  if (lake) {
    col = mix(u_bg * 0.7, col, 0.62);
    // Faint streaks of light on the water.
    col += u_c2 * 0.03 * nlNoise(vec2(s.x * 4.0, s.y * 90.0 + t * 0.6)) * u_p.x;
  }

  // The snowy shore in front, catching the aurora's light.
  float shore = -0.36 + 0.05 * sin(s.x * 2.2 + 0.6) + 0.07 * smoothstep(0.2, 0.9, abs(s.x) / (0.5 * aspect));
  float onShore = smoothstep(px, -px, s.y - shore);
  vec3 snowCol = mix(u_bg, u_c3, 0.1) + u_c2 * 0.09 * u_p.x;
  snowCol *= 0.75 + 0.25 * smoothstep(shore - 0.2, shore, s.y);
  snowCol += u_c3 * 0.04 * nlNoise(s * 60.0);
  col = mix(col, snowCol, onShore);

  // Tall pines at both sides, near ones bigger, each dark with snow on its branches and an aurora rim.
  float w2 = 0.5 * aspect;
  vec3 pineCol = mix(u_bg, u_c1, 0.06) * 0.45;
  vec3 snowLit = mix(mix(u_bg, u_c3, 0.25), u_c3 * 0.6 + u_c2 * 0.12, 0.5);
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float side = i < 4 ? -1.0 : 1.0;
    float j = i < 4 ? fi : fi - 4.0;
    float hs = kxHash(vec2(fi, 2.0));
    float cx = side * (w2 - 0.04 - j * (0.11 + 0.05 * hs));
    float H = mix(0.78, 0.36, j / 3.0) * (0.85 + 0.25 * hs);
    float gy = -0.36 + 0.05 * sin(cx * 2.2 + 0.6) + 0.07 * smoothstep(0.2, 0.9, abs(cx) / w2) - 0.01;
    float sway = 0.004 * sin(t * 0.8 + fi) * (s.y - gy) / H;
    float snow;
    float cov = nlPine(vec2(s.x - sway, s.y), cx, gy, H, hs, px, snow);
    if (cov > 0.0) {
      float sn2;
      float inner = nlPine(vec2(s.x - sway + side * 0.004, s.y - 0.003), cx, gy, H, hs, px, sn2);
      float rim = clamp(cov - inner, 0.0, 1.0);
      vec3 tc = mix(pineCol, snowLit, snow * 0.45);
      tc += u_c2 * rim * 0.5 * u_p.x;
      col = mix(col, tc, cov);
    }
  }

  vec2 vq = fc / u_res - 0.5;
  col *= 1.0 - dot(vq, vq) * 0.45;
  gl_FragColor = vec4(kxFinish(col), 1.0);
}
`);
