import { withPrelude } from "../prelude";

/**
 * Jellyfish Deep (homepage only): glowing jellyfish swimming through the deep sea in three depths, each wandering its
 * own looping path in any direction, bell first. They swim in bursts, a push each time the bell contracts and flares
 * at the rim, then a glide, trailing waving tentacles and frilled arms. Light falls in
 * shifting rays from the surface far above, and marine snow drifts down through it all. The pointer glows like a
 * lure in the dark.
 *
 * u_p.x = jellyfish (how many of the nine swim), u_p.y = pulse, u_p.z = glow
 * u_c1 = water, u_c2 = bells, u_c3 = bright rims and glow, u_c4 = light rays and the lure
 */
export const JELLYFISH_DEEP_FRAG = withPrelude(`
mat2 jfRot(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, s, -s, c);
}

float jfNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = kxHash(i);
  float b = kxHash(i + vec2(1.0, 0.0));
  float c = kxHash(i + vec2(0.0, 1.0));
  float d = kxHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

// The light of one jellyfish, in its own frame: q in body sizes, bell pointing up (+y), the way it swims.
vec3 jfJelly(vec2 q, float t, float ph, float r, float pulse, float aa, vec3 tint, float glow) {
  // The bell: a dome that narrows and lengthens as it beats, scalloped and flared at the rim.
  float bw = 1.0 - 0.2 * pulse;
  float bh = 0.78 + 0.14 * pulse;
  float rimY = -0.05 * abs(sin(q.x * 10.0 / bw)) - 0.12 * pulse * smoothstep(0.3, 1.0, abs(q.x / bw));
  float dome = (length(vec2(q.x / bw, max(q.y, 0.0) / bh)) - 1.0) * bh;
  float db = max(dome, rimY - q.y);
  float bell = 1.0 - smoothstep(-aa, aa, db);
  float rim = smoothstep(-0.32, 0.0, db);
  float shade = 0.28 + 0.72 * rim;
  vec3 bellCol = mix(tint, u_c3, rim * 0.75 + 0.2 * clamp(q.y / bh, 0.0, 1.0));
  // A glowing four-leaf ring inside the bell.
  vec2 cq = q - vec2(0.0, 0.3 * bh);
  float lobes = 0.5 + 0.5 * cos(4.0 * atan(cq.x, cq.y) + t * 0.2);
  float ring = exp(-pow((length(cq) - 0.22 - 0.1 * lobes) * 9.0, 2.0));
  vec3 light = (bellCol * shade + u_c3 * ring * 0.55) * bell * 0.85;

  // Tentacles: thin threads trailing behind the rim, waving more the further back they go.
  float yy = -q.y + rimY;
  if (yy > 0.0) {
    float tent = 0.0;
    for (int i = 0; i < 7; i++) {
      float fi = float(i);
      float x0 = (fi / 6.0 - 0.5) * 1.55 * bw;
      float wav = sin(yy * 2.6 - t * 1.8 + fi * 1.9 + ph) * 0.14 * yy;
      float len = 1.6 + kxHash(vec2(fi, r * 9.0)) * 1.2;
      float dx = abs(q.x - x0 * (1.0 - 0.12 * yy) - wav);
      float wdt = 0.018 + aa * 0.8;
      tent += (1.0 - smoothstep(wdt * 0.4, wdt, dx)) * smoothstep(len, 0.2, yy);
    }
    // Two frilled oral arms down the middle.
    float arms = 0.0;
    for (int j = 0; j < 2; j++) {
      float side = float(j) * 2.0 - 1.0;
      float ax = side * 0.09 + sin(yy * 2.1 - t * 1.2 + ph + side) * 0.12 * yy;
      float aw = 0.08 * (0.65 + 0.35 * sin(yy * 22.0 - t * 2.0)) * smoothstep(1.7, 0.0, yy) + aa;
      arms += 1.0 - smoothstep(aw * 0.5, aw, abs(q.x - ax));
    }
    light += mix(tint, u_c3, 0.35) * min(tent, 1.0) * 0.5 + mix(tint, u_c3, 0.6) * min(arms, 1.0) * 0.55;
  }

  // A soft glow around the whole animal, which brightens as it beats.
  float halo = exp(-length(q - vec2(0.0, 0.25)) * 1.4);
  light += mix(tint, u_c3, 0.3) * halo * (0.16 + 0.16 * pulse) * glow;
  return light;
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  float aspect = u_res.x / u_res.y;
  vec2 s = (fc - 0.5 * u_res) / u_res.y;
  float t = u_time;
  float density = clamp(u_p.x, 0.0, 1.0);
  float pulseAmt = u_p.y;
  float glow = u_p.z;
  vec2 m = (u_mouse - 0.5) * vec2(aspect, 1.0);

  // Water, lighter toward the surface.
  vec3 col = mix(u_bg, u_c1 * 0.6, smoothstep(-0.55, 0.65, s.y));

  // Rays from the surface, slowly shifting.
  vec2 src = vec2(0.2 * aspect, 1.1);
  float ang = atan(s.x - src.x, src.y - s.y);
  float rays = jfNoise(vec2(ang * 9.0, t * 0.12)) * jfNoise(vec2(ang * 23.0 + 4.0, t * 0.2 + 3.0));
  rays = pow(rays, 1.4) * smoothstep(-0.5, 0.5, s.y);
  col += u_c4 * rays * 0.28 * glow;
  // The shimmer of the surface far above.
  float shim = jfNoise(vec2(s.x * 9.0 + t * 0.3, s.y * 3.0 - t * 0.2)) * jfNoise(vec2(s.x * 13.0 - t * 0.25, s.y * 5.0));
  col += u_c4 * shim * smoothstep(0.25, 0.55, s.y) * 0.18 * glow;

  // Marine snow, falling slowly in two depths.
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    float cells = 30.0 - fi * 14.0;
    vec2 sp = s + vec2(sin(t * 0.1 + fi) * 0.03, t * (0.008 + fi * 0.008));
    vec2 sg = sp * cells + fi * 9.1;
    vec2 sid = floor(sg);
    vec2 sf = fract(sg) - 0.5;
    if (kxHash(sid + 3.1) < 0.3) {
      vec2 so = (vec2(kxHash(sid + 1.7), kxHash(sid + 5.3)) - 0.5) * 0.6;
      float sd = length(sf - so);
      col += mix(u_c4, u_c3, 0.5) * exp(-sd * sd * (220.0 - fi * 120.0)) * (0.12 + fi * 0.08);
    }
  }

  // The lure: the pointer glows softly.
  vec2 dm = s - m;
  float lure = exp(-dot(dm, dm) * 40.0) * u_mouseAmt;
  col += u_c4 * lure * 0.22 + u_c3 * exp(-dot(dm, dm) * 900.0) * u_mouseAmt * 0.35;

  // A gentle current sways everything near the lure.
  vec2 js = s - dm * exp(-dot(dm, dm) * 10.0) * 0.12 * u_mouseAmt;

  // Nine jellyfish, three far, three mid, three near, each wandering its own looping path across the water in any
  // direction, bell first. They swim in bursts: a push each time the bell contracts, then a glide.
  vec2 range = vec2(0.62 * aspect, 0.42);
  for (int i = 0; i < 9; i++) {
    float fi = float(i);
    if (kxHash(vec2(fi, 4.2)) > density + 0.45) continue;
    float k = fi < 3.0 ? 0.15 : (fi < 6.0 ? 0.55 : 1.0);
    float size = mix(0.045, 0.12, k);
    float ph = kxHash(vec2(fi, 1.7)) * 40.0;
    vec3 fr = vec3(kxHash(vec2(fi, 5.1)), kxHash(vec2(fi, 6.3)), kxHash(vec2(fi, 7.7)));
    float freq = 1.0 + fr.z * 0.6;
    float beat = t * freq + ph;
    float pulse = pow(0.5 + 0.5 * sin(beat), 3.0) * pulseAmt;
    // The clock along its path runs fast while the bell contracts and slow while it glides.
    float tau = (beat - 0.75 * cos(beat) * min(pulseAmt, 1.0)) / freq * mix(0.7, 1.15, k);
    float a1 = 0.05 + fr.x * 0.05;
    float a2 = 0.06 + fr.y * 0.05;
    float a3 = 0.14 + fr.z * 0.07;
    vec2 P = vec2(sin(tau * a1 + ph) * 0.75 + sin(tau * a3 + ph * 1.3) * 0.25,
                  sin(tau * a2 + ph * 0.7) * 0.8 + sin(tau * a3 * 1.3 + ph) * 0.2) * range;
    vec2 V = vec2(cos(tau * a1 + ph) * a1 * 0.75 + cos(tau * a3 + ph * 1.3) * a3 * 0.25,
                  cos(tau * a2 + ph * 0.7) * a2 * 0.8 + cos(tau * a3 * 1.3 + ph) * a3 * 0.26) * range;
    // Every other one runs its path mirrored, so they don't all head the same way.
    float flip = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0;
    P.x *= flip;
    V.x *= flip;
    vec2 d = js - P;
    if (dot(d, d) > size * size * 16.0) continue;
    float ang = atan(V.x, V.y) + sin(t * 0.5 + ph) * 0.08;
    vec2 q = jfRot(ang) * d / size;
    float aa = mix(2.4, 1.0, k) / (u_res.y * size);
    vec3 tint = mix(u_c2, u_c4, smoothstep(0.55, 0.95, fr.y) * 0.8);
    // Far ones are fainter and bluer, lost in the water.
    vec3 fade = mix(mix(vec3(1.0), u_c4, 0.5), vec3(1.0), k) * mix(0.4, 1.0, k);
    col += jfJelly(q, t, ph, fr.x, pulse, aa, tint, glow) * fade;
  }

  vec2 q = fc / u_res - 0.5;
  col *= 1.0 - dot(q, q) * 0.6;
  gl_FragColor = vec4(kxFinish(col), 1.0);
}
`);
