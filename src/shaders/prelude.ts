/**
 * The inputs every kinetixUI shader gets, plus film grain and the fade-in. No motion code lives here: each shader
 * draws its own picture from scratch.
 *
 * u_trail holds the last 12 pointer positions (xy in 0..1, y up) with their age in z (0 = now, 1 = gone).
 * Keep its length equal to KX_TRAIL in src/lib/shaderRuntime.ts.
 *
 * u_c1 … u_c4 are the animation's colours, in the order of its colour labels (after the background). A shader that
 * draws with fewer can ignore the rest. Every colour a shader draws with should come from one of these, so it can be
 * changed on the site.
 */
export const PRELUDE = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2 u_res;
uniform float u_time;
uniform float u_clock;
uniform vec2 u_mouse;
uniform float u_mouseAmt;
uniform float u_mouseVel;
uniform vec3 u_trail[12];
uniform vec3 u_bg;
uniform vec3 u_c1;
uniform vec3 u_c2;
uniform vec3 u_c3;
uniform vec3 u_c4;
uniform vec3 u_p;
uniform float u_grain;
uniform float u_fade;

float kxHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

// Moving film grain plus a triangular dither, so smooth gradients never band.
vec3 kxFinish(vec3 col) {
  vec2 fc = gl_FragCoord.xy;
  float seed = fract(u_clock * 0.7213) * 113.0;
  float n = kxHash(fc + seed) + kxHash(fc * 1.37 + seed + 41.7) - 1.0;
  col += n * (u_grain * 0.075 + 0.0045);
  return clamp(mix(u_bg, col, u_fade), 0.0, 1.0);
}
`;

/** Joins the shared inputs with one shader's own code. */
export function withPrelude(body: string): string {
  return PRELUDE + "\n" + body.trim() + "\n";
}
