import { withPrelude } from "./prelude";

/**
 * Thermal LED Matrix: a grid of rounded-square LEDs set into dark recessed bezels. Each LED shows one sample of a
 * flowing gradient-noise plasma, and the pointer drags a glowing heat trail through the grid.
 *
 * u_p.x = LED rows, u_p.y = heat radius, u_p.z = glow
 */
export const THERMAL_LED_FRAG = withPrelude(`
vec2 ledGrad(vec2 i) {
  return vec2(kxHash(i), kxHash(i + 71.3)) * 2.0 - 1.0;
}

// Gradient (Perlin) noise with a quintic fade.
float ledNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = dot(ledGrad(i), f);
  float b = dot(ledGrad(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
  float c = dot(ledGrad(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
  float d = dot(ledGrad(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float ledFbm(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * ledNoise(p);
    p = vec2(p.x * 1.6 - p.y * 1.2, p.x * 1.2 + p.y * 1.6) + vec2(11.7, -5.3);
    a *= 0.5;
  }
  return s;
}

// Plasma: noise carried along a second noise field while the heat slowly rises.
float ledPlasma(vec2 p, float t) {
  vec2 rise = vec2(0.0, -t * 0.24);
  vec2 flow = vec2(
    ledFbm(p * 0.9 + rise + vec2(0.0, t * 0.05)),
    ledFbm(p * 0.9 + rise + vec2(7.3, 2.9) - vec2(t * 0.07, 0.0))
  );
  float h = ledFbm(p * 1.4 + flow * 2.4 + rise * 1.6);
  return clamp(h * 1.7 + 0.5, 0.0, 1.0);
}

// Cold -> hot colour ramp, ending in a white-hot core.
vec3 ledRamp(float T) {
  vec3 col = mix(u_bg * 1.4 + u_c1 * 0.1, u_c1, smoothstep(0.02, 0.32, T));
  col = mix(col, u_c2, smoothstep(0.28, 0.66, T));
  col = mix(col, u_c3, smoothstep(0.62, 0.96, T));
  return mix(col, vec3(1.0), smoothstep(0.98, 1.4, T) * 0.55);
}

float ledBox(vec2 p, float halfSize, float r) {
  vec2 q = abs(p) - vec2(halfSize - r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  float aspect = u_res.x / u_res.y;
  float rows = max(u_p.x, 4.0);
  float cs = u_res.y / rows;
  vec2 gridPos = fc / cs;
  vec2 cell = floor(gridPos);
  vec2 local = gridPos - cell - 0.5;
  vec2 cuv = (cell + 0.5) * cs / u_res.y;
  float t = u_time;

  // Every LED in a cell shows the same temperature: the plasma sampled at the cell centre.
  float T = smoothstep(0.2, 0.92, ledPlasma(cuv * 2.4, t)) * 0.8;

  // Pointer heat: a soft capsule chain through the recent pointer positions, cooling with age.
  float rad = max(u_p.y, 0.01);
  float heat = 0.0;
  vec2 prev = u_trail[0].xy * vec2(aspect, 1.0);
  float prevAge = u_trail[0].z;
  for (int i = 1; i < 12; i++) {
    vec3 tp = u_trail[i];
    vec2 next = tp.xy * vec2(aspect, 1.0);
    vec2 pa = cuv - prev;
    vec2 ba = next - prev;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
    float life = clamp(1.0 - mix(prevAge, tp.z, h), 0.0, 1.0);
    vec2 dd = pa - ba * h;
    float r = rad * (0.35 + 0.65 * life);
    heat = max(heat, exp(-dot(dd, dd) / (r * r)) * life * life);
    prev = next;
    prevAge = tp.z;
  }
  T += heat * u_mouseAmt * 0.95;

  // LED lens inside a recessed bezel.
  float px = 1.0 / cs;
  float bezel = 0.13;
  float d = ledBox(local, 0.5 - bezel, 0.11);
  float lens = 1.0 - smoothstep(-px, px, d);

  vec3 hot = ledRamp(T);
  float lit = smoothstep(0.03, 0.45, T);
  float dome = 1.0 - dot(local, local) * 1.3;
  vec3 led = hot * (0.35 + 0.65 * lit) * (0.62 + 0.5 * dome);
  led *= 0.7 + 0.3 * smoothstep(0.0, 0.1, -d);
  vec2 g = local - vec2(-0.14, 0.15);
  led += (hot * 0.5 + 0.18) * exp(-dot(g, g) * 70.0) * (0.2 + 0.8 * lit);

  float glow = u_p.z;
  float edge = max(d, 0.0);
  float ridge = smoothstep(0.4, 0.5, max(abs(local.x), abs(local.y)));
  vec3 recess = u_bg * 0.45 + (u_c1 * 0.05 + 0.008) * ridge * (0.6 + 0.4 * local.y);
  vec3 halo = hot * exp(-edge * 7.0) * lit * glow * 0.55;

  vec3 col = mix(recess + halo, led, lens);
  col += hot * smoothstep(0.5, 1.2, T) * glow * 0.14;

  vec2 q = fc / u_res - 0.5;
  col *= 1.0 - dot(q, q) * 0.5;
  gl_FragColor = vec4(kxFinish(col), 1.0);
}
`);
