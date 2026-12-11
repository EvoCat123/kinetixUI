import { withPrelude } from "./prelude";

/**
 * Cherry Blossom: a moonlit night with a flowering branch swaying in from the top right and sakura petals tumbling
 * past in three depths. Each petal spins and flips (its width follows the cosine of its flip), far and near petals
 * are out of focus, and soft bokeh drifts behind. The pointer stirs a gust that swirls the petals around it.
 *
 * u_p.x = petals (share of cells holding one), u_p.y = wind, u_p.z = glow
 * u_c1 = bark and the warm low sky, u_c2 = petals and blossoms, u_c3 = moonlight and petal tips
 */
export const CHERRY_BLOSSOM_FRAG = withPrelude(`
mat2 cbRot(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, s, -s, c);
}

// A sakura petal about 1.5 long, pointing up: an oval narrowing to its base, with a notch at the tip.
float cbPetal(vec2 q) {
  q.x *= 1.0 + 0.45 * smoothstep(0.1, -0.75, q.y);
  float d = (length(q / vec2(0.55, 0.75)) - 1.0) * 0.55;
  float notch = length(q - vec2(0.0, 0.8)) - 0.17;
  return max(d, -notch);
}

// One depth of falling petals (L = 0 far, 1 middle, 2 near). Returns colour and coverage.
vec4 cbPetals(vec2 s, float t, float L, float density, float wind) {
  float k = L / 2.0;
  float cells = mix(11.0, 3.8, k);
  float fall = mix(0.05, 0.15, k);
  vec2 p = s;
  p.y += t * fall;
  p.x -= t * fall * wind * 1.5 + sin(t * 0.4 + L * 2.0) * 0.03 * wind;
  vec2 g = p * cells + vec2(L * 7.3, L * 3.1);
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  float r = kxHash(id + L * 31.7);
  if (r > density) return vec4(0.0);

  vec2 h = vec2(kxHash(id * 1.7 + L * 5.3), kxHash(id * 2.3 + L * 9.1 + 4.0));
  vec2 o = (h - 0.5) * 0.34;
  o.x += sin(t * (0.9 + h.x) + r * 20.0) * 0.07;
  float spin = t * (0.35 + h.y * 0.8) * (h.x > 0.5 ? 1.0 : -1.0) + r * 6.2831;
  float flip = cos(t * (0.7 + h.x * 1.1) + h.y * 9.0);
  float fw = max(abs(flip), 0.2);
  float size = 0.2;
  vec2 q = cbRot(spin) * (f - o) / size;
  q.x /= fw;
  float d = cbPetal(q);

  // Edge softness in petal units: one pixel, widened for the out-of-focus depths.
  float blur = L < 0.5 ? 1.0 : (L < 1.5 ? 0.0 : 5.0);
  float aa = cells / (u_res.y * size * fw) * (1.0 + blur);
  float a = 1.0 - smoothstep(-aa, aa, d);

  vec3 c = mix(mix(u_c2, u_c1, 0.4), u_c2, smoothstep(-0.75, 0.0, q.y));
  c = mix(c, u_c3, smoothstep(0.0, 0.85, q.y) * 0.5);
  c *= flip > 0.0 ? 1.0 : 0.8;
  return vec4(c * mix(0.55, 1.0, k), a * mix(0.55, 0.95, k));
}

// Distance to a segment whose radius tapers from ra to rb.
float cbSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}

// A five-petal blossom; also keeps the distance to the nearest blossom's centre.
float cbFlower(vec2 p, vec2 c, float r, float a0, inout float centre) {
  vec2 d = p - c;
  float len = length(d);
  float ang = atan(d.y, d.x) + a0;
  centre = min(centre, len - r * 0.22);
  return len - r * (0.6 + 0.4 * abs(cos(ang * 2.5)));
}

// The branch (x), its blossoms (y) and their centres (z), in screen units relative to the branch's anchor.
vec3 cbBranch(vec2 b) {
  b.y += 0.008 * sin(b.x * 23.0);
  float d = cbSeg(b, vec2(0.1, 0.07), vec2(-0.3, -0.1), 0.03, 0.019);
  d = min(d, cbSeg(b, vec2(-0.3, -0.1), vec2(-0.62, -0.06), 0.019, 0.01));
  d = min(d, cbSeg(b, vec2(-0.62, -0.06), vec2(-0.88, -0.15), 0.01, 0.004));
  d = min(d, cbSeg(b, vec2(-0.3, -0.1), vec2(-0.43, -0.3), 0.012, 0.004));
  d = min(d, cbSeg(b, vec2(-0.1, -0.02), vec2(-0.19, -0.21), 0.01, 0.0035));
  d = min(d, cbSeg(b, vec2(-0.62, -0.06), vec2(-0.71, 0.07), 0.007, 0.003));

  float cen = 1.0;
  float fl = cbFlower(b, vec2(-0.43, -0.3), 0.036, 0.3, cen);
  fl = min(fl, cbFlower(b, vec2(-0.19, -0.21), 0.032, 1.1, cen));
  fl = min(fl, cbFlower(b, vec2(-0.88, -0.15), 0.03, 2.0, cen));
  fl = min(fl, cbFlower(b, vec2(-0.71, 0.07), 0.028, 0.7, cen));
  fl = min(fl, cbFlower(b, vec2(-0.5, -0.1), 0.034, 1.7, cen));
  fl = min(fl, cbFlower(b, vec2(-0.365, -0.2), 0.028, 2.6, cen));
  fl = min(fl, cbFlower(b, vec2(-0.76, -0.105), 0.032, 0.2, cen));
  fl = min(fl, cbFlower(b, vec2(-0.24, -0.075), 0.029, 1.4, cen));
  fl = min(fl, cbFlower(b, vec2(-0.66, 0.0), 0.026, 2.2, cen));
  fl = min(fl, cbFlower(b, vec2(-0.15, -0.13), 0.027, 0.9, cen));
  fl = min(fl, cbFlower(b, vec2(-0.57, -0.075), 0.024, 1.2, cen));
  fl = min(fl, cbFlower(b, vec2(-0.05, 0.0), 0.03, 2.9, cen));
  return vec3(d, fl, cen);
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  float aspect = u_res.x / u_res.y;
  vec2 s = (fc - 0.5 * u_res) / u_res.y;
  float t = u_time;
  float px = 1.0 / u_res.y;
  float density = clamp(u_p.x, 0.0, 1.0);
  float wind = u_p.y;
  float glow = u_p.z;
  vec2 m = (u_mouse - 0.5) * vec2(aspect, 1.0);

  // Night sky, warmer low down, with a moon and drifting bokeh.
  vec3 col = mix(mix(u_bg, u_c1, 0.32), u_bg, smoothstep(-0.55, 0.45, s.y));
  float md = length(s - vec2(-0.3 * aspect, 0.2));
  col += u_c3 * (exp(-md * 9.0) * 0.22 + exp(-md * 2.5) * 0.07) * glow;
  col = mix(col, mix(u_c3, u_c2, 0.12), 1.0 - smoothstep(0.065, 0.065 + px * 1.5, md));
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    float cells = 2.6 + fi * 2.2;
    vec2 g = (s + vec2(t * 0.012 * (fi + 1.0), t * 0.006)) * cells + fi * 4.7;
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    if (kxHash(id + 2.7 + fi * 9.0) < 0.55) {
      vec2 o = (vec2(kxHash(id + 5.5), kxHash(id + 8.1)) - 0.5) * 0.3;
      float rad = 0.16 + 0.13 * kxHash(id + 1.9);
      float d = length(f - o);
      float a = (1.0 - smoothstep(rad - 0.07, rad, d)) * (0.75 + 0.25 * smoothstep(rad - 0.12, rad - 0.01, d));
      col += mix(u_c2, u_c3, kxHash(id + 3.3)) * a * 0.07 * glow * (1.0 - fi * 0.3);
    }
  }

  // The gust: petals near the pointer are swirled around it.
  vec2 dm = s - m;
  float gust = exp(-dot(dm, dm) * 12.0) * u_mouseAmt;
  vec2 sp = m + cbRot(gust * 1.4) * dm * (1.0 - gust * 0.3);

  for (int L = 0; L < 2; L++) {
    vec4 pt = cbPetals(sp, t, float(L), density, wind);
    col = mix(col, pt.rgb, pt.a);
  }

  // The branch, swaying from the top right corner, with a moonlit edge.
  vec2 anchor = vec2(0.5 * aspect + 0.03, 0.5);
  float sway = sin(t * 0.6) * 0.012 + sin(t * 1.7) * 0.004 + gust * 0.02;
  vec3 br = cbBranch(cbRot(sway) * (s - anchor));
  vec3 bark = mix(mix(u_bg, u_c1, 0.5) * 0.85, mix(u_c1, u_c3, 0.25), smoothstep(-0.01, 0.0, br.x) * 0.6);
  col = mix(col, bark, 1.0 - smoothstep(-px, px, br.x));
  vec3 bloom = mix(u_c2, u_c3, smoothstep(-0.004, -0.022, br.y) * 0.55);
  bloom = mix(bloom, u_c1, 1.0 - smoothstep(-px, px, br.z));
  col = mix(col, bloom, 1.0 - smoothstep(-px, px, br.y));

  // Near petals, big and out of focus.
  vec4 pt = cbPetals(sp, t, 2.0, density * 0.6, wind);
  col = mix(col, pt.rgb, pt.a);

  vec2 q = fc / u_res - 0.5;
  col *= 1.0 - dot(q, q) * 0.5;
  gl_FragColor = vec4(kxFinish(col), 1.0);
}
`);
