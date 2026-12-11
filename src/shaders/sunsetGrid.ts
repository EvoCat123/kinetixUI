import { withPrelude } from "./prelude";

/**
 * Sunset Grid: a retro neon floor grid rushing toward the viewer under a striped sun and a ridge of mountains. The
 * floor is a ground plane seen in perspective (depth = height / distance below the horizon); every grid line's width
 * comes from how much ground one pixel covers, so lines stay about a pixel wide and fade to a soft glow instead of
 * shimmering in the distance. The pointer steers and banks the view.
 *
 * u_p.x = grid density, u_p.y = sun size, u_p.z = glow
 * u_c1 = grid and low sky, u_c2 = sun and line glow, u_c3 = top of the sun and stars
 */
export const SUNSET_GRID_FRAG = withPrelude(`
void main() {
  vec2 fc = gl_FragCoord.xy;
  vec2 s = (fc - 0.5 * u_res) / u_res.y;
  float t = u_time;
  float px = 1.0 / u_res.y;
  float dens = max(u_p.x, 0.2);
  float R = mix(0.1, 0.32, clamp(u_p.y, 0.0, 1.0));
  float glow = u_p.z;
  vec2 m = (u_mouse - 0.5) * u_mouseAmt;
  float hz = m.y * 0.08;
  float yy = s.y + s.x * m.x * 0.12;

  vec3 col;
  if (yy < hz) {
    // The floor. w is the grid position; fp is how many grid units one pixel spans along each axis.
    float d = max(hz - yy, 1e-4);
    float z = 0.12 / d;
    float xo = s.x - m.x * 0.3;
    vec2 w = vec2(xo * z * dens * 14.0, (z + t * 0.5) * dens * 3.0);
    vec2 fp = vec2(dens * 14.0 * px * (z + abs(xo) * z * z / 0.12), dens * 3.0 * px * z * z / 0.12);
    vec2 gd = 0.5 - abs(fract(w) - 0.5);
    vec2 core = 1.0 - smoothstep(fp * 0.8, fp * 1.8, gd);
    vec2 halo = exp(-gd / (fp * 4.0 + 1e-5)) * 0.45 * glow;
    // Where the lines crowd closer than a few pixels, swap them for their average glow.
    vec2 keep = 1.0 - smoothstep(vec2(0.12), vec2(0.5), fp);
    float line = max((core.x + halo.x) * keep.x, (core.y + halo.y) * keep.y) + (2.0 - keep.x - keep.y) * 0.05;
    col = mix(u_bg, u_c1, 0.06 + 0.4 * exp(-d * 9.0) * glow);
    col += mix(u_c1, u_c2, 0.45) * line * exp(-z * 0.03) * 1.2;
    col += u_c2 * exp(-abs(xo) * 7.0) * exp(-d * 6.0) * 0.18 * glow;
  } else {
    float hy = yy - hz;
    col = mix(mix(u_bg, u_c1, 0.55), u_bg, smoothstep(0.0, 0.45, hy));
    vec2 g = s * 80.0;
    vec2 gi = floor(g);
    float dpx = length(fract(g) - (vec2(kxHash(gi), kxHash(gi + 3.7)) * 0.8 + 0.1)) / 80.0 / px;
    col += u_c3 * exp(-dpx * dpx / 1.2) * step(0.9, kxHash(gi + 9.1)) * 0.6 * smoothstep(0.1, 0.4, hy);

    // The sun, its lower half cut by bands that widen as they slide down.
    float sy = hz + R * 0.75 + 0.02;
    float dist = length(vec2(s.x, yy - sy));
    col += u_c2 * exp(-max(dist - R, 0.0) * 9.0) * 0.4 * glow;
    float disc = 1.0 - smoothstep(R - px, R + px, dist);
    float k = (sy - yy) / R;
    float cut = 1.0;
    if (k > 0.0) {
      float band = fract(k * 5.0 - t * 0.25);
      float pb = 5.0 * px / R;
      cut = smoothstep(k * 0.55 - pb, k * 0.55 + pb, band);
    }
    col = mix(col, mix(u_c2, u_c3, smoothstep(-R * 0.8, R, yy - sy)), disc * cut);

    // Mountains at the sides, in front of the sun, with a glowing rim.
    float hm = hz + (0.025 + 0.07 * abs(sin(s.x * 4.1 + 1.3)) + 0.03 * abs(sin(s.x * 10.7 + 2.0))) * smoothstep(0.08, 0.5, abs(s.x));
    vec3 mc = mix(u_bg, u_c1, 0.15) + u_c2 * exp(-max(hm - yy, 0.0) / 0.004) * 0.8;
    col = mix(col, mc, smoothstep(px, -px, yy - hm));
  }

  vec2 q = fc / u_res - 0.5;
  col *= 1.0 - dot(q, q) * 0.45;
  gl_FragColor = vec4(kxFinish(col), 1.0);
}
`);
