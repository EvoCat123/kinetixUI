import { withPrelude } from "./prelude";

/**
 * Liquid Chrome: a domain-warped heightfield shaded as polished metal. The value noise carries its own analytic
 * derivatives through every octave and through the warp (chain rule), so surface normals are exact rather than
 * finite-difference guesses. The pointer dents the surface and drags expanding ripples behind it.
 *
 * u_p.x = warp, u_p.y = gloss, u_p.z = scale
 * u_c1 = shadow, u_c2 = body, u_c3 = shine, u_c4 = glint (the softboxes and the key light reflected in the metal)
 */
export const LIQUID_CHROME_FRAG = withPrelude(`
// Value noise: returns (value, d/dx, d/dy).
vec3 lcNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  float a = kxHash(i);
  float b = kxHash(i + vec2(1.0, 0.0));
  float c = kxHash(i + vec2(0.0, 1.0));
  float d = kxHash(i + vec2(1.0, 1.0));
  float k1 = b - a;
  float k2 = c - a;
  float k4 = a - b - c + d;
  return vec3(a + k1 * u.x + k2 * u.y + k4 * u.x * u.y, du * vec2(k1 + k4 * u.y, k2 + k4 * u.x));
}

// FBM that carries its gradient through each octave's rotate-and-scale.
vec3 lcFbm(vec2 p) {
  float v = 0.0;
  vec2 g = vec2(0.0);
  float a = 0.5;
  mat2 m = mat2(1.0, 0.0, 0.0, 1.0);
  for (int i = 0; i < 4; i++) {
    vec3 n = lcNoise(p);
    v += a * n.x;
    g += a * (n.yz * m);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + vec2(3.1, 1.7);
    m = mat2(1.6, 1.2, -1.2, 1.6) * m;
    a *= 0.42;
  }
  return vec3(v, g);
}

// A studio environment: dark floor, bright horizon, soft sky and two overhead softboxes.
vec3 lcEnv(vec3 r, float gloss) {
  float soft = mix(0.38, 0.035, gloss);
  float y = r.y;
  vec3 col = mix(u_bg * 0.6, u_c1, smoothstep(-0.95, -0.1, y));
  col = mix(col, u_c2, smoothstep(-0.05 - soft, 0.05 + soft, y));
  col = mix(col, u_c3 * 0.92, smoothstep(0.18, 0.88, y));
  col += u_c3 * exp(-abs(y - 0.02) / (0.015 + soft * 0.4)) * 0.5;
  float s1 = 1.0 - smoothstep(0.05, 0.05 + soft, abs(r.x + 0.45));
  float s2 = 1.0 - smoothstep(0.03, 0.03 + soft, abs(r.x - 0.35 + r.y * 0.2));
  col += u_c4 * (s1 * 0.6 + s2 * 0.45) * smoothstep(0.05, 0.4, y);
  return col;
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  float aspect = u_res.x / u_res.y;
  vec2 s = (fc - 0.5 * u_res) / u_res.y;
  float warp = u_p.x;
  float gloss = clamp(u_p.y, 0.0, 1.0);
  float scale = max(u_p.z, 0.1);
  float t = u_time;

  // Domain warp q(p), with its Jacobian rows qx = dq.x/dp and qy = dq.y/dp.
  vec2 p = s * scale;
  vec3 w1 = lcFbm(p * 0.8 + vec2(0.0, t * 0.16));
  vec3 w2 = lcFbm(p * 0.8 + vec2(5.2, 1.3) - vec2(t * 0.13, 0.0));
  vec2 q = p + warp * (vec2(w1.x, w2.x) - 0.5) * 2.0;
  vec2 qx = vec2(1.0, 0.0) + warp * 1.6 * w1.yz;
  vec2 qy = vec2(0.0, 1.0) + warp * 1.6 * w2.yz;

  vec3 hq = lcFbm(q * 0.95 + vec2(t * 0.05, -t * 0.04));
  float H = hq.x;
  vec2 gq = hq.yz * 0.95;
  vec2 G = gq.x * qx + gq.y * qy;

  // Pointer: a dent under the cursor plus rings spreading from where it has been.
  float amt = u_mouseAmt;
  float Hs = 0.0;
  vec2 Gs = vec2(0.0);
  vec2 dm = s - (u_mouse - 0.5) * vec2(aspect, 1.0);
  float dent = 0.07 * exp(-dot(dm, dm) * 38.0) * amt;
  Hs -= dent;
  Gs += dent * 76.0 * dm;
  for (int i = 1; i < 12; i++) {
    vec3 tp = u_trail[i];
    float life = 1.0 - tp.z;
    if (life <= 0.0) continue;
    float moved = smoothstep(0.0, 0.025, length(tp.xy - u_trail[i - 1].xy));
    vec2 dv = s - (tp.xy - 0.5) * vec2(aspect, 1.0);
    float r = length(dv) + 1e-4;
    float x = r - (0.03 + tp.z * 0.3);
    float w = 0.035 + tp.z * 0.04;
    float env = exp(-x * x / (w * w)) * life * life * 0.03 * amt * moved;
    float ph = x * 40.0;
    Hs += env * cos(ph);
    Gs += env * ((-2.0 * x / (w * w)) * cos(ph) - 40.0 * sin(ph)) * dv / r;
  }

  // Looking slightly down at the surface, so flat areas mirror the bright upper studio.
  vec3 n = normalize(vec3(-(G * 0.5 + Gs), 1.0));
  vec3 view = normalize(vec3(0.0, 0.42, -1.0));
  vec3 rd = reflect(view, n);
  float ndv = clamp(dot(n, -view), 0.0, 1.0);

  // Metal: tinted Fresnel reflection, a coloured rim and two sharp key highlights.
  vec3 F0 = mix(vec3(0.74), u_c2, 0.25);
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - ndv, 5.0);
  vec3 col = lcEnv(rd, gloss) * F;
  col += u_c3 * pow(1.0 - ndv, 3.0) * 0.55;
  float shin = mix(16.0, 360.0, gloss * gloss);
  vec3 L1 = normalize(vec3(-0.45, 0.65, 0.62));
  vec3 L2 = normalize(vec3(0.6, -0.35, 0.7));
  col += u_c4 * pow(max(dot(rd, L1), 0.0), shin) * (0.4 + 1.2 * gloss);
  col += u_c3 * pow(max(dot(rd, L2), 0.0), shin * 0.6) * (0.25 + 0.5 * gloss);
  col *= 0.6 + 0.4 * smoothstep(0.15, 0.75, H + Hs * 2.0);

  vec2 vq = fc / u_res - 0.5;
  col *= 1.0 - dot(vq, vq) * 0.6;
  gl_FragColor = vec4(kxFinish(col), 1.0);
}
`);
