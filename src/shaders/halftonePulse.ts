import { withPrelude } from "./prelude";

/**
 * Halftone Pulse: a printed halftone screen whose dots swell and shrink with interfering waves. The screen is a
 * rotated square grid; each dot's area (radius squared) follows the wave value at its cell's centre, like real print.
 * The pointer sends out rings, and moving it leaves expanding ripples behind.
 *
 * u_p.x = dot size, u_p.y = wave scale, u_p.z = angle (degrees)
 * u_c1 = small dots, u_c2 = mid dots, u_c3 = full dots
 */
export const HALFTONE_PULSE_FRAG = withPrelude(`
void main() {
  vec2 fc = gl_FragCoord.xy;
  float aspect = u_res.x / u_res.y;
  vec2 s = (fc - 0.5 * u_res) / u_res.y;
  float t = u_time;
  float cs = 0.032 * max(u_p.x, 0.3);
  float ws = u_p.y;
  float an = radians(u_p.z);
  float co = cos(an);
  float si = sin(an);

  // Grid cell in the rotated screen, and its centre back in screen space.
  vec2 uv = vec2(s.x * co - s.y * si, s.x * si + s.y * co) / cs;
  vec2 gc = floor(uv) + 0.5;
  vec2 c = vec2(gc.x * co + gc.y * si, -gc.x * si + gc.y * co) * cs;

  float f = 0.5 + 0.17 * sin(c.x * 7.0 * ws + t * 1.3)
    + 0.15 * sin((c.y * 9.0 + c.x * 3.0) * ws - t * 1.1)
    + 0.14 * sin(length(c + vec2(0.4, -0.2)) * 14.0 * ws - t * 2.0);

  vec2 mp = (u_mouse - 0.5) * vec2(aspect, 1.0);
  float r = length(c - mp);
  f += 0.2 * sin(r * 30.0 - t * 6.0) * exp(-r * r * 10.0) * u_mouseAmt;
  for (int i = 1; i < 12; i++) {
    vec3 tp = u_trail[i];
    float life = 1.0 - tp.z;
    if (life <= 0.0) continue;
    float moved = smoothstep(0.0, 0.025, length(tp.xy - u_trail[i - 1].xy));
    float x = length(c - (tp.xy - 0.5) * vec2(aspect, 1.0)) - tp.z * 0.35;
    f += 0.14 * exp(-x * x * 400.0) * life * moved * u_mouseAmt;
  }
  f = clamp(f, 0.0, 1.0);

  // Capped short of touching corners, so even the fullest dots stay dots.
  float rad = 0.64 * sqrt(f);
  float aa = 1.0 / (u_res.y * cs);
  float a = 1.0 - smoothstep(rad - aa, rad + aa, length(uv - gc));
  vec3 ink = mix(u_c1, u_c2, smoothstep(0.1, 0.6, f));
  ink = mix(ink, u_c3, smoothstep(0.45, 1.0, f) * 0.85);
  vec3 col = mix(u_bg, ink, a);

  vec2 q = fc / u_res - 0.5;
  col *= 1.0 - dot(q, q) * 0.45;
  gl_FragColor = vec4(kxFinish(col), 1.0);
}
`);
