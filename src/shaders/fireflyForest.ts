import { withPrelude } from "./prelude";

/**
 * Firefly Forest: three rows of pine silhouettes fading into fog under a moon, with fireflies wandering between them.
 * Each firefly flies its own looping path with its glowing tail stretched along its flight and a faint light trail
 * behind it; it flashes the way fireflies do, a quick glow and a slow fade. Up close you can see its dark body and
 * the glint of its wings. A swarm follows the pointer: it streams along behind it as it moves and gathers to circle it
 * when it stops, flashing in step and lighting the fog. Nearby fireflies lean in and join the rhythm; move fast and
 * they scatter.
 *
 * u_p.x = fireflies, u_p.y = glow, u_p.z = fog
 * u_c1 = forest and fog, u_c2 = the light they cast, u_c3 = the moon and wings, u_c4 = the fireflies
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

float ffFlash(float p) {
  return smoothstep(0.0, 0.05, p) * (1.0 - smoothstep(0.1, 0.38, p));
}

// One firefly at offset d from it, heading along dir: a glowing tail stretched along its flight sitting just behind
// the body, a faint light trail, a halo, and up close its dark body and the glint of its wings.
vec3 ffDraw(vec2 d, vec2 dir, float flash, float scale, float glow, float h, float t) {
  vec2 nrm = vec2(-dir.y, dir.x);
  float along = dot(d, dir);
  float across = dot(d, nrm);
  float rc = 0.0032 * scale;
  float ta = along + rc * 0.9;
  float tail = exp(-(ta * ta) / (rc * rc * 2.8) - (across * across) / (rc * rc));
  float back = clamp(-along / (rc * 9.0), 0.0, 1.0);
  float streak = exp(-(across * across) / (rc * rc * 0.35)) * step(0.0, -along) * (1.0 - back) * 0.25;
  vec3 core = mix(u_c4, vec3(1.0), 0.35);
  vec3 light = (core * tail * 1.4 + u_c4 * streak) * flash;
  light += u_c4 * exp(-length(d) / (0.028 * scale)) * 0.32 * glow * flash;
  if (scale > 1.2) {
    float ha = along - rc * 1.4;
    float body = exp(-(ha * ha) / (rc * rc * 1.2) - (across * across) / (rc * rc * 0.35));
    light *= 1.0 - body * 0.8;
    float flap = 0.6 + 0.4 * sin(t * 45.0 + h * 30.0);
    float wa = along - rc * 0.6;
    float wx = abs(across) - rc * 1.3 * flap;
    float wing = exp(-(wa * wa) / (rc * rc * 2.0) - (wx * wx) / (rc * rc * 0.5));
    light += mix(u_c3, u_c4, 0.5) * wing * 0.22 * (0.3 + flash);
  }
  return light;
}

// One layer of fireflies. Each wanders its own looping path in its cell, flashing on its own rhythm. Those right by
// the pointer drift toward it and fall into step with the swarm; a fast pointer scatters them.
vec3 ffFlies(vec2 s, float t, float cells, float seed, float density, vec2 m, float glow, float scale, float syncFlash) {
  vec3 light = vec3(0.0);
  vec2 id0 = floor(s * cells);
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 id = id0 + vec2(float(i), float(j));
      float h = kxHash(id + seed);
      if (h > density) continue;
      vec2 h2 = vec2(kxHash(id + seed + 3.1), kxHash(id + seed + 7.7));
      vec2 h3 = vec2(kxHash(id + seed + 1.9), kxHash(id + seed + 5.3)) * 6.2831853;

      // A looping, never-quite-repeating flight path, and which way it is heading.
      float f1 = 0.25 + 0.35 * h2.x;
      float f2 = 0.2 + 0.35 * h2.y;
      vec2 base = (id + 0.5 + (h2 - 0.5) * 0.4) / cells;
      float R = 0.4 / cells;
      vec2 pos = base + R * vec2(sin(t * f1 + h3.x) + 0.5 * sin(t * f1 * 2.3 + h3.y), cos(t * f2 + h3.y) + 0.5 * sin(t * f2 * 1.7 + h3.x));
      vec2 vel = vec2(f1 * cos(t * f1 + h3.x) + 0.5 * f1 * 2.3 * cos(t * f1 * 2.3 + h3.y), -f2 * sin(t * f2 + h3.y) + 0.5 * f2 * 1.7 * cos(t * f2 * 1.7 + h3.x));

      // Within about a cell of the pointer they lean toward it (never further than their cells can draw them).
      vec2 rel = pos - m;
      float dist = length(rel);
      float near = exp(-pow(dist * cells, 2.0) * 0.6) * clamp(u_mouseAmt, 0.0, 1.0);
      pos -= rel * near * 0.45;
      float scatter = smoothstep(0.4, 2.0, u_mouseVel) * near;
      pos += rel / max(dist, 1e-3) * scatter * 0.5 / cells;

      float own = ffFlash(fract(t * (0.3 + 0.25 * h2.x) + h * 7.0));
      float flash = 0.07 + 0.93 * mix(own, syncFlash, near);
      light += ffDraw(s - pos, normalize(vel + vec2(1e-4, 0.0)), flash, scale, glow, h, t);
    }
  }
  return light;
}

// The swarm that follows the pointer: each firefly circles a point on the pointer's recent trail, so they stream
// after it as it moves and gather round it when it stops, flashing together.
vec3 ffSwarm(vec2 s, float t, float aspect, float glow, float syncFlash, float amount) {
  vec3 light = vec3(0.0);
  float shown = clamp(u_mouseAmt, 0.0, 1.0);
  if (shown < 0.01) return light;
  for (int k = 0; k < 12; k++) {
    float fk = float(k);
    float h = kxHash(vec2(fk, 41.0));
    if (h > 0.35 + amount) continue;
    vec3 tp = u_trail[k];
    vec2 c = (tp.xy - 0.5) * vec2(aspect, 1.0);
    float spin = (h > 0.5 ? 1.0 : -1.0) * (0.9 + kxHash(vec2(fk, 7.0)));
    float a = t * spin * 1.4 + fk * 2.4;
    float r = (0.045 + 0.09 * kxHash(vec2(fk, 3.0))) * (1.0 + 0.3 * sin(t * 1.3 + fk));
    vec2 pos = c + vec2(cos(a), sin(a) * 0.7) * r + vec2(0.0, 0.015 * sin(t * 2.1 + fk * 1.7));
    vec2 dir = normalize(vec2(-sin(a), cos(a) * 0.7) * spin + 1e-4);
    float scale = mix(0.9, 1.6, kxHash(vec2(fk, 9.0)));
    float own = ffFlash(fract(t * 0.4 + h * 5.0));
    // Fresh off the trail they flash on their own; once gathered, together.
    float flash = 0.1 + 0.9 * mix(syncFlash, own, tp.z);
    light += ffDraw(s - pos, dir, flash, scale, glow, h, t) * shown * (1.0 - tp.z * 0.5);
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
  float syncFlash = ffFlash(fract(t * 0.45));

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
    if (L == 0) col += ffFlies(s, t, 11.0, 1.0, density, m, glow, 0.55, syncFlash) * 0.6;
    if (L == 1) col += ffFlies(s, t, 6.0, 5.0, density, m, glow, 1.0, syncFlash);
  }
  col += ffFlies(s, t, 3.5, 9.0, density * 0.7, m, glow, 1.9, syncFlash);
  col += ffSwarm(s, t, aspect, glow, syncFlash, density);
  // The swarm's light fills the fog around the pointer as they flash together.
  vec2 dm = s - m;
  col += mix(u_c2, u_c4, 0.5) * (0.3 + syncFlash) * 0.09 * glow * clamp(u_mouseAmt, 0.0, 1.0) * exp(-dot(dm, dm) * 30.0);

  vec2 q = fc / u_res - 0.5;
  col *= 1.0 - dot(q, q) * 0.5;
  gl_FragColor = vec4(kxFinish(col), 1.0);
}
`);
