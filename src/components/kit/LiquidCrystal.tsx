"use client";

/**
 * LiquidCrystal — A glossy black heat-sensitive surface where touches leave rainbow rings that fade.
 * By kinetixUI. Needs only React. It fills its parent, so give the parent a width and a height.
 * https://evocat123.github.io/kinetixUI/components/#heat-touch
 */

import { useEffect, useRef, type CSSProperties } from "react";
import { kitClamp, kitGl, kitLerp, kitMount, kitRgb, kitSmooth, type Kit, type KitApi } from "@/lib/kitRuntime";

/** The colours it draws with. Pass any of them in `colors` to change them. */
export const liquidCrystalColors = {
  /** The glossy lacquer where it is cool. */
  surface: "#020203",
  /** The coolest ring, at the edge of a touch. */
  cool: "#ff1919",
  /** The middle ring; the rings run through the hues between cool, warm and hot. */
  warm: "#19ff4c",
  /** The hottest ring, before the centre sinks dark. */
  hot: "#7e19ff",
  /** The studio light that shines and glints on it. */
  light: "#fff7ed",
};
export type LiquidCrystalColors = typeof liquidCrystalColors;

export interface LiquidCrystalProps {
  /** Change any of its colours; the rest keep their defaults (see liquidCrystalColors). */
  colors?: Partial<LiquidCrystalColors>;
  /** Class name for the wrapper, which fills its parent. */
  className?: string;
  /** Inline styles for the wrapper. */
  style?: CSSProperties;
}

export function LiquidCrystal({ colors, className, style }: LiquidCrystalProps) {
  const ref = useRef<HTMLDivElement>(null);
  // As a string, so a new object with the same colours doesn't start it over.
  const palette = JSON.stringify({ ...liquidCrystalColors, ...colors });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const c = JSON.parse(palette) as LiquidCrystalColors;
    return kitMount(el, (kit) => liquidCrystal(kit, c));
  }, [palette]);
  return (
    <div
      ref={ref}
      className={className}
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        touchAction: "none",
        userSelect: "none",
        WebkitUserSelect: "none",
        ...style,
      }}
    />
  );
}

/* A WebGL heat simulation (diffuse and cool) in ping-pong textures. Heat is packed into 16 bits across the
   R and G channels, so it runs on plain WebGL1 without float textures. */

const HI = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;
const PACK = `
float dec(vec4 c){ return (floor(c.r*255.0+0.5)*256.0 + floor(c.g*255.0+0.5))/65535.0; }
vec4 enc(float v){ v = clamp(v,0.0,1.0); float x = floor(v*65535.0+0.5); float hi = floor(x/256.0); float lo = x - hi*256.0; return vec4(hi/255.0, lo/255.0, 0.0, 1.0); }
`;
// Sampling helpers in sim-pixel space (pixel centres at +0.5).
const SAMPLE = `
uniform sampler2D uS;
uniform vec2 uRes;
float T(vec2 p){ p = clamp(p, vec2(0.5), uRes - 0.5); return dec(texture2D(uS, p / uRes)); }
float B(vec2 p){
  p -= 0.5; vec2 i = floor(p); vec2 f = p - i; i += 0.5;
  float a = T(i), b = T(i + vec2(1.0, 0.0)), c = T(i + vec2(0.0, 1.0)), d = T(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`;

const STEP =
  HI +
  PACK +
  SAMPLE +
  `
varying vec2 vUv;
uniform float uDiff, uCool, uCoolC;
uniform int uCount;
uniform vec4 uCap[8];
uniform vec2 uCapP[8];
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0); return length(pa - ba * h); }
void main(){
  vec2 p = gl_FragCoord.xy;
  float c = B(p);
  float avg = 0.25 * (B(p + vec2(1.0, 0.0)) + B(p - vec2(1.0, 0.0)) + B(p + vec2(0.0, 1.0)) + B(p - vec2(0.0, 1.0)));
  float v = mix(c, avg, uDiff);
  v -= v * uCool + uCoolC;
  for (int i = 0; i < 8; i++) {
    if (i >= uCount) break;
    vec4 cp = uCap[i]; vec2 pr = uCapP[i];
    float d = seg(p, cp.xy, cp.zw);
    v += pr.y * exp(-d * d / (pr.x * pr.x)) * (1.0 - v);
  }
  gl_FragColor = enc(max(v, 0.0));
}`;

const CRYSTAL =
  HI +
  PACK +
  SAMPLE +
  `
varying vec2 vUv;
uniform vec2 uView;
uniform vec2 uLight;
uniform float uLightOn, uTime;
uniform vec3 uSurface, uLightCol;
// the ring colours as hue, saturation and value: cool, warm, hot
uniform vec3 uRingH, uRingS, uRingV;
vec3 hsv(float h, float s, float v){ vec3 k = clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); return v * mix(vec3(1.0), k, s); }
void main(){
  vec2 sp = vUv * uRes;
  float h = B(sp);
  float hx = B(sp + vec2(1.0, 0.0)) - B(sp - vec2(1.0, 0.0));
  float hy = B(sp + vec2(0.0, 1.0)) - B(sp - vec2(0.0, 1.0));
  vec3 n = normalize(vec3(-hx * 2.2, -hy * 2.2, 1.0));
  float aspect = uView.x / uView.y;
  vec2 a = vec2(aspect, 1.0);

  // glossy lacquer with a studio softbox reflection
  vec3 col = uSurface;
  float diag = (vUv.x * aspect * 0.55 - vUv.y) + 0.30 + (uLight.x - 0.5) * 0.18 + n.x * 0.35;
  float band = smoothstep(0.22, 0.0, abs(diag)) * 0.8 + smoothstep(0.5, 0.0, abs(diag)) * 0.2;
  col += uLightCol * 0.047 * band;
  col += uLightCol * 0.021 * smoothstep(0.4, 1.0, vUv.y);

  // thermochromic liquid crystal: dark when cool, bands of colour as it warms
  float on = smoothstep(0.03, 0.07, h);
  float x = clamp((h - 0.04) / 0.62, 0.0, 1.0);
  // Real sheets show distinct colour rings, not one smooth gradient: step the hue into bands with crisp edges.
  float NB = 7.0;
  float fb = fract(x * NB);
  float xs = (floor(x * NB) + smoothstep(0.4, 0.6, fb)) / NB;
  float irid = 0.03 * sin(dot((vUv - uLight) * a, vec2(7.0, 5.0)) + uTime * 0.4) + n.x * 0.05;
  // cool to warm to hot through the hues between (by default red, orange, yellow, green, teal, blue, violet)
  float k = xs * 2.0;
  vec3 w = k < 1.0 ? vec3(1.0 - k, k, 0.0) : vec3(0.0, 2.0 - k, k - 1.0);
  float hue = dot(w, uRingH) + irid;
  vec3 tlc = hsv(hue, dot(w, uRingS), dot(w, uRingV));
  tlc *= mix(0.55, 1.0, smoothstep(0.0, 0.14, x));          // the coolest ring is dim (a bronze-red by default)
  tlc *= mix(1.0, 0.22, smoothstep(0.72, 1.0, x));          // the hottest spots sink nearly to black
  tlc += uLightCol * (1.0 - smoothstep(0.0, 0.05, abs(fb - 0.5))) * 0.22 * on * (1.0 - x); // thin bright seam between rings
  tlc *= 0.78 + 0.22 * band;
  col = mix(col, tlc * 0.85, on * 0.95);

  // light from the pointer, a little above the surface
  vec3 L = normalize(vec3((uLight - vUv) * a, 0.42));
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  float spec = pow(max(dot(n, H), 0.0), 70.0);
  float glint = pow(max(dot(n, H), 0.0), 600.0);
  col *= 0.86 + 0.22 * max(dot(n, L), 0.0);
  col += uLightCol * (spec * 0.32 + glint * 0.5) * uLightOn;

  vec2 vq = vUv - 0.5;
  col *= 1.0 - 0.5 * dot(vq, vq);
  col += (hash(gl_FragCoord.xy) - 0.5) * 0.008;
  gl_FragColor = vec4(col, 1.0);
}`;

/** A capsule of heat: [ax, ay, bx, by, radius]. */
type Capsule = [number, number, number, number, number];

// A right hand pressed flat, as capsules in hand units (y up).
const HAND: Capsule[] = [
  [0, -0.5, 0, 0.02, 0.4],
  [-0.3, 0.36, -0.4, 1.22, 0.13],
  [-0.04, 0.44, -0.06, 1.38, 0.135],
  [0.21, 0.4, 0.3, 1.24, 0.13],
  [0.42, 0.24, 0.63, 0.9, 0.115],
  [-0.4, -0.22, -0.94, 0.34, 0.15],
];

/** CSS pixels per simulation cell. */
const SCALE = 2.4;
const P = { steps: 2, diff: 0.3, cool: 0.0016, coolC: 0.000025, hover: 0, down: 0.16, r0: 8.5, r1: 18, grow: 1.6 };

/** A colour's hue, saturation and value, each 0..1. */
function lcHsv(hex: string): [number, number, number] {
  const [r, g, b] = kitRgb(hex);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  let h = 0;
  if (d > 0) {
    if (max === r) h = ((g - b) / d + 6) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
  }
  return [h / 6, max > 0 ? d / max : 0, max / 255];
}

function liquidCrystal(kit: Kit, c: LiquidCrystalColors): KitApi {
  const view = kit.canvasGL();
  const gl = view.gl;
  const ptr = kit.pointer();

  const step = kit.quad(gl, STEP);
  const show = kit.quad(gl, CRYSTAL);

  // The rings run from cool to warm to hot through the hues between, the short way round each time.
  const ring = [c.cool, c.warm, c.hot].map(lcHsv);
  // A grey has no hue of its own: it borrows one, so the rings don't swing through other colours on the way.
  const hued = ring.find((s) => s[1] > 0.04);
  ring.forEach((s) => {
    if (s[1] <= 0.04 && hued) s[0] = hued[0];
  });
  for (let i = 1; i < 3; i++) ring[i][0] = ring[i - 1][0] + ((((ring[i][0] - ring[i - 1][0]) % 1) + 1.5) % 1) - 0.5;
  const surface = kitGl(c.surface);
  const shine = kitGl(c.light);

  let simW = 0;
  let simH = 0;
  let tex: WebGLTexture[] = [];
  let fbs: WebGLFramebuffer[] = [];
  let cur = 0;
  let seedLeft = 0;
  let seedCaps: Capsule[] = [];
  let prev: [number, number] | null = null;
  let holdT = 0;
  const light = { x: 0.6, y: 0.6, on: 0 };

  function freeSim() {
    tex.forEach((t) => gl.deleteTexture(t));
    fbs.forEach((f) => gl.deleteFramebuffer(f));
    tex = [];
    fbs = [];
  }

  function makeSim() {
    const w = Math.max(32, Math.round(view.w / SCALE));
    const h = Math.max(32, Math.round(view.h / SCALE));
    if (w === simW && h === simH) return;
    freeSim();
    simW = w;
    simH = h;
    for (let i = 0; i < 2; i++) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      tex.push(t);
      fbs.push(f);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    seed();
  }

  function seed() {
    // a handprint someone just left, which fades so the surface shows what it does
    const s = simH * 0.2;
    const cx = simW * 0.5;
    const cy = simH * 0.5;
    const ang = -0.2;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const tr = (x: number, y: number): [number, number] => [cx + (x * ca - y * sa) * s, cy + (x * sa + y * ca) * s];
    seedCaps = HAND.map(([ax, ay, bx, by, r]) => [...tr(ax, ay), ...tr(bx, by), r * s]);
    seedLeft = 20;
  }

  const toSim = (x: number, y: number): [number, number] => [(x / view.w) * simW, (1 - y / view.h) * simH];

  const capArr = new Float32Array(32);
  const capPArr = new Float32Array(16);

  function simulate(dt: number) {
    const active = ptr.inside && (ptr.down || P.hover > 0);
    if (ptr.down) holdT += dt;
    else holdT = Math.max(0, holdT - dt * 3);
    let cs: [number, number] | null = null;
    if (active) cs = toSim(ptr.x, ptr.y);
    const from = prev ?? cs;
    const grow = kitClamp(holdT / P.grow);
    const radius = (ptr.down ? kitLerp(P.r0, P.r1, Math.pow(grow, 1.4)) : P.r0) * (simH / 153);
    const amount = ptr.down ? P.down * (0.7 + 0.5 * grow) : P.hover;

    gl.viewport(0, 0, simW, simH);
    for (let k = 0; k < P.steps; k++) {
      let n = 0;
      if (cs && from && amount > 0) {
        const a0 = k / P.steps;
        const a1 = (k + 1) / P.steps;
        capArr.set(
          [kitLerp(from[0], cs[0], a0), kitLerp(from[1], cs[1], a0), kitLerp(from[0], cs[0], a1), kitLerp(from[1], cs[1], a1)],
          0
        );
        capPArr.set([radius, amount], 0);
        n = 1;
      }
      if (seedLeft > 0) {
        for (const c of seedCaps) {
          if (n >= 8) break;
          capArr.set(c.slice(0, 4), n * 4);
          capPArr.set([c[4], 0.085], n * 2);
          n++;
        }
        seedLeft--;
      }
      const src = cur;
      const dst = 1 - cur;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbs[dst]);
      gl.useProgram(step.program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex[src]);
      gl.uniform1i(step.u("uS"), 0);
      gl.uniform2f(step.u("uRes"), simW, simH);
      gl.uniform1f(step.u("uDiff"), P.diff);
      gl.uniform1f(step.u("uCool"), P.cool);
      gl.uniform1f(step.u("uCoolC"), P.coolC);
      gl.uniform1i(step.u("uCount"), n);
      gl.uniform4fv(step.u("uCap[0]"), capArr);
      gl.uniform2fv(step.u("uCapP[0]"), capPArr);
      step.draw();
      cur = dst;
    }
    prev = cs;
  }

  function render(t: number) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, view.canvas.width, view.canvas.height);
    gl.useProgram(show.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex[cur]);
    gl.uniform1i(show.u("uS"), 0);
    gl.uniform2f(show.u("uRes"), simW, simH);
    gl.uniform2f(show.u("uView"), view.w, view.h);
    gl.uniform1f(show.u("uTime"), t);
    gl.uniform2f(show.u("uLight"), light.x, light.y);
    gl.uniform1f(show.u("uLightOn"), light.on);
    gl.uniform3f(show.u("uSurface"), ...surface);
    gl.uniform3f(show.u("uLightCol"), ...shine);
    gl.uniform3f(show.u("uRingH"), ring[0][0], ring[1][0], ring[2][0]);
    gl.uniform3f(show.u("uRingS"), ring[0][1], ring[1][1], ring[2][1]);
    gl.uniform3f(show.u("uRingV"), ring[0][2], ring[1][2], ring[2][2]);
    show.draw();
  }

  view.onResize(() => makeSim());

  return {
    frame(t, dt) {
      makeSim();
      // the light follows the pointer, and drifts slowly on its own when the pointer is away
      const tx = ptr.inside ? ptr.x / view.w : 0.5 + 0.28 * Math.sin(t * 0.31);
      const ty = ptr.inside ? 1 - ptr.y / view.h : 0.62 + 0.16 * Math.sin(t * 0.23 + 1.3);
      light.x = kitSmooth(light.x, tx, 9, dt);
      light.y = kitSmooth(light.y, ty, 9, dt);
      light.on = kitSmooth(light.on, ptr.inside ? 1 : 0.55, 4, dt);
      simulate(dt);
      render(t);
    },
    destroy() {
      freeSim();
    },
  };
}

export default LiquidCrystal;
