import { withPrelude } from "./prelude";

/**
 * Hyperspeed Warp: a jump through a tunnel of light. The tunnel walls are twisting plasma clouds laced with electric
 * veins, mapped in (angle, depth) so they rush past the viewer; light-speed streaks and stars pour out of a white-hot
 * core. Every few seconds the drive surges: the walls and streaks accelerate and stretch, the view shakes, and the
 * core lets go a flash and a shockwave ring. The core leans toward the pointer, and moving it fast surges too.
 *
 * u_p.x = density, u_p.y = streak width, u_p.z = glow
 * u_c1 = trail, u_c2 = streak, u_c3 = core, u_c4 = stars
 */
export const HYPERSPEED_WARP_FRAG = withPrelude(`
// Value noise that repeats every P cells across x, so it wraps cleanly around the tunnel.
float hwNoise(vec2 p, float P) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float x0 = mod(i.x, P);
  float x1 = mod(i.x + 1.0, P);
  float a = kxHash(vec2(x0, i.y));
  float b = kxHash(vec2(x1, i.y));
  float c = kxHash(vec2(x0, i.y + 1.0));
  float d = kxHash(vec2(x1, i.y + 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float hwFbm(vec2 p, float P) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * hwNoise(p, P);
    p = p * 2.0 + vec2(0.0, 7.3);
    P *= 2.0;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  float aspect = u_res.x / u_res.y;
  vec2 s = (fc - 0.5 * u_res) / u_res.y;
  float density = clamp(u_p.x, 0.0, 1.0);
  float width = max(u_p.y, 0.05);
  float glow = u_p.z;
  float t = u_time;

  // The drive cycle: cruise, wind up, surge, release. T runs faster through each surge but never jumps.
  float cycle = 7.0;
  float ph = fract(t / cycle);
  float windUp = smoothstep(0.45, 0.78, ph);
  float release = smoothstep(0.78, 0.98, ph);
  float surge = windUp * (1.0 - release);
  float flash = exp(-pow((ph - 0.79) / 0.025, 2.0));
  float T = t + floor(t / cycle) * 2.2 + 2.2 * smoothstep(0.45, 0.9, ph);
  float boost = 1.0 + min(u_mouseVel, 3.0) * 0.9 * u_mouseAmt + surge * 2.2;

  // A little shake while surging.
  s += vec2(sin(t * 61.0), cos(t * 53.0)) * 0.0035 * surge;

  vec2 corePos = (u_mouse - 0.5) * vec2(aspect, 1.0) * 0.45 * u_mouseAmt;
  vec2 d = s - corePos;
  float r = max(length(d), 0.0015);
  float lr = log(r);
  float ang = atan(d.y, d.x);
  float a01 = ang / 6.2831853 + 0.5;
  float pxR = 1.0 / (u_res.y * r);
  vec3 light = vec3(0.0);

  // Tunnel walls: depth is 1/r, so the clouds rush outward and stretch as they pass. They twist as you go deeper.
  float z = 0.35 / r;
  float twist = 0.08 * z + 0.12 * sin(t * 0.21);
  vec2 tc = vec2(fract(a01 + twist) * 16.0, z * 1.4 - T * 2.6);
  float cloud = hwFbm(tc, 16.0);
  float cloud2 = hwFbm(tc * vec2(1.0, 0.5) + vec2(3.0, T * 0.7), 16.0);
  float veins = pow(1.0 - abs(cloud2 * 2.0 - 1.0), 14.0);
  float wallFade = smoothstep(0.03, 0.35, r) * (0.6 + 0.4 * smoothstep(1.2, 0.3, r));
  vec3 wall = mix(u_c1, u_c2, smoothstep(0.35, 0.75, cloud)) * pow(cloud, 2.2) * 0.9;
  wall += mix(u_c2, u_c3, 0.5) * veins * 0.8;
  // Bright rings of the tunnel's ribs pass by, faster in a surge.
  float ribs = pow(0.5 + 0.5 * sin((z * 1.4 - T * 2.6) * 2.4), 18.0);
  wall += u_c2 * ribs * 0.35;
  light += wall * wallFade * (0.42 + 0.6 * surge) * glow;

  // Streaks: three layers of angular sectors, each sector carrying a repeating streak along its ray.
  for (int L = 0; L < 3; L++) {
    float fl = float(L);
    float N = 72.0 + fl * 56.0;
    float x = fract(a01 + twist * 0.35) * N + fl * 0.37;
    float id = mod(floor(x), N);
    float f = fract(x) - 0.5;
    float r1 = kxHash(vec2(id, fl * 7.1 + 1.3));
    float r2 = kxHash(vec2(id + 0.5, fl * 3.7 + 9.1));
    float r3 = kxHash(vec2(id * 1.3 + 2.0, fl + 4.4));
    float shown = smoothstep(r1, r1 + 0.08, density * 1.08);

    float dPx = abs(f - (r2 - 0.5) * 0.5) / N * 6.2831853 * r * u_res.y;
    float wPx = width * (0.35 + 1.6 * r) * (0.6 + 0.8 * r3) * (1.0 - fl * 0.2);
    float across = 1.0 - smoothstep(wPx * 0.5, wPx * 0.5 + 1.0, dPx);
    across += exp(-dPx / (wPx * 2.5 + 1.0)) * 0.45 * glow;

    float period = 1.1 + r2 * 0.8;
    float vel = (0.9 + r3 * 1.4) * (0.8 + fl * 0.25);
    float u = fract((lr - T * vel) / period + r1 * 5.0);
    float len = clamp((0.22 + r2 * 0.35) * boost, 0.05, 0.95);
    float tail = smoothstep(1.0 - len, 1.0, u);
    float head = 1.0 - smoothstep(1.0 - 2.0 * pxR / period, 1.0, u);
    float along = tail * tail * head;

    vec3 tint = mix(u_c1, u_c2, r2);
    tint = mix(tint, u_c3, smoothstep(0.7, 1.0, u) * 0.8);
    light += tint * across * along * shown * smoothstep(0.015, 0.12, r) * (1.6 - fl * 0.3);
  }

  // Stars: two parallax layers of points in (angle, log radius) cells, stretched along their path.
  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    float M = 48.0 + fk * 40.0;
    float Q = 0.32;
    vec2 g = vec2(a01 * M, (lr - T * (0.6 + fk * 0.45)) / Q);
    vec2 gi = floor(g);
    gi.x = mod(gi.x, M);
    vec2 gf = fract(g);
    vec2 sp = vec2(kxHash(gi + fk * 31.0), kxHash(gi.yx + 17.0 + fk)) * 0.7 + 0.15;
    vec2 dp = (gf - sp) * vec2(6.2831853 / M * r, Q * r) * u_res.y;
    dp.y /= 1.0 + 2.5 * boost * r;
    float sz = (0.6 + 1.2 * r) * (0.7 + 0.6 * kxHash(gi + 3.3));
    float star = exp(-dot(dp, dp) / (sz * sz));
    star *= step(0.55, kxHash(gi + 9.1 + fk)) * smoothstep(0.03, 0.2, r);
    light += u_c4 * star * (1.0 - fk * 0.2);
  }

  // White-hot core with god rays, and a horizontal lens flare through it.
  float pulse = 0.9 + 0.1 * sin(t * 2.3) + surge * 0.5;
  float rays = hwNoise(vec2(a01 * 48.0, t * 1.5), 48.0);
  rays = pow(rays, 3.0) * exp(-r * 4.5);
  vec3 coreGlow = u_c3 * exp(-r * 22.0) * 1.6 + u_c2 * exp(-r * 6.0) * 0.55 + u_c1 * exp(-r * 2.2) * 0.25;
  coreGlow += mix(u_c2, u_c3, 0.6) * rays * 0.9;
  coreGlow += mix(u_c2, u_c3, 0.4) * exp(-abs(d.y) * 160.0) * exp(-abs(d.x) * 2.2) * 0.7;
  coreGlow += u_c3 * exp(-abs(d.y) * 600.0) * exp(-abs(d.x) * 6.0) * 0.6;
  light += coreGlow * glow * pulse * (0.8 + 0.3 * (boost - 1.0));

  // The shockwave the surge lets go, and its flash.
  float ringR = (ph - 0.79) * 2.6;
  float ring = exp(-pow((r - ringR) / (0.015 + ringR * 0.05), 2.0)) * step(0.79, ph) * (1.0 - release * 0.85);
  light += mix(u_c2, u_c3, 0.5) * ring * 1.4 * glow;
  light += u_c3 * flash * (0.25 + exp(-r * 3.0) * 0.8);

  vec3 col = u_bg + u_c1 * exp(-r * 2.0) * 0.06;
  col += 1.0 - exp(-light * 1.2);

  vec2 q = fc / u_res - 0.5;
  col *= 1.0 - dot(q, q) * (0.6 - surge * 0.25);
  gl_FragColor = vec4(kxFinish(col), 1.0);
}
`);
