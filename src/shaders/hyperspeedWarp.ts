import { withPrelude } from "./prelude";

/**
 * Hyperspeed Warp: light-speed streaks rushing out of a glowing core. Everything lives in polar space (angle, log
 * radius), so streaks and stars speed up and stretch as they near the viewer. The core leans toward the pointer and
 * moving the pointer fast stretches the streaks like a jump to light speed.
 *
 * u_p.x = density, u_p.y = streak width, u_p.z = glow
 * u_c1 = trail, u_c2 = streak, u_c3 = core, u_c4 = stars
 */
export const HYPERSPEED_WARP_FRAG = withPrelude(`
void main() {
  vec2 fc = gl_FragCoord.xy;
  float aspect = u_res.x / u_res.y;
  vec2 s = (fc - 0.5 * u_res) / u_res.y;
  vec2 corePos = (u_mouse - 0.5) * vec2(aspect, 1.0) * 0.45 * u_mouseAmt;
  vec2 d = s - corePos;
  float r = max(length(d), 0.0015);
  float lr = log(r);
  float a01 = atan(d.y, d.x) / 6.2831853 + 0.5;
  float t = u_time;
  float boost = 1.0 + min(u_mouseVel, 3.0) * 0.9 * u_mouseAmt;
  float pxR = 1.0 / (u_res.y * r);
  float density = clamp(u_p.x, 0.0, 1.0);
  float width = max(u_p.y, 0.05);
  float glow = u_p.z;
  vec3 light = vec3(0.0);

  // Streaks: three layers of angular sectors, each sector carrying a repeating streak along its ray.
  for (int L = 0; L < 3; L++) {
    float fl = float(L);
    float N = 72.0 + fl * 56.0;
    float x = a01 * N + fl * 0.37;
    float id = mod(floor(x), N);
    float f = fract(x) - 0.5;
    float r1 = kxHash(vec2(id, fl * 7.1 + 1.3));
    float r2 = kxHash(vec2(id + 0.5, fl * 3.7 + 9.1));
    float r3 = kxHash(vec2(id * 1.3 + 2.0, fl + 4.4));
    float shown = smoothstep(r1, r1 + 0.08, density * 1.08);

    float dPx = abs(f - (r2 - 0.5) * 0.5) / N * 6.2831853 * r * u_res.y;
    float wPx = width * (0.35 + 1.6 * r) * (0.6 + 0.8 * r3) * (1.0 - fl * 0.2);
    float across = 1.0 - smoothstep(wPx * 0.5, wPx * 0.5 + 1.0, dPx);
    across += exp(-dPx / (wPx * 2.5 + 1.0)) * 0.35 * glow;

    float period = 1.1 + r2 * 0.8;
    float vel = (0.9 + r3 * 1.4) * (0.8 + fl * 0.25);
    float u = fract((lr - t * vel) / period + r1 * 5.0);
    float len = clamp((0.22 + r2 * 0.35) * boost, 0.05, 0.92);
    float tail = smoothstep(1.0 - len, 1.0, u);
    float head = 1.0 - smoothstep(1.0 - 2.0 * pxR / period, 1.0, u);
    float along = tail * tail * head;

    vec3 tint = mix(u_c1, u_c2, r2);
    tint = mix(tint, u_c3, smoothstep(0.75, 1.0, u) * 0.6);
    light += tint * across * along * shown * smoothstep(0.015, 0.12, r) * (1.4 - fl * 0.3);
  }

  // Stars: two parallax layers of points in (angle, log radius) cells, stretched along their path.
  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    float M = 48.0 + fk * 40.0;
    float Q = 0.32;
    vec2 g = vec2(a01 * M, (lr - t * (0.6 + fk * 0.45)) / Q);
    vec2 gi = floor(g);
    gi.x = mod(gi.x, M);
    vec2 gf = fract(g);
    vec2 sp = vec2(kxHash(gi + fk * 31.0), kxHash(gi.yx + 17.0 + fk)) * 0.7 + 0.15;
    vec2 dp = (gf - sp) * vec2(6.2831853 / M * r, Q * r) * u_res.y;
    dp.y /= 1.0 + 2.5 * boost * r;
    float sz = (0.6 + 1.2 * r) * (0.7 + 0.6 * kxHash(gi + 3.3));
    float star = exp(-dot(dp, dp) / (sz * sz));
    star *= step(0.55, kxHash(gi + 9.1 + fk)) * smoothstep(0.03, 0.2, r);
    light += u_c4 * star * (0.9 - fk * 0.2);
  }

  // Glowing core.
  float pulse = 0.92 + 0.08 * sin(t * 2.3);
  vec3 coreGlow = u_c3 * exp(-r * 22.0) * 1.3 + u_c2 * exp(-r * 6.0) * 0.45 + u_c1 * exp(-r * 2.2) * 0.2;
  light += coreGlow * glow * pulse * (0.8 + 0.3 * (boost - 1.0));

  vec3 col = u_bg + u_c1 * exp(-r * 2.0) * 0.05;
  col += 1.0 - exp(-light * 1.15);

  vec2 q = fc / u_res - 0.5;
  col *= 1.0 - dot(q, q) * 0.5;
  gl_FragColor = vec4(kxFinish(col), 1.0);
}
`);
