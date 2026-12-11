"use client";

/**
 * The drawing code every kinetixUI shader animation shares.
 *
 * Everything between the kinetix:runtime markers is pasted, as-is, into each copied component, so the live preview
 * and the copied file run the same code. Keep that region self-contained: it may use only `useEffect` and `useRef`
 * from React, and nothing from this project.
 */

import { useEffect, useRef } from "react";

// kinetix:runtime:start
type KxRGB = [number, number, number];
type KxGL = WebGLRenderingContext | WebGL2RenderingContext;

/** What the canvas reads from props. */
interface KxValues {
  bg: string;
  /** The shader's colours, read as u_c1, u_c2, … (up to KX_COLORS). Missing ones repeat the last. */
  colors: string[];
  speed: number;
  /** The animation's own three controls, in the order its shader reads them. */
  params: [number, number, number];
  mouse: number;
  grain: number;
  autopilot: boolean;
  paused: boolean;
}

/** One frame's uniforms. */
interface KxFrame {
  width: number;
  height: number;
  time: number;
  clock: number;
  mouse: [number, number];
  mouseAmt: number;
  mouseVel: number;
  trail: Float32Array;
  bg: KxRGB;
  /** u_c1 … u_c4 */
  colors: KxRGB[];
  params: [number, number, number];
  grain: number;
  fade: number;
}

interface KxProgram {
  draw(frame: KxFrame): void;
  dispose(): void;
}

/** Pointer positions kept for trails and ripples (the newest is the pointer itself). */
const KX_TRAIL = 12;
/** Colours a shader can read after the background: u_c1 … u_c4. */
const KX_COLORS = 4;
/** How often a trail point is laid down, in ms. */
const KX_TRAIL_STEP = 80;
const KX_VERT = "attribute vec2 a_pos;\nvoid main() {\n  gl_Position = vec4(a_pos, 0.0, 1.0);\n}\n";
/**
 * Canvases whose GPU context is about to be released. Browsers keep only about 16 contexts alive, so a context is
 * handed back soon after its canvas goes away, unless the same canvas is set up again first (a new shader, or
 * React running effects twice in development).
 */
const kxReleasing = new WeakMap<HTMLCanvasElement, ReturnType<typeof setTimeout>>();

function kxHexToRgb(hex: string): KxRGB {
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

/** Colour slot i, repeating the last colour when fewer were given. */
function kxColorAt(colors: string[], i: number): string {
  return colors[Math.min(i, colors.length - 1)] ?? "#000000";
}

/** Compiles a fragment shader into something that can draw one frame. Works on WebGL1 and WebGL2. */
function kxCreateProgram(gl: KxGL, frag: string): KxProgram | null {
  const compile = (type: number, src: string) => {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      if (!gl.isContextLost()) console.error("[kinetixUI] shader failed to compile:\n" + gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  };

  const vs = compile(gl.VERTEX_SHADER, KX_VERT);
  const fs = compile(gl.FRAGMENT_SHADER, frag);
  const prog = gl.createProgram();
  if (!vs || !fs || !prog) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    if (prog) gl.deleteProgram(prog);
    return null;
  }
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.bindAttribLocation(prog, 0, "a_pos");
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    if (!gl.isContextLost()) console.error("[kinetixUI] shader failed to link:\n" + gl.getProgramInfoLog(prog));
    gl.deleteProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }

  // One triangle that covers the whole canvas.
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

  const u = (name: string) => gl.getUniformLocation(prog, name);
  const loc = {
    res: u("u_res"),
    time: u("u_time"),
    clock: u("u_clock"),
    mouse: u("u_mouse"),
    mouseAmt: u("u_mouseAmt"),
    mouseVel: u("u_mouseVel"),
    trail: u("u_trail"),
    bg: u("u_bg"),
    colors: Array.from({ length: KX_COLORS }, (_, i) => u(`u_c${i + 1}`)),
    p: u("u_p"),
    grain: u("u_grain"),
    fade: u("u_fade"),
  };

  return {
    draw(f) {
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.viewport(0, 0, f.width, f.height);
      gl.uniform2f(loc.res, f.width, f.height);
      gl.uniform1f(loc.time, f.time);
      gl.uniform1f(loc.clock, f.clock);
      gl.uniform2f(loc.mouse, f.mouse[0], f.mouse[1]);
      gl.uniform1f(loc.mouseAmt, f.mouseAmt);
      gl.uniform1f(loc.mouseVel, f.mouseVel);
      gl.uniform3fv(loc.trail, f.trail);
      gl.uniform3f(loc.bg, f.bg[0], f.bg[1], f.bg[2]);
      // A shader that doesn't use a colour has no location for it; setting null is a no-op.
      f.colors.forEach((c, i) => gl.uniform3f(loc.colors[i] ?? null, c[0], c[1], c[2]));
      gl.uniform3f(loc.p, f.params[0], f.params[1], f.params[2]);
      gl.uniform1f(loc.grain, f.grain);
      gl.uniform1f(loc.fade, f.fade);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteBuffer(buf);
    },
  };
}

/**
 * Runs a kinetixUI fragment shader on a canvas: fills its box, eases every colour and value change, follows the
 * pointer (and drifts on its own when the pointer is away), pauses off-screen, and lowers its resolution if the
 * device can't keep up. Returns the ref to put on the canvas.
 */
function useKinetixShader(frag: string, values: KxValues) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const valuesRef = useRef(values);

  useEffect(() => {
    valuesRef.current = values;
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    clearTimeout(kxReleasing.get(canvas));

    const attrs: WebGLContextAttributes = {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "high-performance",
    };
    const gl = (canvas.getContext("webgl2", attrs) ?? canvas.getContext("webgl", attrs)) as KxGL | null;
    if (!gl) return;

    let program = kxCreateProgram(gl, frag);

    const v0 = valuesRef.current;
    const cur = {
      bg: kxHexToRgb(v0.bg),
      colors: Array.from({ length: KX_COLORS }, (_, i) => kxHexToRgb(kxColorAt(v0.colors, i))),
      params: [v0.params[0], v0.params[1], v0.params[2]] as [number, number, number],
      speed: v0.speed,
      mouse: v0.mouse,
      grain: v0.grain,
    };

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduceMotion = motionQuery.matches;
    const onMotionChange = (e: MediaQueryListEvent) => {
      reduceMotion = e.matches;
    };
    motionQuery.addEventListener("change", onMotionChange);

    // Pointer, in 0..1 with y pointing up.
    const pointer = { x: 0.5, y: 0.5, inside: false, last: -1e9 };
    let mx = 0.5;
    let my = 0.5;
    let presence = 0;
    let velocity = 0;
    let autoT = 0;
    const points: [number, number, number][] = [];
    const trail = new Float32Array(KX_TRAIL * 3);
    let lastPush = 0;

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const x = (e.clientX - rect.left) / rect.width;
      const y = 1 - (e.clientY - rect.top) / rect.height;
      const inside = x >= 0 && x <= 1 && y >= 0 && y <= 1;
      if (inside || pointer.inside) pointer.last = performance.now();
      if (inside) {
        pointer.x = x;
        pointer.y = y;
      }
      pointer.inside = inside;
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") pointer.inside = false;
    };
    const onOut = (e: PointerEvent) => {
      if (!e.relatedTarget) pointer.inside = false;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onMove, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("pointercancel", onUp, { passive: true });
    document.addEventListener("pointerout", onOut, { passive: true });

    // Whether the canvas shows a finished picture (faded in) at its current size. Resizing a canvas wipes it.
    let filled = false;

    // Size: device pixels, capped, scaled down when frames run slow.
    let quality = 1;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2) * quality;
      let w = Math.max(1, rect.width * dpr);
      let h = Math.max(1, rect.height * dpr);
      const cap = Math.min(1, Math.sqrt(2400000 / (w * h)));
      w = Math.round(w * cap);
      h = Math.round(h * cap);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        filled = false;
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let onScreen = true;
    const io =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(
            (entries) => {
              onScreen = entries[entries.length - 1].isIntersecting;
            },
            { rootMargin: "120px" }
          );
    io?.observe(canvas);

    const onLost = (e: Event) => {
      e.preventDefault();
      program = null;
    };
    const onRestored = () => {
      program = kxCreateProgram(gl, frag);
      drawn.length = 0;
      filled = false;
    };
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);

    // Every input of the last frame drawn. A frame that would draw the same picture is skipped: the canvas keeps
    // showing it, so a still animation costs nothing.
    const drawn: number[] = [];
    const sameAsDrawn = (next: number[]) =>
      next.length === drawn.length && next.every((n, i) => Math.abs(n - drawn[i]) < 1e-5);

    let raf = 0;
    let lastNow = performance.now();
    let time = 0;
    let clock = 0;
    let fade = 0;
    let frames = 0;
    let slowFrames = 0;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;
      if (!program) return;
      // Off screen nothing moves, but a canvas that isn't showing a finished picture draws one, skipping the fade-in.
      // So a canvas that starts off screen, or is resized there, is never blank (or stuck mid-fade) when it scrolls
      // into view.
      if (!onScreen) {
        if (filled) return;
        fade = 1;
      }

      const v = valuesRef.current;
      const ease = 1 - Math.exp(-dt * 6.5);
      const mixRgb = (c: KxRGB, hex: string) => {
        const t = kxHexToRgb(hex);
        c[0] += (t[0] - c[0]) * ease;
        c[1] += (t[1] - c[1]) * ease;
        c[2] += (t[2] - c[2]) * ease;
      };
      mixRgb(cur.bg, v.bg);
      cur.colors.forEach((c, i) => mixRgb(c, kxColorAt(v.colors, i)));
      for (let i = 0; i < 3; i++) cur.params[i] += (v.params[i] - cur.params[i]) * ease;
      cur.speed += (v.speed - cur.speed) * ease;
      cur.mouse += (v.mouse - cur.mouse) * ease;
      cur.grain += (v.grain - cur.grain) * ease;

      // Follow the pointer; when it's away, drift on a slow loop so the effect still shows.
      const away = !pointer.inside;
      const idle = away && now - pointer.last > 1600;
      const drift = v.autopilot && idle && !reduceMotion;
      let tx = pointer.x;
      let ty = pointer.y;
      if (drift) {
        autoT += dt;
        tx = 0.5 + 0.3 * Math.sin(autoT * 0.43) + 0.07 * Math.sin(autoT * 1.37);
        ty = 0.5 + 0.22 * Math.sin(autoT * 0.61 + 1.2) + 0.06 * Math.cos(autoT * 1.11);
      }
      const follow = 1 - Math.exp(-dt * (drift ? 2.2 : 10));
      const px = mx;
      const py = my;
      mx += (tx - mx) * follow;
      my += (ty - my) * follow;
      const speedNow = dt > 0 ? Math.hypot(mx - px, my - py) / dt : 0;
      velocity += (speedNow - velocity) * (1 - Math.exp(-dt * 5));
      const presenceTarget = !away ? 1 : drift ? 0.75 : 0;
      presence += (presenceTarget - presence) * (1 - Math.exp(-dt * 3));

      // A point is laid only where the pointer has moved: a resting pointer leaves the trail to age out, so the
      // picture can settle (and stop being redrawn).
      if (now - lastPush >= KX_TRAIL_STEP) {
        const prev = points[0];
        if (!prev || Math.hypot(mx - prev[0], my - prev[1]) > 1e-4) {
          points.unshift([mx, my, now]);
          if (points.length > KX_TRAIL - 1) points.length = KX_TRAIL - 1;
        }
        lastPush = now;
      }
      const life = KX_TRAIL_STEP * (KX_TRAIL - 1);
      trail[0] = mx;
      trail[1] = my;
      trail[2] = 0;
      for (let i = 1; i < KX_TRAIL; i++) {
        const p = points[i - 1];
        trail[i * 3] = p ? p[0] : mx;
        trail[i * 3 + 1] = p ? p[1] : my;
        trail[i * 3 + 2] = p ? Math.min(1, (now - p[2]) / life) : 1;
      }

      if (!v.paused && !reduceMotion) time += dt * Math.max(0, cur.speed);
      // Paused or at speed 0, the grain holds still too, so nothing on the canvas moves.
      if (!v.paused && v.speed > 0 && !reduceMotion) clock = (clock + dt) % 1000;
      fade = reduceMotion ? 1 : Math.min(1, fade + dt / 0.5);

      // Drop resolution when the device can't keep up; raise it again when it can.
      frames++;
      if (dt > 1 / 42) slowFrames++;
      if (frames >= 45) {
        if (slowFrames > 22 && quality > 0.55) {
          quality = Math.max(0.55, quality - 0.15);
          resize();
        } else if (slowFrames < 3 && quality < 1) {
          quality = Math.min(1, quality + 0.1);
          resize();
        }
        frames = 0;
        slowFrames = 0;
      }

      const inputs = [
        canvas.width,
        canvas.height,
        time,
        clock,
        mx,
        my,
        presence * Math.max(0, cur.mouse),
        Math.min(velocity, 4),
        Math.max(0, cur.grain),
        fade,
        ...cur.bg,
        ...cur.colors.flat(),
        ...cur.params,
        ...trail,
      ];
      filled = fade >= 1;
      if (sameAsDrawn(inputs)) return;
      drawn.splice(0, drawn.length, ...inputs);

      program.draw({
        width: canvas.width,
        height: canvas.height,
        time,
        clock,
        mouse: [mx, my],
        mouseAmt: presence * Math.max(0, cur.mouse),
        mouseVel: Math.min(velocity, 4),
        trail,
        bg: cur.bg,
        colors: cur.colors,
        params: cur.params,
        grain: Math.max(0, cur.grain),
        fade,
      });
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io?.disconnect();
      motionQuery.removeEventListener("change", onMotionChange);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      document.removeEventListener("pointerout", onOut);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      program?.dispose();
      kxReleasing.set(
        canvas,
        setTimeout(() => gl.getExtension("WEBGL_lose_context")?.loseContext(), 0)
      );
    };
  }, [frag]);

  return canvasRef;
}
// kinetix:runtime:end

export { KX_COLORS, KX_TRAIL, kxCreateProgram, kxHexToRgb, useKinetixShader };
export type { KxFrame, KxGL, KxProgram, KxRGB, KxValues };
