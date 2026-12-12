import { withPrelude } from "../prelude";

/**
 * Sky Lanterns (homepage only): paper lanterns rising into a dusky sky over dark hills and a still lake. They rise in
 * three depths, each one swaying, flickering and glowing from the flame at its open base, and the lake mirrors them
 * in rippled streaks. The pointer nudges the lanterns aside as they pass.
 *
 * u_p.x = lanterns (share of cells holding one), u_p.y = flicker, u_p.z = glow
 * u_c1 = dusk at the horizon, u_c2 = lantern paper, u_c3 = flame light, u_c4 = hills
 */
export const SKY_LANTERNS_FRAG = withPrelude(`
mat2 slRot(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, s, -s, c);
}

float slNoise(float x) {
  float i = floor(x);
  float f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(kxHash(vec2(i, 1.3)), kxHash(vec2(i + 1.0, 1.3)), f);
}

// One depth of lanterns (L = 0 far, 1 middle, 2 near): mixes them over col, and adds their halo light.
vec3 slLanterns(vec2 s, vec3 col, float t, float L, float density, float flick, float glow, float soft) {
  float k = L / 2.0;
  float cells = mix(14.0, 4.4, k);
  float rise = mix(0.016, 0.045, k);
  vec2 p = s;
  p.y -= t * rise;
  p.x += sin(t * 0.13 + L) * 0.02;
  vec2 g = p * cells + vec2(L * 5.1, L * 2.7);
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  float r = kxHash(id + L * 13.1);
  if (r > density) return col;

  vec2 h = vec2(kxHash(id * 1.3 + L * 4.1), kxHash(id * 2.1 + L * 7.7 + 2.0));
  vec2 o = (h - 0.5) * 0.3;
  o.x += sin(t * (0.3 + h.y * 0.4) + r * 12.0) * 0.05;
  float size = 0.17;
  vec2 q = slRot(sin(t * (0.5 + h.x) + r * 30.0) * 0.07) * (f - o) / size;

  // A paper lantern: a box a little wider at the top, rounded at the corners.
  float w = mix(0.29, 0.38, clamp(q.y + 0.5, 0.0, 1.0));
  vec2 b = abs(q) - vec2(w, 0.5) + 0.07;
  float d = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.07;
  float aa = cells / (u_res.y * size) * (L > 1.5 ? 2.4 : 1.2) * soft;
  float body = 1.0 - smoothstep(-aa, aa, d);

  float fl = 1.0 - flick * (0.12 * (0.5 + 0.5 * sin(t * (8.0 + h.x * 6.0) + r * 40.0)) + 0.08 * (0.5 + 0.5 * sin(t * (13.0 + h.y * 5.0))));
  float inner = exp(-length((q - vec2(0.0, -0.4)) * vec2(1.7, 1.0)) * 2.4);
  vec3 c = mix(u_c2 * 0.78, u_c3, inner * 0.95);
  c *= 0.88 + 0.12 * cos(q.x * 26.0);
  c *= mix(1.0, 0.7, smoothstep(0.1, 0.5, q.y));
  c *= fl;
  float near = mix(0.62, 1.15, k);
  col = mix(col, c * near, body * mix(0.85, 1.0, k));

  float halo = exp(-length(q * vec2(1.0, 0.8)) * 1.5) * smoothstep(0.5, 0.3, max(abs(f.x), abs(f.y)));
  col += mix(u_c2, u_c3, 0.3) * halo * fl * near * 0.5 * glow;
  return col;
}

// Everything above the water, so the lake can mirror it.
vec3 slAbove(vec2 p, float aspect, float t, vec2 m, float density, float flick, float glow, float soft, float stars) {
  float water = -0.2;
  vec3 col = mix(u_c1, u_bg, smoothstep(water - 0.04, 0.48, p.y));
  col += mix(u_c1, u_c2, 0.45) * exp(-(p.y - water) * 4.5) * 0.42 * glow;

  vec2 g = p * 80.0;
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  float r = kxHash(id + 8.4);
  if (r < 0.16) {
    float tw = 0.5 + 0.5 * sin(t * (0.8 + r * 5.0) + r * 60.0);
    col += u_c3 * exp(-dot(f, f) * 60.0) * tw * smoothstep(0.0, 0.45, p.y) * 0.5 * stars;
  }

  // The pointer parts the lanterns around it.
  vec2 dm = p - m;
  vec2 lp = p - dm * exp(-dot(dm, dm) * 18.0) * 0.35 * u_mouseAmt;

  col = slLanterns(lp, col, t, 0.0, density * 0.5, flick, glow, soft);

  // Rolling hills on the far shore, the further row lit faintly by the glow of the town below.
  float far = water + 0.05 + 0.07 * slNoise(p.x * 2.2 + 3.0) + 0.025 * slNoise(p.x * 7.0);
  col = mix(col, mix(u_c4, u_c1, 0.35), 1.0 - smoothstep(far - 0.002, far + 0.002, p.y));
  float near = water + 0.015 + 0.05 * slNoise(p.x * 3.4 + 11.0) * smoothstep(0.1, 0.9, abs(p.x / aspect) * 2.0);
  col = mix(col, u_c4, 1.0 - smoothstep(near - 0.002, near + 0.002, p.y));

  col = slLanterns(lp, col, t, 1.0, density * 0.8, flick, glow, soft);
  col = slLanterns(lp, col, t, 2.0, density * 0.6, flick, glow, soft);
  return col;
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  float aspect = u_res.x / u_res.y;
  vec2 s = (fc - 0.5 * u_res) / u_res.y;
  float t = u_time;
  float density = clamp(u_p.x, 0.0, 1.0);
  float flick = u_p.y;
  float glow = u_p.z;
  vec2 m = (u_mouse - 0.5) * vec2(aspect, 1.0);
  float water = -0.2;

  vec3 col;
  if (s.y >= water) {
    col = slAbove(s, aspect, t, m, density, flick, glow, 1.0, 1.0);
  } else {
    float d = water - s.y;
    // Ripples: the mirrored picture wobbles sideways, more the closer the water is.
    float wob = sin(d * 260.0 / (0.25 + d * 3.0) - t * 1.6) * 0.004 + sin(s.x * 40.0 + d * 90.0 + t) * 0.002;
    vec3 refl = slAbove(vec2(s.x + wob * (0.25 + d * 2.5), water + d * 0.92), aspect, t, m, density, flick, glow, 2.5, 0.5);
    col = refl * mix(0.78, 0.5, smoothstep(0.0, 0.3, d));
    col = mix(col, u_bg, smoothstep(0.08, 0.34, d) * 0.35);
    // A fine line where the water meets the shore.
    col += u_c1 * exp(-d * 120.0) * 0.25;
  }

  vec2 q = fc / u_res - 0.5;
  col *= 1.0 - dot(q, q) * 0.5;
  gl_FragColor = vec4(kxFinish(col), 1.0);
}
`);
