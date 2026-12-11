import { withPrelude } from "./prelude";

/**
 * Julia Bloom: a Julia set (z → z² + c) that keeps changing shape. c travels just outside the edge of the
 * Mandelbrot set's main cardioid, c = ½e^{iθ} − ¼e^{2iθ}, where Julia sets are at their most intricate. Points are
 * coloured by a smooth escape count, with an orbit trap adding glowing filaments. The pointer moves c along and
 * across the edge, reshaping the fractal.
 *
 * u_p.x = zoom, u_p.y = detail (iterations), u_p.z = glow
 * u_c1 = outer edge, u_c2 = body, u_c3 = core and filaments
 */
export const JULIA_BLOOM_FRAG = withPrelude(`
void main() {
  vec2 fc = gl_FragCoord.xy;
  vec2 s = (fc - 0.5 * u_res) / u_res.y;
  float t = u_time;
  float zoom = max(u_p.x, 0.2);
  float iters = clamp(u_p.y, 16.0, 200.0);
  float glow = u_p.z;

  float th = 2.2 + t * 0.08 + (u_mouse.x - 0.5) * 1.5 * u_mouseAmt;
  float push = 1.03 + (u_mouse.y - 0.5) * 0.06 * u_mouseAmt;
  vec2 c = (0.5 * vec2(cos(th), sin(th)) - 0.25 * vec2(cos(2.0 * th), sin(2.0 * th))) * push;

  float ra = t * 0.03;
  vec2 z = mat2(cos(ra), sin(ra), -sin(ra), cos(ra)) * s * 2.6 / zoom;
  float n = 0.0;
  float trap = 1e9;
  float r2 = 0.0;
  bool escaped = false;
  for (int i = 0; i < 200; i++) {
    if (float(i) >= iters) break;
    z = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + c;
    r2 = dot(z, z);
    trap = min(trap, abs(z.x * z.y));
    if (r2 > 256.0) {
      escaped = true;
      break;
    }
    n += 1.0;
  }

  vec3 col;
  if (!escaped) {
    col = mix(u_bg, u_c2, smoothstep(0.4, 0.0, sqrt(trap)) * 0.6);
  } else {
    float sn = n + 1.0 - log2(log2(r2) * 0.5);
    float v = pow(clamp(sn / iters, 0.0, 1.0), 0.4);
    col = mix(u_bg, u_c1, smoothstep(0.05, 0.3, v));
    col = mix(col, u_c2, smoothstep(0.25, 0.6, v));
    col = mix(col, u_c3, smoothstep(0.55, 0.95, v));
    col += u_c3 * exp(-trap * 40.0) * 0.3 * glow * v;
  }

  vec2 q = fc / u_res - 0.5;
  col *= 1.0 - dot(q, q) * 0.45;
  gl_FragColor = vec4(kxFinish(col), 1.0);
}
`);
