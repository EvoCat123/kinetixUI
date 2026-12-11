import { withPrelude } from "./prelude";

/**
 * Event Horizon: a black hole with a glowing accretion disk. Each pixel's light ray is traced back from the camera
 * and bent by gravity (the Schwarzschild photon equation, a = -1.5 h² r / |r|⁵, with the horizon at radius 1), so the
 * far side of the disk shows above and below the hole and stars smear into a ring around it. The near side of the
 * spinning disk is brighter (Doppler beaming). The pointer orbits the camera.
 *
 * u_p.x = disk size, u_p.y = tilt (camera height), u_p.z = glow
 * u_c1 = outer disk, u_c2 = disk, u_c3 = hot inner edge and photon ring, u_c4 = stars
 */
export const EVENT_HORIZON_FRAG = withPrelude(`
void main() {
  vec2 fc = gl_FragCoord.xy;
  vec2 s = (fc - 0.5 * u_res) / u_res.y;
  float t = u_time;
  float diskOut = mix(5.0, 11.0, clamp(u_p.x, 0.0, 1.0));
  float glow = u_p.z;
  vec2 m = (u_mouse - 0.5) * u_mouseAmt;

  // Camera on a sphere around the hole, looking at it.
  float el = mix(0.03, 0.5, clamp(u_p.y, 0.0, 1.0)) + m.y * 0.5;
  float az = t * 0.06 + m.x * 1.6;
  vec3 ro = 20.0 * vec3(cos(el) * sin(az), sin(el), cos(el) * cos(az));
  vec3 fw = normalize(-ro);
  vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(rt, fw);
  vec3 v = normalize(fw + (s.x * rt + s.y * up) * 0.75);
  vec3 p = ro;
  vec3 hv = cross(p, v);
  float h2 = dot(hv, hv);

  vec3 col = vec3(0.0);
  float alpha = 0.0;
  bool hit = false;
  float minR = 100.0;
  for (int i = 0; i < 96; i++) {
    float r = length(p);
    minR = min(minR, r);
    if (r < 1.0) {
      hit = true;
      break;
    }
    if (r > 45.0) break;
    float dt = clamp(0.12 * r, 0.04, 1.4);
    v += -1.5 * h2 * p / pow(r, 5.0) * dt;
    vec3 q = p;
    p += v * dt;

    // Crossing the disk plane: add the disk's light there, front to back.
    if (q.y * p.y < 0.0 && alpha < 0.99) {
      vec3 x = mix(q, p, q.y / (q.y - p.y));
      float rr = length(x.xz);
      if (rr > 2.4 && rr < diskOut + 1.5) {
        float ang = atan(x.z, x.x);
        float heat = clamp(1.0 - (rr - 2.4) / (diskOut - 2.4), 0.0, 1.0);
        // Inner gas orbits faster (Kepler: angular speed ~ r^-1.5).
        float a2 = ang - t * 4.0 / pow(rr, 1.5);
        float sw = 0.55 + 0.25 * sin(a2 * 3.0 + rr * 2.3) + 0.2 * sin(a2 * 7.0 - rr * 4.1 + sin(a2 * 2.0));
        sw *= 0.75 + 0.25 * sin(rr * 18.0 + sin(a2 * 5.0) * 2.0);
        float beam = 1.0 + 0.8 * dot(vec3(-sin(ang), 0.0, cos(ang)), -normalize(v));
        vec3 c = mix(u_c1, u_c2, smoothstep(0.0, 0.55, heat));
        c = mix(c, u_c3, smoothstep(0.5, 1.0, heat));
        float a = smoothstep(2.4, 3.0, rr) * (1.0 - smoothstep(diskOut, diskOut + 1.5, rr)) * 0.92;
        col += (1.0 - alpha) * a * c * sw * max(0.12, beam) * (0.5 + heat * 1.4);
        alpha += (1.0 - alpha) * a;
      }
    }
  }

  // Rays that escape see the (lensed) starfield; rays that skim the photon sphere glow.
  vec3 bg = vec3(0.0);
  if (!hit) {
    bg = u_bg;
    vec3 dn = normalize(v);
    vec2 sph = vec2(atan(dn.z, dn.x), asin(clamp(dn.y, -1.0, 1.0)));
    float pix = 0.75 / u_res.y;
    for (int k = 0; k < 2; k++) {
      float fk = float(k);
      float N = 40.0 + fk * 50.0;
      vec2 g = sph * N / 3.14159;
      vec2 gi = floor(g);
      vec2 sp = vec2(kxHash(gi + fk * 7.0), kxHash(gi.yx + 3.1)) * 0.8 + 0.1;
      float dpx = length((fract(g) - sp) * 3.14159 / N) / pix;
      float on = step(0.7, kxHash(gi + 11.3 + fk));
      float tw = 0.7 + 0.3 * sin(t * 2.0 + kxHash(gi) * 30.0);
      bg += u_c4 * exp(-dpx * dpx / 1.6) * on * tw * (0.9 - fk * 0.3);
    }
    bg += u_c1 * 0.05 * exp(-abs(dn.y - 0.2 * sin(sph.x)) * 6.0);
    bg += u_c3 * 0.3 * glow * exp(-max(minR - 1.5, 0.0) * 5.0);
  }
  col += (1.0 - alpha) * bg;
  col += u_c2 * glow * 0.06 * exp(-length(s) * 3.0) * (1.0 - alpha);
  col = 1.0 - exp(-col * 1.5);

  vec2 q = fc / u_res - 0.5;
  col *= 1.0 - dot(q, q) * 0.5;
  gl_FragColor = vec4(kxFinish(col), 1.0);
}
`);
