import { withPrelude } from "../prelude";

/**
 * Ringed Giant (homepage only): a banded gas giant hanging in space, its tilted rings passing in front of it and
 * behind it. The bands churn slowly, a storm turns in the south, the rings throw their shadow across the planet and
 * the planet throws its shadow across the rings. A small moon, faint nebula and twinkling stars sit behind it. The
 * pointer shifts the view a little, nearer things more.
 *
 * u_p.x = rings, u_p.y = storms (how much the bands churn), u_p.z = glow
 * u_c1 = dark bands, u_c2 = light bands, u_c3 = rings and starlight, u_c4 = atmosphere and nebula
 */
export const RINGED_GIANT_FRAG = withPrelude(`
mat2 rgRot(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, s, -s, c);
}

float rgNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = kxHash(i);
  float b = kxHash(i + vec2(1.0, 0.0));
  float c = kxHash(i + vec2(0.0, 1.0));
  float d = kxHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float rgFbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * rgNoise(p);
    p = p * 2.02 + vec2(3.1, 7.7);
    a *= 0.5;
  }
  return v;
}

// How dense the rings are at radius r (in planet radii): many fine bands, with a dark gap.
float rgRings(float r) {
  float d = 0.55 + 0.22 * sin(r * 41.0) + 0.14 * sin(r * 97.0 + 1.3) + 0.09 * sin(r * 173.0 + 4.0);
  d *= smoothstep(1.28, 1.34, r) * (1.0 - smoothstep(2.12, 2.3, r));
  d *= 1.0 - 0.9 * (smoothstep(1.7, 1.725, r) - smoothstep(1.78, 1.805, r));
  d *= mix(0.55, 1.0, smoothstep(1.34, 1.6, r));
  return clamp(d, 0.0, 1.0);
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  float aspect = u_res.x / u_res.y;
  vec2 s = (fc - 0.5 * u_res) / u_res.y;
  float t = u_time;
  float px = 1.0 / u_res.y;
  float ringAmt = u_p.x;
  float storms = u_p.y;
  float glow = u_p.z;
  vec2 m = (u_mouse - 0.5) * vec2(aspect, 1.0) * u_mouseAmt;

  // Deep space: faint nebula and stars, shifted most by the pointer.
  vec2 sky = s - m * 0.012;
  float neb = rgFbm(sky * 1.6 + vec2(t * 0.004, 0.0));
  vec3 col = u_bg + mix(u_c4, u_c1, rgNoise(sky * 0.9 + 2.0)) * pow(neb, 2.5) * 0.22 * glow;
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    vec2 g = sky * (70.0 + fi * 60.0) + fi * 13.0;
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    float r = kxHash(id + 7.0 + fi);
    if (r < 0.2) {
      vec2 o = (vec2(kxHash(id + 2.2), kxHash(id + 5.5)) - 0.5) * 0.6;
      float tw = 0.6 + 0.4 * sin(t * (0.7 + r * 4.0) + r * 70.0);
      col += u_c3 * exp(-dot(f - o, f - o) * 60.0) * tw * (0.5 - fi * 0.2) * (0.3 + 0.7 * kxHash(id + 9.0));
    }
  }

  vec3 L = normalize(vec3(-0.7, 0.35, 0.6));

  // A small moon, lit from the same side.
  vec2 mc = vec2(-0.34 * aspect, -0.2) - m * 0.02;
  vec2 mrel = (s - mc) / 0.034;
  float md2 = dot(mrel, mrel);
  if (md2 < 1.2) {
    vec3 mn = vec3(mrel, sqrt(max(0.0, 1.0 - md2)));
    float lit = max(dot(mn, L), 0.0);
    vec3 moon = mix(u_c2, u_c3, 0.5) * (0.82 + 0.18 * rgFbm(mrel * 3.0)) * lit + u_c4 * 0.02;
    col = mix(col, moon, 1.0 - smoothstep(1.0 - px * 60.0, 1.0 + px * 60.0, md2));
  }

  // The planet and its rings.
  float R = 0.3;
  vec2 pc = vec2(0.24 * aspect, 0.06) - m * 0.03;
  float tilt = -0.36;
  float e = 0.25;
  vec3 N = vec3(0.0, sqrt(1.0 - e * e), e);
  vec3 Lr = vec3(rgRot(tilt) * L.xy, L.z);
  vec2 rel = (s - pc) / R;
  vec2 rr = rgRot(tilt) * rel;
  float d2 = dot(rel, rel);
  float pxR = px / R;

  // The ring at this pixel, as a point on the ring plane, and whether it is on the near side.
  float rz = -N.y * rr.y / N.z;
  vec3 X = vec3(rr, rz);
  float ringR = length(X);
  float ringDen = rgRings(ringR) * ringAmt;
  // The planet's shadow across the rings.
  float tc = -dot(X, Lr);
  float inShadow = (tc > 0.0 && length(X + Lr * tc) < 1.0) ? 1.0 : 0.0;
  vec3 ringCol = mix(u_c2, u_c3, 0.45 + 0.35 * sin(ringR * 57.0)) * (0.92 - 0.78 * inShadow);
  float ringA = ringDen * 0.85;

  // The far half of the rings, behind the planet.
  if (rz < 0.0) col = mix(col, ringCol * 0.92, ringA);

  // Atmosphere glow around the lit limb.
  float rad = sqrt(d2);
  vec2 limbDir = rel / max(rad, 1e-4);
  float limbLit = max(dot(limbDir, normalize(L.xy)), 0.0);
  col += u_c4 * exp(-max(rad - 1.0, 0.0) * 14.0) * (0.15 + 0.6 * limbLit) * 0.45 * glow * step(1.0, rad);

  if (d2 < 1.0 + pxR * 4.0) {
    vec3 n = vec3(rel, sqrt(max(0.0, 1.0 - d2)));
    vec3 nr = vec3(rr, n.z);
    float lat = dot(nr, N);
    float lon = nr.x / max(sqrt(1.0 - lat * lat), 0.05);

    // Bands that churn: latitude bent by drifting noise.
    vec2 flow = vec2(lon * 1.6 + t * 0.02 * sign(sin(lat * 9.0)), lat * 7.0);
    float churn = rgFbm(flow * vec2(1.0, 2.2) + vec2(t * 0.01, 0.0)) - 0.5;
    float b = lat * 8.0 + churn * 1.8 * storms;
    float bands = sin(b * 2.0) * 0.55 + sin(b * 5.3 + 1.0) * 0.3 + sin(b * 11.7 + 2.0) * 0.15;
    vec3 surf = mix(mix(u_c1, u_c2, 0.2), u_c2, smoothstep(-0.9, 0.9, bands));
    surf = mix(surf, u_c1, smoothstep(0.3, 0.9, sin(b * 1.1 + 0.6)) * 0.45);
    surf = mix(surf, mix(u_c2, u_c3, 0.5), smoothstep(0.55, 0.85, rgFbm(flow * 3.0 + 9.0)) * 0.35);
    // The storm, an oval that turns slowly.
    vec2 so = vec2(lon * 1.3 - 0.35, (lat + 0.38) * 4.0);
    float storm = exp(-dot(so, so) * 5.0);
    float swirl = sin(atan(so.y, so.x) * 2.0 + length(so) * 9.0 - t * 0.6);
    surf = mix(surf, mix(u_c1, u_c3, 0.35 + 0.15 * swirl), storm * 0.85 * min(storms, 1.0));

    float diff = max(dot(n, L), 0.0);
    float shade = pow(diff, 0.75) * (0.55 + 0.45 * pow(n.z, 0.35));
    // The rings' shadow across the planet.
    float tt = -dot(nr, N) / dot(Lr, N);
    float rs = tt > 0.0 ? rgRings(length(nr + Lr * tt)) * ringAmt : 0.0;
    shade *= 1.0 - rs * 0.75;
    vec3 planet = surf * shade + u_c4 * pow(1.0 - n.z, 2.5) * (0.12 + 0.5 * diff) * glow + u_c1 * 0.015;
    col = mix(col, planet, 1.0 - smoothstep(1.0 - pxR * 2.0, 1.0 + pxR * 2.0, d2));
  }

  // The near half of the rings, in front of everything.
  if (rz >= 0.0) col = mix(col, ringCol, ringA);

  vec2 q = fc / u_res - 0.5;
  col *= 1.0 - dot(q, q) * 0.5;
  gl_FragColor = vec4(kxFinish(col), 1.0);
}
`);
