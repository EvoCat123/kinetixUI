import { withPrelude } from "./prelude";

/**
 * Mountain Mist: sharp alpine ranges standing in a sea of cloud at sunrise. Five ranges go from snow-capped peaks far
 * away to dark pine ridges up close. Each face is lit or shadowed by the slope of its ridge toward the sun, and gullies
 * of rock run down it. Between the ranges, rolling banks of mist fill the valleys, their tops lit by the sun and
 * trailing wisps; shafts of light fall through the haze, and loose fog drifts across the front. The pointer looks
 * around with parallax and parts the nearest fog.
 *
 * u_p.x = mist, u_p.y = ruggedness, u_p.z = sun height
 * u_c1 = ridges, u_c2 = haze, u_c3 = sun, snow and lit mist
 */
export const MOUNTAIN_MIST_FRAG = withPrelude(`
float mmNoise(float x) {
  float i = floor(x);
  float f = fract(x);
  float u = f * f * (3.0 - 2.0 * f);
  return mix(kxHash(vec2(i, 0.37)), kxHash(vec2(i + 1.0, 0.37)), u);
}

// Ridgeline height: rolling at rough = 0, sharp alpine peaks at rough = 1.
float mmRidge(float x, float seed, float rough) {
  float h = 0.0;
  float a = 0.5;
  for (int i = 0; i < 6; i++) {
    float n = mmNoise(x + seed * 13.1);
    float r = 1.0 - abs(n * 2.0 - 1.0);
    h += a * mix(n, r * r, rough);
    x *= 2.03;
    a *= mix(0.42, 0.5, rough);
  }
  return h;
}

float mmNoise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = kxHash(i);
  float b = kxHash(i + vec2(1.0, 0.0));
  float c = kxHash(i + vec2(0.0, 1.0));
  float d = kxHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float mmFbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * mmNoise2(p);
    p = p * 2.02 + vec2(3.1, 1.7);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  float aspect = u_res.x / u_res.y;
  vec2 s = (fc - 0.5 * u_res) / u_res.y;
  float t = u_time;
  float px = 1.0 / u_res.y;
  float mist = clamp(u_p.x, 0.0, 1.0);
  float rough = clamp(u_p.y, 0.0, 1.0);
  vec2 m = (u_mouse - 0.5) * u_mouseAmt;

  vec3 haze = mix(u_c2, u_c3, 0.55);
  vec3 mistCol = mix(u_c2, u_c3, 0.72);

  // Sky: deep at the top, pale and bright toward the horizon, warmed around the sun.
  vec2 sun = vec2(0.24 * aspect, mix(-0.06, 0.3, clamp(u_p.z, 0.0, 1.0))) - m * vec2(0.03, 0.015);
  vec3 col = mix(haze, mix(u_bg, u_c1, 0.45), smoothstep(-0.05, 0.5, s.y));
  float sd = length((s - sun) * vec2(1.0, 1.15));
  col += u_c3 * (exp(-sd * 9.0) * 0.4 + exp(-sd * 2.6) * 0.2);
  col = mix(col, vec3(1.0), 1.0 - smoothstep(0.04, 0.04 + px * 2.0, sd));
  // A few thin clouds across the sky, lit from the sun's side.
  float cl = mmFbm(vec2(s.x * 1.6 + t * 0.012, s.y * 7.0));
  col = mix(col, mix(haze, u_c3, exp(-sd * 3.0)), smoothstep(0.55, 0.8, cl) * smoothstep(0.05, 0.25, s.y) * 0.45);

  // Five ranges from far (k = 0) to near (k = 1), each laid over the last, with a bank of mist after each.
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float k = fi / 4.0;
    float depth = mix(6.0, 1.15, k);
    float base = mix(0.0, -0.38, k);
    float amp = mix(0.2, 0.1, k);
    float freq = mix(1.6, 2.6, k);
    float x = (s.x + (t * 0.02 + m.x * 0.35) / depth) * freq + fi * 17.0;
    float sharp = mix(rough, rough * 0.5, k);
    float h = base + amp * (mmRidge(x, fi * 5.0, sharp) - 0.35) * 2.0 + m.y * 0.05 / depth;
    // The nearest ridges carry a fringe of pines.
    if (i >= 3) {
      float tx = s.x * 70.0 / (1.0 + k);
      float tri = abs(fract(tx) - 0.5) * 2.0;
      h += (1.0 - tri) * (0.006 + 0.016 * kxHash(vec2(floor(tx), fi))) * (0.4 + 0.6 * step(0.35, kxHash(vec2(floor(tx * 0.25), fi + 2.0))));
    }
    float below = h - s.y;
    float cover = smoothstep(-px, px, below);

    if (cover > 0.0) {
      // Which way the face leans: toward the sun is lit, away is in shade. The ridge gives the big faces, a bumpy
      // noise surface the buttresses and gullies on them.
      float e = 0.035;
      float slope = (mmRidge(x + e * freq, fi * 5.0, sharp) - mmRidge(x - e * freq, fi * 5.0, sharp)) * amp * 2.0 / (2.0 * e);
      float toSun = sign(sun.x - s.x);
      vec2 rp = vec2(x * 2.2 + (s.y - h) * 2.0, (s.y - h) * 5.0 + fi * 3.0);
      float gully = mmFbm(rp);
      float bump = (mmFbm(rp + vec2(0.06, 0.0)) - gully) / 0.06;
      float lit = clamp(0.5 + slope * toSun * 0.6 + bump * toSun * 0.35, 0.0, 1.0);
      lit *= exp(-max(below, 0.0) * mix(1.5, 4.0, k));
      vec3 shade = mix(u_bg, u_c1, mix(0.55, 0.2, k)) * mix(0.75, 0.35, k);
      vec3 face = mix(shade, mix(u_c1, u_c3, 0.35), lit * mix(0.55, 0.25, k));
      // Snow on the far peaks, thickest on the sunny faces.
      if (i <= 1) {
        float snowLine = 0.05 + 0.05 * gully + 0.03 * lit;
        float snow = smoothstep(snowLine, snowLine - 0.02, below) * smoothstep(base - 0.02, base + 0.1, h);
        face = mix(face, mix(mix(u_c2, u_c3, 0.5) * 0.7, u_c3, lit), snow * 0.9);
      }
      // A bright rim where the sun sits just behind a ridge.
      face += u_c3 * exp(-max(below, 0.0) / 0.004) * 0.5 * exp(-abs(s.x - sun.x) * 3.0) * smoothstep(0.0, 0.3, sun.y - h + 0.2);
      // Distance fades each range into the haze.
      float atm = pow(1.0 - k, 1.4) * mix(0.35, 0.75, mist);
      face = mix(face, haze, atm);
      col = mix(col, face, cover);
    }

    // A sea of mist in the valley in front of this range: a billowing top, thick below, wisps above.
    if (i < 4) {
      float drift = t * (0.025 + 0.02 * k);
      float top = base - amp * 0.05 + 0.06 * (mmFbm(vec2(s.x * 1.8 + drift + fi * 4.0, t * 0.03)) - 0.5) * 2.0;
      float dy = s.y - top;
      vec2 wp = vec2(s.x * 2.6 + drift * 2.0, s.y * 7.0 + fi * 2.3);
      wp += 0.8 * vec2(mmFbm(wp + t * 0.05), mmFbm(wp + 5.2 - t * 0.04));
      float tex = mmFbm(wp);
      float body = smoothstep(0.03, -0.09, dy + (tex - 0.5) * 0.12);
      float wisps = smoothstep(0.45, 0.8, tex) * exp(-max(dy, 0.0) * 9.0) * (1.0 - body);
      float a = clamp((body * (0.7 + 0.5 * tex) + wisps * 0.8) * mist * 1.35, 0.0, 0.96) * mix(1.0, 0.8, k);
      vec3 mc = mix(mistCol * mix(0.92, 0.7, k) * (0.85 + 0.25 * tex), u_c3, smoothstep(-0.06, 0.01, dy) * 0.35 * exp(-abs(s.x - sun.x) * 0.8));
      mc += u_c3 * exp(-sd * 2.2) * 0.35;
      col = mix(col, mc, a);
    }

    // Shafts of sunlight falling through the haze, behind the two nearest ranges.
    if (i == 2) {
      vec2 dv = s - sun;
      float ang = atan(dv.y, dv.x);
      float shafts = mmNoise(ang * 22.0 + t * 0.05) * mmNoise(ang * 9.0 - t * 0.03 + 4.0);
      shafts = smoothstep(0.15, 0.6, shafts) * exp(-length(dv) * 1.6) * step(dv.y, 0.0);
      col += u_c3 * shafts * mist * 0.28;
    }
  }

  // Loose fog drifting across the front; the pointer parts it.
  vec2 fp = vec2(s.x * 1.4 + t * 0.06, s.y * 3.0);
  fp += 0.6 * vec2(mmFbm(fp * 1.3 - t * 0.04), mmFbm(fp * 1.3 + 7.7));
  float front = smoothstep(0.42, 0.8, mmFbm(fp)) * smoothstep(0.2, -0.45, s.y);
  vec2 dm = s - (u_mouse - 0.5) * vec2(aspect, 1.0);
  front *= 1.0 - 0.8 * exp(-dot(dm, dm) * 14.0) * u_mouseAmt;
  col = mix(col, mistCol * 0.9, front * mist * 0.7);

  vec2 q = fc / u_res - 0.5;
  col *= 1.0 - dot(q, q) * 0.5;
  gl_FragColor = vec4(kxFinish(col), 1.0);
}
`);
