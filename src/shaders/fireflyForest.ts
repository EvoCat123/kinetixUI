import { withPrelude } from "./prelude";

/**
 * Firefly Forest: three rows of pine silhouettes fading into fog under a moon, with fireflies blinking and wandering
 * between the rows. Each firefly lives in a grid cell and is drawn from its 3×3 neighbourhood, so it can drift across
 * cell edges. Fireflies near the pointer are drawn toward it, and the trees shift slightly with it (parallax).
 *
 * u_p.x = fireflies, u_p.y = glow, u_p.z = fog
 * u_c1 = forest and fog, u_c2 = firefly glow, u_c3 = firefly sparks and the moon
 */
export const FIREFLY_FOREST_FRAG = withPrelude(`
// Coverage of one row of pines (L = 0 far, 2 near) and the ground under it.
float ffTrees(vec2 p, float L, float px) {
  float k = L / 2.0;
  float ground = mix(-0.1, -0.4, k) + 0.025 * sin(p.x * 2.3 + L * 1.7);
  float w = mix(0.075, 0.2, k);
  float cov = smoothstep(px, -px, p.y - ground);
  float x = p.x / w;
  for (int j = -1; j <= 1; j++) {
    float id = floor(x) + float(j);
    float h1 = kxHash(vec2(id, L * 3.3 + 1.0));
    float cx = (id + 0.5 + (h1 - 0.5) * 0.6) * w;
    float H = mix(0.14, 0.32, kxHash(vec2(id, L * 5.1 + 2.0))) * mix(0.8, 1.5, k);
    float y = p.y - ground + 0.01;
    float rel = clamp(y / H, 0.0, 1.0);
    // Four tiers of branches, each widest at its bottom.
    float tier = fract(rel * 4.0 + h1);
    float hw = (1.0 - rel) * H * 0.26 * (1.0 - 0.4 * tier) + 0.003;
    cov = max(cov, smoothstep(hw + px, hw - px, abs(p.x - cx)) * step(0.0, y) * step(y, H));
  }
  return cov;
}

vec3 ffFlies(vec2 s, float t, float cells, float seed, float density, vec2 m, float glow, float scale) {
  vec3 light = vec3(0.0);
  vec2 id0 = floor(s * cells);
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 id = id0 + vec2(float(i), float(j));
      float h = kxHash(id + seed);
      if (h > density) continue;
      vec2 h2 = vec2(kxHash(id + seed + 3.1), kxHash(id + seed + 7.7));
      vec2 pos = (id + 0.5 + (h2 - 0.5) * 0.5) / cells;
      pos += vec2(sin(t * (0.5 + h2.x) + h * 30.0), sin(t * (0.6 + h2.y * 0.8) + h * 17.0)) * 0.25 / cells;
      vec2 dm = m - pos;
      pos += dm * 0.55 * exp(-dot(dm, dm) * 10.0) * u_mouseAmt;
      vec2 d = s - pos;
      float blink = smoothstep(0.35, 1.0, sin(t * (1.2 + h2.x) + h * 40.0) * 0.5 + 0.5);
      float rc = 0.0035 * scale;
      light += (u_c3 * exp(-dot(d, d) / (rc * rc)) + u_c2 * exp(-length(d) / (0.03 * scale)) * 0.35 * glow) * blink;
    }
  }
  return light;
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  float aspect = u_res.x / u_res.y;
  vec2 s = (fc - 0.5 * u_res) / u_res.y;
  float t = u_time;
  float px = 1.0 / u_res.y;
  float density = clamp(u_p.x, 0.0, 1.0);
  float glow = u_p.y;
  float fog = clamp(u_p.z, 0.0, 1.0);
  vec2 m = (u_mouse - 0.5) * vec2(aspect, 1.0);
  vec2 par = (u_mouse - 0.5) * u_mouseAmt * 0.05;

  // Sky, stars and moon.
  vec3 col = mix(mix(u_bg, u_c1, 0.22), u_bg, smoothstep(-0.25, 0.5, s.y));
  vec2 g = s * 80.0;
  vec2 gi = floor(g);
  float dpx = length(fract(g) - (vec2(kxHash(gi), kxHash(gi + 3.7)) * 0.8 + 0.1)) / 80.0 / px;
  col += u_c3 * exp(-dpx * dpx / 1.2) * step(0.9, kxHash(gi + 9.1)) * 0.5 * smoothstep(0.0, 0.3, s.y);
  float md = length(s - vec2(0.3 * aspect, 0.27));
  col += u_c3 * (exp(-md * 10.0) * 0.25 + exp(-md * 3.0) * 0.06);
  col = mix(col, u_c3, 1.0 - smoothstep(0.05, 0.05 + px * 1.5, md));

  // Rows of trees from far to near, fog drifting at each row's feet, fireflies between them.
  for (int L = 0; L < 3; L++) {
    float k = float(L) / 2.0;
    float cov = ffTrees(s + par * (0.3 + k), float(L), px);
    col = mix(col, mix(u_bg * 0.5, mix(u_bg, u_c1, 0.45), (1.0 - k) * (0.35 + 0.65 * fog)), cov);
    float fb = exp(-pow((s.y - mix(-0.1, -0.4, k) - 0.03) / 0.08, 2.0)) * (0.6 + 0.4 * sin(s.x * 3.0 + t * 0.3 + float(L) * 2.0));
    col = mix(col, mix(u_bg, u_c1, 0.5), fb * fog * 0.35 * (1.0 - k * 0.5));
    if (L == 0) col += ffFlies(s, t, 11.0, 1.0, density, m, glow, 0.55) * 0.6;
    if (L == 1) col += ffFlies(s, t, 6.0, 5.0, density, m, glow, 1.0);
  }
  col += ffFlies(s, t, 3.5, 9.0, density * 0.7, m, glow, 1.7);

  vec2 q = fc / u_res - 0.5;
  col *= 1.0 - dot(q, q) * 0.5;
  gl_FragColor = vec4(kxFinish(col), 1.0);
}
`);
