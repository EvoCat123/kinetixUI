import { withPrelude } from "./prelude";

/**
 * Mountain Mist: six ranges of ridgelines fading into the haze, with mist pooling in the valleys and drifting fog
 * banks between them. Each ridge is 1D fractal noise that blends toward sharp "ridged" noise as ruggedness rises.
 * Nearer ranges move faster (parallax) as the view drifts sideways, and the pointer looks around the scene.
 *
 * u_p.x = mist, u_p.y = ruggedness, u_p.z = sun height
 * u_c1 = near ridges, u_c2 = haze and far ridges, u_c3 = sun and rim light
 */
export const MOUNTAIN_MIST_FRAG = withPrelude(`
float mmNoise(float x) {
  float i = floor(x);
  float f = fract(x);
  float u = f * f * (3.0 - 2.0 * f);
  return mix(kxHash(vec2(i, 0.37)), kxHash(vec2(i + 1.0, 0.37)), u);
}

// Ridgeline height: smooth hills at rough = 0, sharp peaks at rough = 1.
float mmRidge(float x, float seed, float rough) {
  float h = 0.0;
  float a = 0.5;
  for (int i = 0; i < 6; i++) {
    float n = mmNoise(x + seed * 13.1);
    h += a * mix(n, 1.0 - abs(n * 2.0 - 1.0), rough);
    x *= 2.07;
    a *= mix(0.45, 0.52, rough);
  }
  return h;
}

float mmNoise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = kxHash(i);
  float b = kxHash(i + vec2(1.0, 0.0));
  float c = kxHash(i + vec2(0.0, 1.0));
  float d = kxHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float mmFog(vec2 p) {
  return mmNoise2(p) * 0.6 + mmNoise2(p * 2.3 + 4.1) * 0.3 + mmNoise2(p * 5.1 + 9.7) * 0.1;
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  float aspect = u_res.x / u_res.y;
  vec2 s = (fc - 0.5 * u_res) / u_res.y;
  float t = u_time;
  float px = 1.0 / u_res.y;
  float mist = clamp(u_p.x, 0.0, 1.0);
  float rough = clamp(u_p.y, 0.0, 1.0);
  vec2 m = (u_mouse - 0.5) * u_mouseAmt;

  // Sky and sun.
  vec3 haze = mix(u_c2, u_c3, 0.3);
  vec3 col = mix(haze, u_bg, smoothstep(-0.15, 0.55, s.y));
  vec2 sun = vec2(0.2 * aspect, mix(-0.1, 0.34, clamp(u_p.z, 0.0, 1.0))) - m * 0.02;
  float sd = length(s - sun);
  col += u_c3 * (exp(-sd * 8.0) * 0.4 + exp(-sd * 2.4) * 0.14);
  col = mix(col, u_c3, 1.0 - smoothstep(0.05, 0.05 + px * 1.5, sd));

  // Ranges from far (fi = 0) to near (fi = 1), each laid over the last.
  for (int i = 0; i < 6; i++) {
    float fi = float(i) / 5.0;
    float depth = mix(7.0, 1.1, fi);
    float base = mix(0.04, -0.36, fi);
    float amp = mix(0.09, 0.2, fi);
    float freq = mix(2.8, 1.3, fi);
    float x = (s.x + (t * 0.15 + m.x * 0.4) / depth) * freq + fi * 17.0;
    float h = base + amp * (mmRidge(x, fi * 5.0, rough) - 0.4) * 2.2 + m.y * 0.04 / depth;
    float below = h - s.y;
    float cover = smoothstep(-px, px, below);

    // Farther ranges sink into the haze; valleys fill with mist; ridge tops catch the sun.
    float atm = pow(1.0 - fi, 1.3);
    vec3 lc = mix(mix(u_bg, u_c1, 0.5), haze, atm * mix(0.5, 0.88, mist));
    lc = mix(lc, haze, smoothstep(0.0, 0.25, below) * mist * 0.45 * (1.0 - fi * 0.6));
    lc += u_c3 * exp(-max(below, 0.0) / 0.005) * 0.22 * (1.0 - fi * 0.6) * exp(-abs(s.x - sun.x) * 1.2);
    col = mix(col, lc, cover);

    // A fog bank drifting along the foot of this range.
    float band = exp(-pow((s.y - base - 0.01) / 0.07, 2.0));
    float n = mmFog(vec2(s.x * 2.2 + t * 0.05 * (1.0 + fi) + fi * 5.0, s.y * 5.0 - fi * 3.0));
    col = mix(col, haze, band * smoothstep(0.35, 0.85, n) * mist * 0.6);
  }

  vec2 q = fc / u_res - 0.5;
  col *= 1.0 - dot(q, q) * 0.45;
  gl_FragColor = vec4(kxFinish(col), 1.0);
}
`);
