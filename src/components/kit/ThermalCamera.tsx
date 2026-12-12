"use client";

/**
 * ThermalCamera — Pointer heat that spreads and cools, seen through a thermal camera with a live readout.
 * By kinetixUI. Needs only React. It fills its parent, so give the parent a width and a height.
 * https://evocat123.github.io/kinetixUI/components/#heat-touch
 */

import { useEffect, useRef, type CSSProperties } from "react";
import { kitClamp, kitGl, kitHex, kitLerp, kitMix, kitMount, kitRgb, kitShade, type Kit, type KitApi } from "@/lib/kitRuntime";

/** The colours it draws with. Pass any of them in `colors` to change them. */
export const thermalCameraColors = {
  /** The coldest things: the room, with the window and the desk a shade darker. */
  cold: "#170545",
  /** Just warmer than the room. */
  cool: "#540a87",
  /** Heat that is fading, like a handprint cooling. */
  warm: "#ad1275",
  /** Hot spots, like a fresh touch. */
  hot: "#e84021",
  /** The hottest: the coffee and a long press, going nearly white at the very top. */
  hottest: "#ffd638",
};
export type ThermalCameraColors = typeof thermalCameraColors;

export interface ThermalCameraProps {
  /** Change any of its colours; the rest keep their defaults (see thermalCameraColors). */
  colors?: Partial<ThermalCameraColors>;
  /** Class name for the wrapper, which fills its parent. */
  className?: string;
  /** Inline styles for the wrapper. */
  style?: CSSProperties;
}

export function ThermalCamera({ colors, className, style }: ThermalCameraProps) {
  const ref = useRef<HTMLDivElement>(null);
  // As a string, so a new object with the same colours doesn't start it over.
  const palette = JSON.stringify({ ...thermalCameraColors, ...colors });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const c = JSON.parse(palette) as ThermalCameraColors;
    return kitMount(el, (kit) => thermalCamera(kit, c));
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

/* A WebGL heat simulation (diffuse, cool, rise) in ping-pong textures. Heat is packed into 16 bits across the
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
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), f.x), mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), f.x), f.y); }
float sdBox(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
`;

const STEP =
  HI +
  PACK +
  SAMPLE +
  `
varying vec2 vUv;
uniform float uDiff, uCool, uCoolC, uRise, uTime;
uniform int uCount;
uniform vec4 uCap[8];
uniform vec2 uCapP[8];
uniform vec4 uMug;
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0); return length(pa - ba * h); }
void main(){
  vec2 p = gl_FragCoord.xy;
  // warm air rises, with a little sideways wobble
  // only the air over the mug really convects; elsewhere warmth just drifts up a touch
  float plume = uMug.z > 0.0 ? exp(-pow((p.x - uMug.x) / (uMug.z * 2.2), 2.0)) * step(uMug.y + uMug.w * 0.6, p.y) : 0.0;
  float rise = uRise * (0.1 + 0.9 * plume);
  vec2 src = p - vec2(sin(p.y * 0.21 + uTime * 2.3) * plume * uRise * 1.6, rise);
  float c = B(src);
  float avg = 0.25 * (B(src + vec2(1.0, 0.0)) + B(src - vec2(1.0, 0.0)) + B(src + vec2(0.0, 1.0)) + B(src - vec2(0.0, 1.0)));
  float v = mix(c, avg, uDiff);
  v -= v * uCool + uCoolC;
  for (int i = 0; i < 8; i++) {
    if (i >= uCount) break;
    vec4 cp = uCap[i]; vec2 pr = uCapP[i];
    float d = seg(p, cp.xy, cp.zw);
    v += pr.y * exp(-d * d / (pr.x * pr.x)) * (1.0 - v);
  }
  if (uMug.z > 0.0) {
    // steam: warm wisps leave the top of the mug and cool as they rise
    vec2 q = p - uMug.xy;
    float mouth = (1.0 - smoothstep(uMug.z * 0.55, uMug.z * 0.95, abs(q.x))) * (1.0 - smoothstep(0.0, 2.2, abs(q.y - uMug.w - 1.4)));
    float puff = 0.5 + 0.5 * sin(uTime * 3.1 + q.x * 0.9) * sin(uTime * 1.7 - q.x * 0.5);
    v = max(v, mouth * (0.3 + 0.26 * puff));
    v -= v * plume * 0.008;
  }
  gl_FragColor = enc(max(v, 0.0));
}`;

const THERMAL =
  HI +
  PACK +
  SAMPLE +
  `
varying vec2 vUv;
uniform vec2 uView;
uniform float uTime, uDpr;
// the palette's eight stops, coldest to hottest
uniform vec3 uIron[8];
vec3 ironbow(float t){
  t = clamp(t, 0.0, 1.0);
  if (t < 0.12) return mix(uIron[0], uIron[1], t / 0.12);
  if (t < 0.28) return mix(uIron[1], uIron[2], (t - 0.12) / 0.16);
  if (t < 0.44) return mix(uIron[2], uIron[3], (t - 0.28) / 0.16);
  if (t < 0.60) return mix(uIron[3], uIron[4], (t - 0.44) / 0.16);
  if (t < 0.74) return mix(uIron[4], uIron[5], (t - 0.60) / 0.14);
  if (t < 0.88) return mix(uIron[5], uIron[6], (t - 0.74) / 0.14);
  return mix(uIron[6], uIron[7], (t - 0.88) / 0.12);
}
float baseField(vec2 uv){
  float aspect = uView.x / uView.y;
  float b = 0.118 + 0.02 * vnoise(uv * vec2(3.0 * aspect, 3.0)) + 0.025 * uv.y;
  float desk = 1.0 - smoothstep(0.296, 0.304, uv.y);
  b = mix(b, 0.088 + 0.012 * vnoise(uv * vec2(26.0, 2.0)), desk);
  b += 0.035 * exp(-pow((uv.y - 0.30) * 140.0, 2.0));
  vec2 wq = (uv - vec2(0.25, 0.68)) * vec2(aspect, 1.0);
  float win = sdBox(wq, vec2(0.24, 0.19));
  float glass = 1.0 - smoothstep(-0.003, 0.003, win);
  float frame = 1.0 - smoothstep(0.010, 0.016, abs(win));
  float mull = (1.0 - smoothstep(0.006, 0.010, abs(wq.x))) + (1.0 - smoothstep(0.006, 0.010, abs(wq.y)));
  b = mix(b, 0.038 + 0.03 * (uv.y - 0.5) + 0.012 * vnoise(uv * 8.0 + 3.0), glass);
  b = mix(b, 0.082, clamp(frame + mull * glass, 0.0, 1.0));
  return b;
}
uniform vec4 uMug;
vec2 mug(vec2 p){
  vec2 q = p - uMug.xy;
  float taper = 1.0 + 0.08 * (q.y / uMug.w);
  float body = sdBox(vec2(q.x / taper, q.y), uMug.zw) - 1.0;
  vec2 hq = q - vec2(uMug.z * 1.05, uMug.w * 0.1);
  float handle = abs(length(hq * vec2(1.0, 0.8)) - uMug.w * 0.44) - uMug.z * 0.24;
  handle = max(handle, -hq.x);
  float mB = 1.0 - smoothstep(-0.45, 0.45, body);
  float mH = 1.0 - smoothstep(-0.45, 0.45, handle);
  float level = smoothstep(uMug.w * 0.42, uMug.w * 0.6, q.y);
  float sides = 0.8 + 0.2 * cos(clamp(q.x / (uMug.z * taper), -1.0, 1.0) * 1.45);
  float foot = smoothstep(-uMug.w, -uMug.w * 0.55, q.y);
  float rim = smoothstep(uMug.w * 0.86, uMug.w * 1.0, q.y);
  float tb = sides * (0.6 + 0.08 * foot + 0.22 * level) - rim * 0.08;
  float glow = 0.05 * exp(-pow(max(body, 0.0) / 2.5, 2.0));
  return vec2(max(mB * tb, mH * 0.5), max(max(mB, mH), 0.0)) + vec2(glow, 0.0);
}
void main(){
  float h = B(vUv * uRes);
  float base = baseField(vUv);
  float t = base + h * (1.0 - base * 0.6);
  vec2 m = mug(vUv * uRes);
  t = mix(t + m.x * 0.3, max(t, m.x + h * 0.4), m.y);
  vec2 cell = floor(gl_FragCoord.xy / (2.0 * uDpr));
  t += (hash(cell + floor(uTime * 24.0) * 7.13) - 0.5) * 0.014;
  vec3 col = ironbow(t);
  col *= 0.95 + 0.05 * sin(gl_FragCoord.y / uDpr * 3.14159 * 0.66);
  vec2 vq = vUv - 0.5;
  col *= 1.0 - 0.9 * dot(vq * vec2(1.0, 1.2), vq * vec2(1.0, 1.2));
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
const SCALE = 3;
const P = { steps: 2, diff: 0.62, cool: 0.0034, coolC: 0.00002, rise: 0.3, hover: 0.075, down: 0.14, r0: 6.0, r1: 11, grow: 1.6 };
/** Heat of the coffee in the mug. */
const MUG_T = 0.86;
const MONO = '"Share Tech Mono", ui-monospace, monospace';

/** A colour pushed away from grey, so a blend of two bright colours stays as vivid as they are. */
function vivid(hex: string, amount: number): string {
  const [r, g, b] = kitRgb(hex);
  const grey = (r + g + b) / 3;
  return kitHex(r + (r - grey) * amount, g + (g - grey) * amount, b + (b - grey) * amount);
}

/**
 * The palette's eight stops, coldest to hottest: the five colours plus a near black under cold, a blend between hot
 * and hottest, and a near white over hottest.
 */
function ironStops(c: ThermalCameraColors): string[] {
  return [
    kitShade(c.cold, -0.93),
    c.cold,
    c.cool,
    c.warm,
    c.hot,
    vivid(kitMix(c.hot, c.hottest, 0.5), 0.32),
    c.hottest,
    kitShade(c.hottest, 0.87),
  ];
}

/** Asks for a web font (again while its stylesheet is still on the way) so the canvas can draw with it. */
function loadFont(kit: Kit, font: string, tries = 40) {
  if (typeof document.fonts?.load !== "function") return;
  document.fonts.load(font).then(
    (faces) => {
      if (!faces.length && tries > 0) kit.timeout(() => loadFont(kit, font, tries - 1), 250);
    },
    () => undefined
  );
}

function thermalCamera(kit: Kit, colors: ThermalCameraColors): KitApi {
  kit.css("font-share-tech-mono", "@import url('https://fonts.googleapis.com/css2?family=Share+Tech+Mono&display=swap');");
  loadFont(kit, `500 12px ${MONO}`);

  const view = kit.canvasGL();
  const gl = view.gl;
  const hud = kit.canvas2d();
  const ptr = kit.pointer();
  const stage = kit.stage;
  stage.style.cursor = "none";
  kit.cleanup(() => {
    stage.style.cursor = "";
  });

  const step = kit.quad(gl, STEP);
  const show = kit.quad(gl, THERMAL);
  const iron = ironStops(colors);
  const ironGl = new Float32Array(iron.flatMap((hex) => kitGl(hex)));

  let simW = 0;
  let simH = 0;
  let tex: WebGLTexture[] = [];
  let fbs: WebGLFramebuffer[] = [];
  let cur = 0;
  let read = new Uint8Array(4);
  let seedLeft = 0;
  let seedCaps: Capsule[] = [];
  let prev: [number, number] | null = null;
  let holdT = 0;
  let frameN = 0;
  const readout = { max: 0, mx: 0, my: 0 };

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
    read = new Uint8Array(w * h * 4);
    seed();
  }

  function seed() {
    // a handprint someone just left, which fades so the surface shows what it does
    const s = simH * 0.15;
    const cx = simW * 0.53;
    const cy = simH * 0.6;
    const ang = -0.12;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const tr = (x: number, y: number): [number, number] => [cx + (x * ca - y * sa) * s, cy + (x * sa + y * ca) * s];
    seedCaps = HAND.map(([ax, ay, bx, by, r]) => [...tr(ax, ay), ...tr(bx, by), r * s]);
    seedLeft = 22;
  }

  function mugBox(): [number, number, number, number] {
    const hh = simH * 0.092;
    return [simW * (view.w < 520 ? 0.6 : 0.75), simH * 0.13 + hh, hh * 0.66, hh];
  }
  function inMug(sx: number, sy: number) {
    const [cx, cy, hw, hh] = mugBox();
    return Math.abs(sx - cx) < hw && Math.abs(sy - cy) < hh;
  }

  const toSim = (x: number, y: number): [number, number] => [(x / view.w) * simW, (1 - y / view.h) * simH];

  const capArr = new Float32Array(32);
  const capPArr = new Float32Array(16);

  function simulate(t: number, dt: number) {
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
          capPArr.set([c[4], 0.075], n * 2);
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
      gl.uniform1f(step.u("uRise"), P.rise);
      gl.uniform1f(step.u("uTime"), t + k * 0.008);
      gl.uniform1i(step.u("uCount"), n);
      gl.uniform4fv(step.u("uCap[0]"), capArr);
      gl.uniform2fv(step.u("uCapP[0]"), capPArr);
      const m = mugBox();
      gl.uniform4f(step.u("uMug"), m[0], m[1], m[2], m[3]);
      step.draw();
      cur = dst;
    }
    prev = cs;
  }

  // The same base field as the shader, roughly, for the temperature readouts.
  function baseApprox(u: number, v: number) {
    const aspect = view.w / view.h;
    let b = 0.128 + 0.025 * v;
    if (v < 0.3) b = 0.094;
    const wx = (u - 0.25) * aspect;
    const wy = v - 0.68;
    if (Math.abs(wx) < 0.24 && Math.abs(wy) < 0.19) b = 0.038 + 0.03 * (v - 0.5);
    return b;
  }
  const tempAt = (heat: number, u: number, v: number) => {
    const base = baseApprox(u, v);
    const t = Math.min(1, base + heat * (1 - base * 0.6));
    return 17.2 + t * 22.5;
  };

  function readback() {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbs[cur]);
    gl.readPixels(0, 0, simW, simH, gl.RGBA, gl.UNSIGNED_BYTE, read);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    let best = -1;
    let bi = 0;
    for (let i = 0; i < simW * simH; i++) {
      const v = (read[i * 4] * 256 + read[i * 4 + 1]) / 65535;
      if (v > best) {
        best = v;
        bi = i;
      }
    }
    let mx = (bi % simW) + 0.5;
    let my = Math.floor(bi / simW) + 0.5;
    let tmax = tempAt(best, mx / simW, my / simH);
    const [cx, cy, , hh] = mugBox();
    const tm = tempAt(MUG_T, cx / simW, cy / simH);
    if (tm >= tmax) {
      tmax = tm;
      mx = cx;
      my = cy + hh * 0.72;
    }
    readout.max = tmax;
    readout.mx = (mx / simW) * view.w;
    readout.my = (1 - my / simH) * view.h;
  }
  function sampleTemp(x: number, y: number) {
    const sx = kitClamp(Math.floor((x / view.w) * simW), 0, simW - 1);
    const sy = kitClamp(Math.floor((1 - y / view.h) * simH), 0, simH - 1);
    const i = (sy * simW + sx) * 4;
    let v = (read[i] * 256 + read[i + 1]) / 65535 || 0;
    if (inMug(sx + 0.5, sy + 0.5)) v = Math.max(v, 0.74);
    return tempAt(v, (sx + 0.5) / simW, (sy + 0.5) / simH);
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
    gl.uniform1f(show.u("uDpr"), view.dpr);
    gl.uniform3fv(show.u("uIron[0]"), ironGl);
    const m = mugBox();
    gl.uniform4f(show.u("uMug"), m[0], m[1], m[2], m[3]);
    show.draw();
  }

  const p2 = (n: number) => String(n).padStart(2, "0");

  function drawHud(t: number) {
    const c = hud.ctx;
    const w = hud.w;
    const h = hud.h;
    c.clearRect(0, 0, w, h);
    c.font = `500 ${w < 420 ? 10.5 : 12}px ${MONO}`;
    c.textBaseline = "middle";
    c.shadowColor = "rgba(0,0,0,0.65)";
    c.shadowBlur = 4;
    const white = "rgba(255,255,255,0.9)";
    const soft = "rgba(255,255,255,0.62)";

    // viewfinder corners
    const m = 14;
    const L = 22;
    c.strokeStyle = "rgba(255,255,255,0.7)";
    c.lineWidth = 1.5;
    c.beginPath();
    const corners: [number, number, number, number][] = [
      [m, m, 1, 1],
      [w - m, m, -1, 1],
      [m, h - m, 1, -1],
      [w - m, h - m, -1, -1],
    ];
    corners.forEach(([x, y, sx, sy]) => {
      c.moveTo(x, y + sy * L);
      c.lineTo(x, y);
      c.lineTo(x + sx * L, y);
    });
    c.stroke();

    // REC + mode
    const blink = t % 1.2 < 0.75;
    c.fillStyle = blink ? "#ff3b30" : "rgba(255,59,48,0.25)";
    c.beginPath();
    c.arc(m + 16, m + 18, 4.5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = white;
    c.textAlign = "left";
    const el = Math.floor(t);
    c.fillText(`REC ${p2(Math.floor(el / 60))}:${p2(el % 60)}`, m + 28, m + 18);
    c.fillStyle = soft;
    c.fillText("IR 160×120 · IRONBOW", m + 12, m + 38);

    // clock
    const d = new Date();
    c.textAlign = "right";
    c.fillStyle = white;
    c.fillText(`${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`, w - m - 12, m + 18);
    c.fillStyle = soft;
    c.fillText(`${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`, w - m - 12, m + 38);

    // scale bar
    const bh = Math.min(150, h * 0.36);
    const bw = 9;
    const bx = w - m - 16 - bw;
    const by = h / 2 - bh / 2 + 10;
    const g = c.createLinearGradient(0, by + bh, 0, by);
    iron.forEach((col, i) => g.addColorStop(i / (iron.length - 1), col));
    c.shadowBlur = 0;
    c.fillStyle = g;
    c.fillRect(bx, by, bw, bh);
    c.strokeStyle = "rgba(255,255,255,0.5)";
    c.lineWidth = 1;
    c.strokeRect(bx - 0.5, by - 0.5, bw + 1, bh + 1);
    c.shadowBlur = 4;
    c.fillStyle = white;
    c.fillText("39.7°", bx + bw, by - 12);
    c.fillText("17.2°", bx + bw, by + bh + 13);

    // hottest spot
    if (readout.max > 27) {
      const { mx, my } = readout;
      c.fillStyle = "#fff";
      c.beginPath();
      c.moveTo(mx, my + 7);
      c.lineTo(mx - 5, my + 15);
      c.lineTo(mx + 5, my + 15);
      c.closePath();
      c.fill();
      c.textAlign = mx > w - 120 ? "right" : "left";
      c.fillText(`MAX ${readout.max.toFixed(1)}°`, mx + (mx > w - 120 ? -9 : 9), my + 22);
    }

    // crosshair spot meter
    const cx = ptr.inside ? ptr.x : w / 2;
    const cy = ptr.inside ? ptr.y : h / 2;
    const temp = sampleTemp(cx, cy);
    c.strokeStyle = "#fff";
    c.lineWidth = 1.5;
    c.beginPath();
    const r = 7;
    const a = 15;
    c.moveTo(cx - a, cy);
    c.lineTo(cx - r, cy);
    c.moveTo(cx + r, cy);
    c.lineTo(cx + a, cy);
    c.moveTo(cx, cy - a);
    c.lineTo(cx, cy - r);
    c.moveTo(cx, cy + r);
    c.lineTo(cx, cy + a);
    c.stroke();
    c.beginPath();
    c.arc(cx, cy, 2, 0, Math.PI * 2);
    c.stroke();
    c.font = `600 ${w < 420 ? 13 : 15}px ${MONO}`;
    const right = cx > w - 110;
    c.textAlign = right ? "right" : "left";
    c.fillStyle = "#fff";
    c.fillText(`${temp.toFixed(1)}°C`, cx + (right ? -20 : 20), cy - 15);

    // footer
    c.font = `500 ${w < 420 ? 10.5 : 12}px ${MONO}`;
    c.textAlign = "left";
    c.fillStyle = soft;
    c.fillText("ε 0.95   AMB 21.0°C   DIST 0.6 m", m + 12, h - m - 16);
    c.textAlign = "right";
    c.fillText(ptr.down ? "● HOLD" : "SPOT", w - m - 12, h - m - 16);
  }

  view.onResize(() => makeSim());

  return {
    frame(t, dt) {
      makeSim();
      simulate(t, dt);
      render(t);
      if (frameN++ % 3 === 0) readback();
      drawHud(t);
    },
    destroy() {
      freeSim();
    },
  };
}

export default ThermalCamera;
