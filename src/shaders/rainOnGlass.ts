import { withPrelude } from "./prelude";

/**
 * Rain on Glass: a night city seen as soft out-of-focus lights through a wet window. Drops slide down in stick-slip
 * jerks, leaving a clear streak and a trail of beads; small beads form and dry on the glass. Each drop is a little lens:
 * it shows the lights behind it sharp and upside down. The pointer wipes the glass clear.
 *
 * u_p.x = rain, u_p.y = blur, u_p.z = drop size
 * u_c1 = neon, u_c2 = glow, u_c3 = bright lights (the three colours of the city lights)
 */
export const RAIN_ON_GLASS_FRAG = withPrelude(`
// The city behind the glass: three layers of round lights, bigger and softer as blur rises.
vec3 rgCity(vec2 p, float blur, float t) {
  vec3 col = mix(u_bg, mix(u_bg, u_c1, 0.3), smoothstep(0.5, -0.5, p.y));
  for (int L = 0; L < 3; L++) {
    float fL = float(L);
    float cells = 4.0 + fL * 3.0;
    vec2 g = p * cells + vec2(fL * 3.7, fL * 1.3);
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    float h = kxHash(id + fL * 13.0);
    float low = smoothstep(0.45, -0.35, (id.y + 0.5) / cells);
    if (h < mix(0.15, 0.75, low)) {
      vec2 o = (vec2(kxHash(id + 5.1), kxHash(id + 9.3)) - 0.5) * 0.3;
      float rad = mix(0.05, 0.3, blur) * mix(0.6, 1.0, kxHash(id + 3.3));
      float soft = mix(0.015, 0.12, blur);
      float a = 1.0 - smoothstep(rad - soft, rad, length(f - o));
      float hc = kxHash(id + 7.7);
      vec3 c = hc < 0.34 ? u_c1 : (hc < 0.67 ? u_c2 : u_c3);
      col += c * a * mix(1.1, 0.45, blur) * (0.85 + 0.15 * sin(t * (1.0 + hc * 2.0) + h * 40.0)) * (1.0 - fL * 0.2);
    }
  }
  return col;
}

// Where a sliding drop's path sits across its column, at height y (0..1) in the column's cell.
float rgPath(float y, float h) {
  return 0.5 + 0.14 * sin(y * 7.0 + h * 6.28) + 0.05 * sin(y * 17.0 + h * 3.0);
}

// Adds one round drop: dv is the pixel's offset from its centre, r its radius, a how much of the pixel it covers.
void rgAdd(vec2 dv, float r, float a, inout vec2 off, inout float mask, inout float rim, inout float spec) {
  vec2 n = dv / max(r, 1e-4);
  off -= dv * 2.5 * a;
  mask = max(mask, a);
  rim = max(rim, smoothstep(0.55, 1.0, length(n)) * a);
  spec = max(spec, smoothstep(0.45, 0.0, length(n - vec2(-0.35, 0.4))) * a);
}

// off: how far the glass bends the view, mask: how much of the pixel is water, clear: how clear the glass is,
// rim and spec: the dark edge and bright highlight of each drop.
void rgDrops(vec2 s, float t, float amount, float size, out vec2 off, out float mask, out float clear, out float rim, out float spec) {
  off = vec2(0.0);
  mask = 0.0;
  clear = 0.0;
  rim = 0.0;
  spec = 0.0;
  float aaS = 1.0 / u_res.y;

  // Sliding drops, one per tall cell, in two offset layers.
  for (int L = 0; L < 2; L++) {
    float fL = float(L);
    vec2 cs = vec2(0.11, 0.55) * size * (1.0 + fL * 0.35);
    vec2 g = s / cs + vec2(fL * 0.37, fL * 0.21);
    vec2 id = floor(g);
    vec2 f = fract(g);
    float h = kxHash(id + fL * 17.0);
    if (h > amount) continue;

    // Stick-slip: progress that always moves forward but in jerks.
    float prog = fract(t * (0.18 + 0.12 * h) + h * 7.0);
    prog = prog - sin(prog * 18.85) / 18.85 * 0.9;
    float yd = mix(0.93, 0.07, prog);
    vec2 p = f * cs;
    vec2 dv = p - vec2(rgPath(yd, h), yd) * cs;
    float R = 0.024 * size * mix(0.75, 1.15, kxHash(id + 2.0));
    vec2 shape = vec2(dv.x, dv.y * (dv.y > 0.0 ? 0.65 : 1.0));
    float a = 1.0 - smoothstep(R - aaS, R + aaS, length(shape));
    rgAdd(shape, R, a, off, mask, rim, spec);

    // The clear streak it leaves, dotted with beads that thin out further up.
    float above = f.y - yd;
    float streak = 1.0 - smoothstep(R * 0.6, R * 1.1, abs(p.x - rgPath(f.y, h) * cs.x));
    clear = max(clear, streak * step(0.0, above) * smoothstep(0.6, 0.0, above) * 0.8);
    float tid = floor(f.y * 14.0);
    float tc = (tid + 0.5) / 14.0;
    vec2 bp = vec2(rgPath(tc, h) * cs.x + (kxHash(id + tid) - 0.5) * 0.006, tc * cs.y);
    float br = R * 0.32 * kxHash(id + tid * 1.7) * step(yd + 0.02, tc) * smoothstep(yd + 0.6, yd + 0.05, tc);
    vec2 bv = p - bp;
    float ba = (1.0 - smoothstep(br - aaS, br + aaS, length(bv))) * step(0.001, br);
    rgAdd(bv, br, ba, off, mask, rim, spec);
  }

  // Small beads that form and dry, except where a drop just wiped them away.
  float cells = 30.0 / size;
  vec2 g = s * cells;
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  float h = kxHash(id * 1.31 + 0.7);
  vec2 o = (vec2(kxHash(id + 5.1), kxHash(id + 9.7)) - 0.5) * 0.5;
  float life = fract(t * 0.12 + h * 3.0);
  float r = 0.24 * kxHash(id + 2.2) * smoothstep(0.0, 0.2, life) * (1.0 - smoothstep(0.85, 1.0, life));
  r *= step(h, amount * 1.1) * (1.0 - clear);
  vec2 dv = f - o;
  float aaC = cells / u_res.y;
  float a = (1.0 - smoothstep(r - aaC, r + aaC, length(dv))) * step(0.02, r);
  rgAdd(dv / cells, r / cells, a, off, mask, rim, spec);

  // The pointer wipes a path through the water.
  float aspect = u_res.x / u_res.y;
  float wipe = 0.0;
  for (int i = 0; i < 12; i++) {
    vec3 tp = u_trail[i];
    vec2 d = s - (tp.xy - 0.5) * vec2(aspect, 1.0);
    wipe = max(wipe, (1.0 - smoothstep(0.035, 0.075, length(d))) * (1.0 - tp.z));
  }
  wipe *= min(u_mouseAmt, 1.0);
  clear = max(clear, wipe);
  off *= 1.0 - wipe;
  mask *= 1.0 - wipe;
  rim *= 1.0 - wipe;
  spec *= 1.0 - wipe;
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  vec2 s = (fc - 0.5 * u_res) / u_res.y;
  float t = u_time;
  float amount = clamp(u_p.x, 0.0, 1.0);
  float blur = clamp(u_p.y, 0.0, 1.0);
  float size = max(u_p.z, 0.3);

  vec2 off;
  float mask;
  float clear;
  float rim;
  float spec;
  rgDrops(s, t, amount, size, off, mask, clear, rim, spec);
  // Through a drop, or where the glass is clear, the lights come into focus; elsewhere the glass is misted.
  float b = blur * (1.0 - 0.85 * mask) * (1.0 - 0.75 * clear);
  vec3 col = rgCity(s + off, b, t);
  vec3 mist = mix(u_bg, mix(u_c1, u_c2, 0.4), 0.3);
  col = mix(col, mist, blur * 0.45 * (1.0 - mask) * (1.0 - clear));
  col *= 1.0 - rim * 0.45;
  col += u_c3 * spec * 0.3;

  vec2 q = fc / u_res - 0.5;
  col *= 1.0 - dot(q, q) * 0.5;
  gl_FragColor = vec4(kxFinish(col), 1.0);
}
`);
