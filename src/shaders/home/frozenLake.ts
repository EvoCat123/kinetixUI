import { withPrelude } from "../prelude";

/**
 * Frozen Lake (homepage only): a moonlit night over a frozen lake. Snowy peaks and two rows of pines line the far
 * shore, the ice mirrors the sky, holds a soft path of moonlight and is crazed with cracks that run off toward the
 * horizon, with drifts of snow lying on it. Low mist creeps along the shore. The pointer is a torch on the ice.
 *
 * u_p.x = cracks, u_p.y = sheen on the moonlit path, u_p.z = glow
 * u_c1 = far shore and pines, u_c2 = ice, u_c3 = moonlight and snow, u_c4 = low sky and mist
 */
export const FROZEN_LAKE_FRAG = withPrelude(`
float flNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = kxHash(i);
  float b = kxHash(i + vec2(1.0, 0.0));
  float c = kxHash(i + vec2(0.0, 1.0));
  float d = kxHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float flFbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * flNoise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

// Edge distance of a Voronoi pattern: small along the cell borders, which become the cracks.
float flCracks(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float d1 = 8.0;
  float d2 = 8.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 o = vec2(kxHash(i + g), kxHash(i + g + 19.7));
      vec2 r = g + o - f;
      float d = dot(r, r);
      if (d < d1) {
        d2 = d1;
        d1 = d;
      } else if (d < d2) {
        d2 = d;
      }
    }
  }
  return sqrt(d2) - sqrt(d1);
}

// Sharp ridges: folded noise, so peaks come to points.
float flRidge(float x) {
  float v = 0.0;
  float a = 0.6;
  for (int i = 0; i < 4; i++) {
    v += a * (1.0 - abs(flNoise(vec2(x, 2.0 + float(i) * 5.0)) * 2.0 - 1.0));
    x = x * 2.1 + 1.3;
    a *= 0.42;
  }
  return v - 0.4;
}

// A row of pines standing on the line y = base: coverage at p. Each pine is a tiered triangle.
float flPines(vec2 p, float base, float scale, float tall, float seed, float px) {
  float g = p.x * scale;
  float id = floor(g);
  float f = fract(g);
  float yy = (p.y - base) * scale;
  float cover = 1.0 - smoothstep(-px * scale, px * scale, yy);
  for (int k = -1; k <= 1; k++) {
    float cid = id + float(k);
    float r = kxHash(vec2(cid, seed));
    float cx = float(k) + 0.5 + (r - 0.5) * 0.7;
    float th = tall * (0.45 + 0.75 * kxHash(vec2(cid, seed + 3.1)));
    float w = 0.42 + 0.22 * kxHash(vec2(cid, seed + 7.3));
    float h = clamp(yy / th, 0.0, 1.0);
    float hw = w * (1.0 - h) * (0.62 + 0.38 * fract(h * 4.0 + r));
    float d = max(abs(f - cx) - hw, max(-yy, yy - th));
    cover = max(cover, 1.0 - smoothstep(-px * scale * 1.2, px * scale * 1.2, d));
  }
  return cover;
}

// Everything above the ice: sky, stars, moon, peaks and pines. Reflections call it again, mirrored.
vec3 flAbove(vec2 p, float aspect, float t, float glow, float px, float stars) {
  float horizon = -0.1;
  vec3 col = mix(mix(u_bg, u_c4, 0.75), u_bg, smoothstep(horizon - 0.02, 0.5, p.y));

  // Stars, twinkling, thinning toward the horizon.
  vec2 g = p * 95.0;
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  float r = kxHash(id + 4.2);
  if (r < 0.22) {
    vec2 o = (vec2(kxHash(id + 1.3), kxHash(id + 6.6)) - 0.5) * 0.6;
    float tw = 0.55 + 0.45 * sin(t * (1.0 + r * 6.0) + r * 50.0);
    float st = exp(-dot(f - o, f - o) * 70.0) * tw * smoothstep(horizon, 0.3, p.y);
    col += u_c3 * st * (0.25 + 0.75 * kxHash(id + 9.9)) * stars;
  }

  // The moon, cratered, with a wide halo.
  vec2 mc = vec2(-0.3 * aspect, 0.27);
  float md = length(p - mc);
  col += mix(u_c3, u_c2, 0.3) * (exp(-md * 9.0) * 0.4 + exp(-md * 2.6) * 0.12) * glow;
  vec3 moon = u_c3 * (0.86 + 0.14 * flFbm((p - mc) * 38.0 + 3.0)) - u_c4 * 0.06;
  col = mix(col, moon, 1.0 - smoothstep(0.052 - px, 0.052 + px, md));

  // Snowy peaks far off in two ranges, the nearer one darker, lit on their left faces by the moon.
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    float fx = p.x * (1.3 + fi * 0.9) + 4.0 + fi * 17.0;
    float amp = mix(0.34, 0.17, fi) * mix(0.55, 1.0, smoothstep(1.3, 0.2, abs(p.x / aspect + 0.1 - fi * 0.4)));
    float ridge = horizon + 0.02 + amp * flRidge(fx);
    float slope = (flRidge(fx - 0.01) - flRidge(fx + 0.01)) * 40.0;
    float snowline = smoothstep(ridge - amp * 0.55, ridge - amp * 0.15, p.y);
    vec3 rock = mix(mix(u_c1, u_c4, 0.55 - fi * 0.3), u_c1, 0.2);
    vec3 snow = mix(u_c4 * 0.9, u_c3 * 0.62, clamp(0.35 + slope * 0.5, 0.0, 1.0)) * mix(0.8, 0.62, fi);
    vec3 peak = mix(rock, snow, snowline * (0.55 + 0.45 * flFbm(vec2(fx * 6.0, p.y * 24.0))));
    peak = mix(peak, mix(u_c4, u_bg, 0.4), smoothstep(ridge, horizon, p.y) * 0.35 * (1.0 - fi));
    col = mix(col, peak, 1.0 - smoothstep(ridge - px, ridge + px, p.y));
  }

  // Two rows of pines on the far shore: a hazy back row and a darker front row.
  float back = flPines(p, horizon, 70.0, 2.4, 11.0, px);
  col = mix(col, mix(u_c1, u_c4, 0.45), back);
  float front = flPines(p, horizon, 42.0, 2.2, 23.0, px);
  col = mix(col, u_c1 * 0.75, front);
  return col;
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  float aspect = u_res.x / u_res.y;
  vec2 s = (fc - 0.5 * u_res) / u_res.y;
  float t = u_time;
  float px = 1.0 / u_res.y;
  float crackAmt = u_p.x;
  float glitter = u_p.y;
  float glow = u_p.z;
  vec2 m = (u_mouse - 0.5) * vec2(aspect, 1.0);
  float horizon = -0.1;
  vec2 mc = vec2(-0.3 * aspect, 0.27);

  vec3 col;
  if (s.y >= horizon) {
    col = flAbove(s, aspect, t, glow, px, 1.0);
  } else {
    float d = horizon - s.y;
    // Ground coordinates on the ice: rows get closer together toward the horizon.
    float z = 0.09 / d;
    vec2 ground = vec2(s.x * z, z);
    float dzdy = 0.09 / (d * d);

    // The mirrored sky, slightly smeared by the frosted surface.
    float smear = (flNoise(ground * vec2(6.0, 1.5)) - 0.5) * 0.012;
    vec3 refl = flAbove(vec2(s.x + smear, horizon + d * 1.02), aspect, t, glow, px * 2.0, 0.6);
    float fres = mix(0.9, 0.42, smoothstep(0.0, 0.3, d));
    vec3 ice = mix(mix(u_bg, u_c2, 0.14), refl, fres);

    // Frosted patches dull the mirror.
    float frost = flFbm(ground * 1.3 + 7.0);
    ice = mix(ice, mix(u_c2, u_c4, 0.5) * 0.32, smoothstep(0.35, 0.75, frost) * 0.5);

    // Cracks, lit from inside, fading out where they would get too fine to draw near the horizon.
    vec2 warp = ground + (vec2(flNoise(ground * 1.7), flNoise(ground * 1.7 + 5.0)) - 0.5) * 0.7;
    float e = flCracks(warp * 1.6);
    float e2 = flCracks(warp * 4.1 + 11.0);
    float aa = dzdy * px * 1.6 * 1.5;
    float crack = (1.0 - smoothstep(0.0, 0.01 + aa, e)) * (0.5 + 0.5 * flNoise(warp * 3.0)) + (1.0 - smoothstep(0.0, 0.006 + aa * 2.6, e2)) * 0.3;
    crack *= smoothstep(0.015, 0.11, d) * crackAmt;
    ice += mix(u_c2, u_c3, 0.35) * crack * 0.24;

    // Snow lying on the ice in drifts.
    float drift = flFbm(ground * vec2(0.9, 1.6) + 2.5);
    float snow = smoothstep(0.56, 0.66, drift);
    vec3 snowCol = mix(u_c3 * 0.42, u_c3 * 0.72, flNoise(ground * 14.0)) * mix(0.75, 1.0, smoothstep(0.4, 0.0, d));
    ice = mix(ice, snowCol, snow * 0.85);

    // Moonlight lying in a soft path across the ice, brightest on the bare ice between the drifts.
    float path = exp(-abs(s.x - mc.x) * mix(26.0, 4.0, smoothstep(0.0, 0.35, d)));
    float sheen = 0.75 + 0.25 * flNoise(ground * vec2(2.5, 0.8) + vec2(0.0, t * 0.05)) * glitter;
    ice += u_c3 * path * sheen * (0.24 - snow * 0.1) * glow;

    // The torch: the pointer lights a pool of ice and makes its cracks glow.
    vec2 dm = (s - m) * vec2(1.0, 1.9);
    float torch = exp(-dot(dm, dm) * 28.0) * u_mouseAmt * smoothstep(horizon, horizon - 0.04, m.y + 0.02);
    ice += u_c2 * torch * (0.12 + crack * 0.6) + u_c3 * torch * snow * 0.08;
    col = ice;
  }

  // Low mist drifting along the far shore.
  float mist = flFbm(vec2(s.x * 2.2 - t * 0.04, s.y * 9.0 + t * 0.02));
  col += u_c4 * mist * exp(-abs(s.y - horizon + 0.005) * 22.0) * 0.32 * glow;

  vec2 q = fc / u_res - 0.5;
  col *= 1.0 - dot(q, q) * 0.55;
  gl_FragColor = vec4(kxFinish(col), 1.0);
}
`);
