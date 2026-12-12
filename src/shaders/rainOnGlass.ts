import { withPrelude } from "./prelude";

/**
 * Rain on Glass: the side window of a car on a rainy drive through the mountains. Outside, misty ranges slide past
 * slowly, forested hills faster and roadside pines rush by in a blur, under an overcast sky with the sun glowing
 * through it. The camera is focused on the glass, so the view is soft, while the rain is sharp: beads form and dry,
 * and the wind of the drive pushes drops back along the window in jerks, each trailing a wet line of beads. Every drop
 * is a little lens that shows the landscape behind it in focus and upside down. The pointer wipes the glass clear.
 *
 * u_p.x = rain, u_p.y = blur, u_p.z = drop size
 * u_c1 = hills, u_c2 = mist, u_c3 = light
 */
export const RAIN_ON_GLASS_FRAG = withPrelude(`
float rgNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = kxHash(i);
  float b = kxHash(i + vec2(1.0, 0.0));
  float c = kxHash(i + vec2(0.0, 1.0));
  float d = kxHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float rgFbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * rgNoise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

float rgRidge(float x) {
  float h = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    float n = rgNoise(vec2(x, 0.5));
    h += a * (1.0 - abs(n * 2.0 - 1.0));
    x *= 2.1;
    a *= 0.45;
  }
  return h;
}

// The landscape outside at screen point p. b is how soft its edges are: the depth of field.
vec3 rgScene(vec2 p, float b, float t) {
  float aspect = u_res.x / u_res.y;
  vec3 haze = mix(u_c2, u_c3, 0.55);
  vec3 col = mix(haze, mix(u_bg, u_c1, 0.4), smoothstep(-0.02, 0.55, p.y));
  vec2 sun = vec2(0.28 * aspect, 0.2);
  float sd = length(p - sun);
  col += u_c3 * (exp(-sd * 3.2) * 0.32 + exp(-sd * 10.0) * 0.25);
  // Heavy clouds, lit underneath from the sun's side.
  float cl = rgFbm(vec2(p.x * 1.1 + t * 0.006, p.y * 3.2 + 1.0));
  vec3 cloud = mix(mix(u_bg, u_c1, 0.3) * 0.9, haze, exp(-sd * 1.5) * 0.7);
  col = mix(col, cloud, smoothstep(0.45, 0.75, cl) * smoothstep(0.02, 0.3, p.y) * 0.75);

  // Far mountains, sliding past slowly.
  float x1 = p.x + t * 0.012;
  float h1 = -0.02 + 0.5 * (rgRidge(x1 * 0.9 + 4.0) - 0.3);
  float slope = rgRidge(x1 * 0.9 + 4.03) - rgRidge(x1 * 0.9 + 3.97);
  vec3 c1 = mix(haze, mix(u_bg, u_c1, 0.4), 0.8);
  // Sunlit faces and snow on the tops.
  c1 = mix(c1, mix(haze, u_c3, 0.5), clamp(-slope * 8.0, 0.0, 1.0) * 0.35);
  c1 = mix(c1, mix(u_c3, haze, 0.3), smoothstep(h1 - 0.045, h1 - 0.015, p.y) * smoothstep(0.08, 0.2, h1) * 0.6);
  c1 = mix(c1, haze, smoothstep(h1 - 0.08, h1 - 0.3, p.y) * 0.4);
  col = mix(col, c1, smoothstep(b, -b, p.y - h1));
  // Mist at their feet.
  float mist1 = rgFbm(vec2(p.x * 1.6 + t * 0.03, p.y * 6.0));
  col = mix(col, haze, exp(-pow((p.y + 0.03) / 0.07, 2.0)) * (0.3 + 0.45 * mist1));

  // Forested hills, faster.
  float x2 = p.x + t * 0.06;
  float tx = x2 * 38.0;
  float tri = abs(fract(tx) - 0.5) * 2.0;
  float h2 = -0.1 + 0.05 * (rgNoise(vec2(x2 * 2.0, 3.0)) - 0.5) * 2.0 + (1.0 - tri) * (0.012 + 0.02 * kxHash(vec2(floor(tx), 1.0)));
  vec3 c2 = mix(mix(u_bg, u_c1, 0.3) * 0.75, haze, 0.25);
  col = mix(col, c2, smoothstep(b * 1.3, -b * 1.3, p.y - h2));
  float mist2 = rgFbm(vec2(p.x * 2.2 + t * 0.08, p.y * 8.0 + 4.0));
  col = mix(col, haze * 0.92, exp(-pow((p.y + 0.15) / 0.05, 2.0)) * (0.3 + 0.5 * mist2));

  // Roadside pines rushing by, smeared by the speed, on a dark bank.
  float x3 = p.x + t * 0.5;
  float cell = 0.32;
  float id = floor(x3 / cell);
  float fx = (fract(x3 / cell) - 0.5) * cell;
  float bank = -0.27 + 0.02 * sin(x3 * 3.0);
  float mb = b * 2.0 + 0.05;
  vec3 c3 = mix(u_bg, u_c1, 0.12) * 0.45;
  float near = smoothstep(mb * 0.5, -mb * 0.5, p.y - bank);
  for (int j = -1; j <= 1; j++) {
    float jd = id + float(j);
    float hj = kxHash(vec2(jd, 7.0));
    if (hj < 0.72) continue;
    float cx = (float(j) + (kxHash(vec2(jd, 9.0)) - 0.5) * 0.5) * cell;
    float H = 0.3 + 0.45 * hj;
    float rel = clamp((p.y - bank) / H, 0.0, 1.0);
    float hw = (1.0 - rel) * H * 0.17 + 0.006;
    float tree = smoothstep(hw + mb, hw - mb, abs(fx - cx)) * step(bank - 0.05, p.y) * smoothstep(H + mb, H - mb, p.y - bank);
    near = max(near, tree);
  }
  col = mix(col, c3, near * 0.9);
  return col;
}

// Adds one round drop: dv is the pixel's offset from its centre, r its radius, a how much of the pixel it covers.
void rgAdd(vec2 dv, float r, float a, inout vec2 off, inout float mask, inout float rim, inout float spec) {
  vec2 n = dv / max(r, 1e-4);
  off -= dv * 2.6 * a;
  mask = max(mask, a);
  rim = max(rim, smoothstep(0.5, 1.0, length(n)) * a);
  spec = max(spec, smoothstep(0.4, 0.0, length(n - vec2(-0.3, 0.4))) * a);
}

// off: how far the glass bends the view; mask: how much of the pixel is water; rim and spec: each drop's dark edge
// and bright highlight.
void rgDrops(vec2 s, float t, float amount, float size, out vec2 off, out float mask, out float rim, out float spec) {
  off = vec2(0.0);
  mask = 0.0;
  rim = 0.0;
  spec = 0.0;
  float px = 1.0 / u_res.y;

  // Beads that form, sit and dry.
  for (int L = 0; L < 2; L++) {
    float fL = float(L);
    float cells = mix(30.0, 15.0, fL) / size;
    vec2 g = s * cells + fL * 7.3;
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    float h = kxHash(id + fL * 11.0);
    if (h < amount * 0.6) {
      vec2 o = (vec2(kxHash(id + 2.1), kxHash(id + 5.9)) - 0.5) * 0.5;
      float ph = fract(t * 0.05 * (0.5 + h) + kxHash(id + 8.8));
      float life = smoothstep(0.0, 0.08, ph) * (1.0 - smoothstep(0.85, 1.0, ph));
      float r = (0.1 + 0.22 * kxHash(id + 4.4)) / cells * pow(life, 0.4);
      vec2 dv = (f - o) / cells;
      float a = smoothstep(r, r - px * 1.5, length(dv));
      rgAdd(dv, r, a, off, mask, rim, spec);
    }
  }

  // Drops the wind pushes back along the glass: left and a little down, in jerks, trailing beads.
  vec2 dir = normalize(vec2(-1.0, -0.28));
  vec2 perp = vec2(-dir.y, dir.x);
  float u = dot(s, dir);
  float v = dot(s, perp);
  for (int L = 0; L < 2; L++) {
    float fL = float(L);
    float laneH = (0.075 + 0.035 * fL) * size;
    float lv = v / laneH + fL * 0.5;
    float lane = floor(lv);
    float fv = fract(lv) - 0.5;
    float hl = kxHash(vec2(lane, fL * 5.0 + 1.0));
    if (hl > amount) continue;
    float vel = 0.6 + 1.2 * kxHash(vec2(lane, fL + 3.0));
    float tau = t * vel + hl * 10.0;
    float pos = floor(tau) + smoothstep(0.0, 0.4, fract(tau));
    float u0 = mod(pos * 0.22 + hl * 7.0, 3.2) - 1.6;
    float wob = 0.14 * sin(u * 8.0 + hl * 6.0) + 0.06 * sin(u * 21.0 + hl);
    float r = laneH * (0.16 + 0.08 * kxHash(vec2(lane, fL + 7.0)));
    vec2 dl = vec2(u - u0, (fv - wob) * laneH);
    vec2 dvs = dir * dl.x + perp * dl.y;
    float a = smoothstep(r, r - px * 1.5, length(dl * vec2(0.72, 1.0)));
    rgAdd(dvs, r, a, off, mask, rim, spec);

    // The wet trail behind it, thinning out, with beads left along it.
    float behind = u0 - u;
    float trailLen = 0.45;
    if (behind > 0.0 && behind < trailLen) {
      float k = 1.0 - behind / trailLen;
      float w = r * 0.22 * k;
      float ta = smoothstep(w + px, w - px, abs(dl.y));
      mask = max(mask, ta * 0.5 * k);
      off -= perp * dl.y * 2.0 * ta;
      float sp = 0.05;
      float bi = floor(behind / sp);
      float hb = kxHash(vec2(bi, lane + fL * 17.0));
      if (hb > 0.35) {
        vec2 db = vec2((fract(behind / sp) - 0.5) * sp, dl.y);
        float rb = r * (0.25 + 0.3 * hb) * k;
        vec2 dbs = dir * db.x + perp * db.y;
        rgAdd(dbs, rb, smoothstep(rb, rb - px * 1.5, length(db)), off, mask, rim, spec);
      }
    }
  }
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  float aspect = u_res.x / u_res.y;
  vec2 s = (fc - 0.5 * u_res) / u_res.y;
  float t = u_time;
  float amount = clamp(u_p.x, 0.0, 1.0);
  float blur = clamp(u_p.y, 0.0, 1.0);
  float size = max(u_p.z, 0.3);

  // Where the pointer has wiped the glass: clearer, sharper, and without drops for a while.
  float wipe = 0.0;
  for (int i = 0; i < 12; i++) {
    vec2 tp = (u_trail[i].xy - 0.5) * vec2(aspect, 1.0);
    float d = length(s - tp);
    wipe = max(wipe, exp(-d * d / 0.006) * (1.0 - u_trail[i].z));
  }
  wipe *= clamp(u_mouseAmt, 0.0, 1.0);

  float b = mix(0.002, 0.04, blur) * (1.0 - 0.8 * wipe);
  vec3 col = rgScene(s, b, t);

  vec2 off;
  float mask;
  float rim;
  float spec;
  rgDrops(s, t, amount, size, off, mask, rim, spec);
  float keep = 1.0 - wipe;
  mask *= keep;
  if (mask > 0.001) {
    vec3 refr = rgScene(s + off * keep, 0.003, t) * 1.08;
    col = mix(col, refr, mask);
    col *= 1.0 - rim * 0.32 * keep;
    col += mix(u_c2, u_c3, 0.7) * spec * 0.55 * keep;
  }

  // A film of moisture on the glass, thicker toward the bottom, and the door's dark sill below.
  float film = (0.05 + 0.1 * smoothstep(0.0, -0.5, s.y)) * amount * keep;
  col = mix(col, mix(u_c2, u_c3, 0.5) * 0.7, film);
  float sill = smoothstep(-0.44, -0.445, s.y + 0.004 * sin(s.x * 2.0));
  vec3 door = mix(u_bg, u_c1, 0.08) * 0.35;
  door += mix(u_c2, u_c3, 0.6) * 0.18 * exp(-abs(s.y + 0.445) * 300.0);
  col = mix(col, door, sill);

  vec2 q = fc / u_res - 0.5;
  col *= 1.0 - dot(q, q) * 0.75;
  gl_FragColor = vec4(kxFinish(col), 1.0);
}
`);
