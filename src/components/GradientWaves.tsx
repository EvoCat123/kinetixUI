"use client";

/**
 * GradientWaves — sculpted, lit WebGL gradient waves by kinetixUI.
 * Needs only React. It fills its parent, so give the parent a height.
 * https://evocat123.github.io/kinetixUI/
 */

import { useEffect, useRef, type CSSProperties } from "react";

// kinetix:defaults:start
const DEFAULTS = { bg: "#120905", colors: ["#9a3412", "#fb923c", "#fef3c7"] as [string, string, string], amplitude: 3.2, swell: 40, lightAngle: 60, speed: 0.2 };
// kinetix:defaults:end

export interface GradientWavesProps {
  /** Background colour behind the waves. */
  bg?: string;
  /** [deepest valley, main wave colour, glowing crest] */
  colors?: [string, string, string];
  /** Wave height, 1.0 – 4.5 */
  amplitude?: number;
  /** Wave length, 15 – 60 */
  swell?: number;
  /** Light direction in degrees, 0 – 360 */
  lightAngle?: number;
  /** Motion speed, 0.05 – 0.8 */
  speed?: number;
  className?: string;
  style?: CSSProperties;
}

const VERT_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

// Sculpted velvety 3D-lit fluid wave ribbons with analytic surface normals & soft studio lighting
const FRAG_SRC = `
precision highp float;
varying vec2 v_uv;

uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_mouse;
uniform float u_amp;
uniform float u_swell;
uniform float u_lightAngle;
uniform vec3 u_bg;
uniform vec3 u_c1;
uniform vec3 u_c2;
uniform vec3 u_c3;

float hash(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.52;
  mat2 rot = mat2(0.84, 0.54, -0.54, 0.84);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 1.92 + vec2(2.3, 4.1);
    a *= 0.48;
  }
  return v;
}

float waveHeight(vec2 p, float t) {
  float freq = 1.1 + u_swell * 0.022;
  vec2 warp = vec2(
    fbm(p * 0.72 + vec2(t * 0.32, -t * 0.18)),
    fbm(p * 0.68 + vec2(-t * 0.22, t * 0.28) + 4.3)
  );
  vec2 q = p + (warp - 0.5) * (0.85 + u_amp * 0.24);

  // Sculpted sweeping dune/silk folds
  float ridge1 = sin(q.x * freq * 1.15 - q.y * freq * 0.85 + t * 0.75);
  float ridge2 = sin(q.x * freq * 0.65 + q.y * freq * 1.25 - t * 0.55 + warp.x * 2.6);
  float ridge3 = fbm(q * (0.95 + u_swell * 0.008) + vec2(t * 0.18, -t * 0.14));

  // Soft absolute fold for velvety sculptural crests
  float sculpted = (1.0 - abs(ridge1)) * 0.48 + (ridge2 * 0.5 + 0.5) * 0.30 + ridge3 * 0.42;
  return sculpted * (0.45 + u_amp * 0.22);
}

void main() {
  vec2 uv = v_uv;
  float aspect = u_res.x / max(u_res.y, 1.0);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0) * 1.75;

  // Subtle parallax drift toward mouse
  vec2 mouseShift = (u_mouse - 0.5) * 0.22;
  p += mouseShift;

  float t = u_time;
  float eps = 0.018;
  float h = waveHeight(p, t);
  float hx = waveHeight(p + vec2(eps, 0.0), t);
  float hy = waveHeight(p + vec2(0.0, eps), t);

  vec3 normal = normalize(vec3((h - hx) / eps * 1.55, (h - hy) / eps * 1.55, 1.0));

  float rad = u_lightAngle * 0.01745329;
  vec3 keyLight = normalize(vec3(cos(rad) * 0.85, sin(rad) * 0.85, 0.72));
  vec3 rimLight = normalize(vec3(-cos(rad) * 0.7, -sin(rad) * 0.6, 0.45));
  vec3 viewDir = vec3(0.0, 0.0, 1.0);

  float keyDiff = max(dot(normal, keyLight), 0.0);
  float softDiff = pow(keyDiff, 1.35);
  float rim = pow(max(dot(normal, rimLight), 0.0), 2.4) * 0.45;
  float spec = pow(max(dot(normal, normalize(keyLight + viewDir)), 0.0), 18.0) * 0.55;
  float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 2.8);

  // Velvety 4-stop studio lighting ramp: bg -> c1 -> c2 -> c3 crest
  vec3 col = mix(u_bg, u_c1, smoothstep(0.06, 0.65, softDiff * 0.85 + h * 0.25));
  col = mix(col, u_c2, smoothstep(0.28, 0.88, softDiff + fresnel * 0.22));
  col += u_c3 * (spec * 0.68 + smoothstep(0.62, 1.0, softDiff) * 0.28);
  col += u_c2 * rim * 0.55;

  // Subtle upper-edge fade so hero integrates seamlessly into dark page
  float topFade = smoothstep(0.0, 0.16, 1.0 - uv.y);
  col = mix(u_bg * 0.9, col, 0.45 + 0.55 * topFade);

  // Micro film grain to eliminate color banding
  float grain = (hash(uv * u_res + fract(t * 24.0)) - 0.5) * 0.028;
  col += grain;

  // Soft studio vignette
  vec2 q = uv - 0.5;
  col *= clamp(1.0 - dot(q, q) * 0.42, 0.58, 1.04);

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [0.5, 0.5, 0.5];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(
  cur: [number, number, number],
  target: [number, number, number],
  t: number
) {
  cur[0] = lerp(cur[0], target[0], t);
  cur[1] = lerp(cur[1], target[1], t);
  cur[2] = lerp(cur[2], target[2], t);
}

export function GradientWaves({
  bg = DEFAULTS.bg,
  colors = DEFAULTS.colors,
  amplitude = DEFAULTS.amplitude,
  swell = DEFAULTS.swell,
  lightAngle = DEFAULTS.lightAngle,
  speed = DEFAULTS.speed,
  className,
  style,
}: GradientWavesProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const targetRef = useRef({
    bg: hexToRgb(bg),
    c1: hexToRgb(colors[0]),
    c2: hexToRgb(colors[1]),
    c3: hexToRgb(colors[2]),
    amplitude,
    swell,
    lightAngle,
    speed,
  });

  useEffect(() => {
    targetRef.current = {
      bg: hexToRgb(bg),
      c1: hexToRgb(colors[0]),
      c2: hexToRgb(colors[1]),
      c3: hexToRgb(colors[2]),
      amplitude,
      swell,
      lightAngle,
      speed,
    };
  }, [bg, colors, amplitude, swell, lightAngle, speed]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl", {
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    if (!gl) return;

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.error(gl.getShaderInfoLog(sh));
        return null;
      }
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    const posLoc = gl.getAttribLocation(prog, "a_pos");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(prog, "u_res");
    const uTime = gl.getUniformLocation(prog, "u_time");
    const uMouse = gl.getUniformLocation(prog, "u_mouse");
    const uAmp = gl.getUniformLocation(prog, "u_amp");
    const uSwell = gl.getUniformLocation(prog, "u_swell");
    const uLight = gl.getUniformLocation(prog, "u_lightAngle");
    const uBg = gl.getUniformLocation(prog, "u_bg");
    const uC1 = gl.getUniformLocation(prog, "u_c1");
    const uC2 = gl.getUniformLocation(prog, "u_c2");
    const uC3 = gl.getUniformLocation(prog, "u_c3");

    const cur = {
      bg: [...targetRef.current.bg] as [number, number, number],
      c1: [...targetRef.current.c1] as [number, number, number],
      c2: [...targetRef.current.c2] as [number, number, number],
      c3: [...targetRef.current.c3] as [number, number, number],
      amplitude: targetRef.current.amplitude,
      swell: targetRef.current.swell,
      lightAngle: targetRef.current.lightAngle,
      speed: targetRef.current.speed,
      mouseX: 0.5,
      mouseY: 0.5,
      targetMouseX: 0.5,
      targetMouseY: 0.5,
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(rect.width * dpr));
      const h = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      cur.targetMouseX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      cur.targetMouseY = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    };

    // Hold the waves still when the device asks for reduced motion (colour changes still show).
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduceMotion = motionQuery.matches;
    const onMotionChange = (e: MediaQueryListEvent) => {
      reduceMotion = e.matches;
    };
    motionQuery.addEventListener("change", onMotionChange);

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    let raf = 0;
    let simTime = 0;
    let lastNow = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;

      const tgt = targetRef.current;
      const smooth = Math.min(1, dt * 6.5);

      lerpRgb(cur.bg, tgt.bg, smooth);
      lerpRgb(cur.c1, tgt.c1, smooth);
      lerpRgb(cur.c2, tgt.c2, smooth);
      lerpRgb(cur.c3, tgt.c3, smooth);
      cur.amplitude = lerp(cur.amplitude, tgt.amplitude, smooth);
      cur.swell = lerp(cur.swell, tgt.swell, smooth);
      cur.lightAngle = lerp(cur.lightAngle, tgt.lightAngle, smooth);
      cur.speed = lerp(cur.speed, tgt.speed, smooth);
      cur.mouseX = lerp(cur.mouseX, cur.targetMouseX, dt * 3.0);
      cur.mouseY = lerp(cur.mouseY, cur.targetMouseY, dt * 3.0);

      if (!reduceMotion) simTime += dt * Math.max(0.02, cur.speed) * 2.2;

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, simTime);
      gl.uniform2f(uMouse, cur.mouseX, cur.mouseY);
      gl.uniform1f(uAmp, cur.amplitude);
      gl.uniform1f(uSwell, cur.swell);
      gl.uniform1f(uLight, cur.lightAngle);
      gl.uniform3f(uBg, cur.bg[0], cur.bg[1], cur.bg[2]);
      gl.uniform3f(uC1, cur.c1[0], cur.c1[1], cur.c1[2]);
      gl.uniform3f(uC2, cur.c2[0], cur.c2[1], cur.c2[2]);
      gl.uniform3f(uC3, cur.c3[0], cur.c3[1], cur.c3[2]);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      motionQuery.removeEventListener("change", onMotionChange);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteBuffer(buf);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{
        display: "block",
        width: "100%",
        height: "100%",
        // Shows the background colour if WebGL isn't available.
        backgroundColor: bg,
        ...style,
      }}
    />
  );
}

export default GradientWaves;
