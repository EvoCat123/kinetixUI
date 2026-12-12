/**
 * The small runtime every kinetixUI component kit (PolaroidDevelop, HeatTouch, MagnetBoard…) shares.
 *
 * Everything between the kinetix:kit markers is pasted, as-is, into each copied component by src/lib/kitExport.ts,
 * so the live page and the copied file run the same code. It has no React in it: a component calls `kitMount` from
 * an effect and returns what it gives back as the effect's cleanup.
 *
 *   useEffect(() => kitMount(ref.current!, (kit) => setup(kit)), []);
 *
 * `setup(kit)` builds inside `kit.stage` and may return `{ frame(t, dt), destroy() }`. `frame` runs every animation
 * frame while the component is on screen and the tab is in front: `t` is seconds of running time (it doesn't advance
 * while off screen), `dt` the seconds since the last frame (at most 0.05). Everything made through `kit` (canvases,
 * WebGL contexts, listeners, timers, observers) is released on unmount. If setup throws (no WebGL, say) the stage
 * stays empty instead of breaking the page.
 */

// kinetix:kit:start
interface KitApi {
  /** Every animation frame while on screen. */
  frame?: (t: number, dt: number) => void;
  /** On unmount, before the runtime releases what it made. */
  destroy?: () => void;
}

interface KitView {
  canvas: HTMLCanvasElement;
  /** Size in CSS pixels. */
  w: number;
  h: number;
  /** Device pixels per CSS pixel (capped). */
  dpr: number;
}

interface KitView2D extends KitView {
  /** Already scaled: draw in CSS pixels, 0..w and 0..h. */
  ctx: CanvasRenderingContext2D;
  /** Runs now and after every resize. */
  onResize(fn: (v: KitView2D) => void): void;
}

interface KitViewGL extends KitView {
  gl: WebGLRenderingContext;
  /** Runs now and after every resize (the viewport is already set to the full canvas). */
  onResize(fn: (v: KitViewGL) => void): void;
}

interface KitPointer {
  /** CSS pixels from the element's top left. */
  x: number;
  y: number;
  inside: boolean;
  down: boolean;
  /** Pixels per second. */
  vx: number;
  vy: number;
  /** Total distance moved, in pixels. */
  moved: number;
}

interface KitQuad {
  program: WebGLProgram;
  u(name: string): WebGLUniformLocation | null;
  /** Binds the program and draws the full-screen triangle. */
  draw(): void;
}

interface Kit {
  stage: HTMLElement;
  /** The visitor asked for reduced motion. */
  reduced: boolean;
  /** A 2D canvas that fills the stage at device resolution. */
  canvas2d(opts?: { maxDpr?: number; parent?: HTMLElement }): KitView2D;
  /** A WebGL1 canvas that fills the stage at device resolution. Throws if WebGL isn't available. */
  canvasGL(opts?: { maxDpr?: number; parent?: HTMLElement; alpha?: boolean }): KitViewGL;
  /** Live pointer state over `el` (the stage by default). */
  pointer(el?: HTMLElement): KitPointer;
  /** A full-screen triangle with your fragment shader (WebGL1 GLSL). The vertex shader passes `varying vec2 vUv`. */
  quad(gl: WebGLRenderingContext, frag: string): KitQuad;
  /** addEventListener that is removed on unmount. */
  on<E extends Event = Event>(
    target: EventTarget,
    type: string,
    fn: (e: E) => void,
    opts?: AddEventListenerOptions | boolean
  ): void;
  /** A new element, appended to `parent` (the stage by default). */
  el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, parent?: HTMLElement): HTMLElementTagNameMap[K];
  /** Adds a stylesheet once per page, under `id`. Prefix every selector with something unique to the component. */
  css(id: string, css: string): void;
  /** setTimeout that is cleared on unmount. */
  timeout(fn: () => void, ms: number): void;
  /** Runs `fn` on unmount. */
  cleanup(fn: () => void): void;
}

const kitClamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const kitLerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Frame-rate independent easing of `a` toward `b`. */
const kitSmooth = (a: number, b: number, rate: number, dt: number) => b + (a - b) * Math.exp(-rate * dt);
/** A seeded random number generator: returns 0..1. */
function kitRand(seed = 1): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 1e9) / 1e9;
  };
}

/** A colour's red, green and blue, 0..255. Takes "#rgb" or "#rrggbb"; anything else is black. */
function kitRgb(hex: string): [number, number, number] {
  let s = hex.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(s)) s = s.replace(/./g, "$&$&");
  const n = /^[0-9a-f]{6}$/i.test(s) ? parseInt(s, 16) : 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
/** "#rrggbb" from red, green and blue, 0..255. */
function kitHex(r: number, g: number, b: number): string {
  return "#" + [r, g, b].map((c) => Math.round(kitClamp(c, 0, 255)).toString(16).padStart(2, "0")).join("");
}
/** Between two colours: t = 0 gives `a`, 1 gives `b`. */
function kitMix(a: string, b: string, t: number): string {
  const x = kitRgb(a);
  const y = kitRgb(b);
  return kitHex(kitLerp(x[0], y[0], t), kitLerp(x[1], y[1], t), kitLerp(x[2], y[2], t));
}
/** Lighter toward white (amount 0..1) or darker toward black (amount -1..0). */
function kitShade(hex: string, amount: number): string {
  return amount >= 0 ? kitMix(hex, "#ffffff", amount) : kitMix(hex, "#000000", -amount);
}
/** "rgba(…)" of a colour at some opacity, for canvas fills and CSS. */
function kitAlpha(hex: string, alpha: number): string {
  const [r, g, b] = kitRgb(hex);
  return `rgba(${r},${g},${b},${kitClamp(alpha)})`;
}
/** A colour as 0..1 floats, for a WebGL uniform (gl.uniform3f(loc, ...kitGl(hex))). */
function kitGl(hex: string): [number, number, number] {
  const [r, g, b] = kitRgb(hex);
  return [r / 255, g / 255, b / 255];
}

function kitMount(stage: HTMLElement, setup: (kit: Kit) => KitApi | void): () => void {
  const cleanups: (() => void)[] = [];
  const resizers: (() => void)[] = [];
  const contexts: WebGLRenderingContext[] = [];
  let alive = true;

  const fitCanvas = (canvas: HTMLCanvasElement, maxDpr: number, view: KitView) => {
    const r = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    view.w = Math.max(1, r.width);
    view.h = Math.max(1, r.height);
    view.dpr = dpr;
    canvas.width = Math.max(1, Math.round(view.w * dpr));
    canvas.height = Math.max(1, Math.round(view.h * dpr));
  };

  const newCanvas = (parent?: HTMLElement) => {
    const canvas = document.createElement("canvas");
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;";
    (parent ?? stage).appendChild(canvas);
    cleanups.push(() => canvas.remove());
    return canvas;
  };

  const kit: Kit = {
    stage,
    reduced: typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,

    canvas2d(opts = {}) {
      const canvas = newCanvas(opts.parent);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("kinetixUI: no 2D canvas");
      const listeners: ((v: KitView2D) => void)[] = [];
      const view: KitView2D = {
        canvas,
        ctx,
        w: 1,
        h: 1,
        dpr: 1,
        onResize(fn) {
          listeners.push(fn);
          fn(view);
        },
      };
      const fit = () => {
        fitCanvas(canvas, opts.maxDpr ?? 2, view);
        ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
        listeners.forEach((fn) => fn(view));
      };
      resizers.push(fit);
      fit();
      return view;
    },

    canvasGL(opts = {}) {
      const canvas = newCanvas(opts.parent);
      const attrs: WebGLContextAttributes = { antialias: true, alpha: opts.alpha ?? false, premultipliedAlpha: false };
      const gl = (canvas.getContext("webgl", attrs) ||
        canvas.getContext("experimental-webgl", attrs)) as WebGLRenderingContext | null;
      if (!gl) throw new Error("kinetixUI: WebGL isn't available");
      contexts.push(gl);
      const listeners: ((v: KitViewGL) => void)[] = [];
      const view: KitViewGL = {
        canvas,
        gl,
        w: 1,
        h: 1,
        dpr: 1,
        onResize(fn) {
          listeners.push(fn);
          fn(view);
        },
      };
      const fit = () => {
        fitCanvas(canvas, opts.maxDpr ?? 2, view);
        gl.viewport(0, 0, canvas.width, canvas.height);
        listeners.forEach((fn) => fn(view));
      };
      resizers.push(fit);
      fit();
      return view;
    },

    pointer(el = stage) {
      const p: KitPointer = { x: -9999, y: -9999, inside: false, down: false, vx: 0, vy: 0, moved: 0 };
      let lastT = 0;
      const at = (e: PointerEvent): [number, number] => {
        const r = el.getBoundingClientRect();
        return [e.clientX - r.left, e.clientY - r.top];
      };
      kit.on<PointerEvent>(el, "pointermove", (e) => {
        const [x, y] = at(e);
        const now = performance.now();
        const dt = Math.max(1, now - (lastT || now - 16)) / 1000;
        if (p.inside) {
          p.vx = (x - p.x) / dt;
          p.vy = (y - p.y) / dt;
          p.moved += Math.hypot(x - p.x, y - p.y);
        }
        p.x = x;
        p.y = y;
        p.inside = true;
        lastT = now;
      });
      kit.on<PointerEvent>(el, "pointerenter", (e) => {
        [p.x, p.y] = at(e);
        p.inside = true;
        lastT = performance.now();
      });
      kit.on<PointerEvent>(el, "pointerleave", () => {
        p.inside = false;
        p.vx = p.vy = 0;
      });
      kit.on<PointerEvent>(el, "pointerdown", (e) => {
        [p.x, p.y] = at(e);
        p.inside = true;
        p.down = true;
        try {
          el.setPointerCapture(e.pointerId);
        } catch {
          // capture isn't available for this pointer
        }
      });
      const up = () => (p.down = false);
      kit.on(el, "pointerup", up);
      kit.on(el, "pointercancel", up);
      return p;
    },

    quad(gl, frag) {
      const vs = "attribute vec2 aPos; varying vec2 vUv; void main(){ vUv = aPos*0.5+0.5; gl_Position = vec4(aPos,0.,1.); }";
      const compile = (type: number, src: string) => {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
        return s;
      };
      const program = gl.createProgram()!;
      gl.attachShader(program, compile(gl.VERTEX_SHADER, vs));
      gl.attachShader(program, compile(gl.FRAGMENT_SHADER, frag));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(program));
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(program, "aPos");
      const cache = new Map<string, WebGLUniformLocation | null>();
      return {
        program,
        u(name) {
          if (!cache.has(name)) cache.set(name, gl.getUniformLocation(program, name));
          return cache.get(name)!;
        },
        draw() {
          gl.useProgram(program);
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.enableVertexAttribArray(loc);
          gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        },
      };
    },

    on(target, type, fn, opts) {
      const listener = fn as EventListener;
      target.addEventListener(type, listener, opts);
      cleanups.push(() => target.removeEventListener(type, listener, opts));
    },

    el(tag, className, parent) {
      const node = document.createElement(tag);
      if (className) node.className = className;
      (parent ?? stage).appendChild(node);
      cleanups.push(() => node.remove());
      return node;
    },

    css(id, css) {
      const key = `kinetix-kit-${id}`;
      if (document.getElementById(key)) return;
      const tag = document.createElement("style");
      tag.id = key;
      tag.textContent = css;
      document.head.appendChild(tag);
    },

    timeout(fn, ms) {
      const id = setTimeout(() => alive && fn(), ms);
      cleanups.push(() => clearTimeout(id));
    },

    cleanup(fn) {
      cleanups.push(fn);
    },
  };

  let api: KitApi = {};
  try {
    api = setup(kit) || {};
  } catch (err) {
    console.warn(err);
  }

  // Run frames only while on screen and the tab is in front.
  let visible = true;
  const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { rootMargin: "80px" });
  io.observe(stage);
  // A hidden stage (display: none) measures 0 × 0: keep the last layout until it shows again.
  const ro = new ResizeObserver(() => {
    const r = stage.getBoundingClientRect();
    if (r.width >= 1 && r.height >= 1) resizers.forEach((fit) => fit());
  });
  ro.observe(stage);

  let raf = 0;
  let last = performance.now();
  let t = 0;
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (!visible || document.hidden || !api.frame) return;
    t += dt;
    try {
      api.frame(t, dt);
    } catch (err) {
      console.warn(err);
      api.frame = undefined;
    }
  };
  raf = requestAnimationFrame(tick);

  return () => {
    alive = false;
    cancelAnimationFrame(raf);
    io.disconnect();
    ro.disconnect();
    try {
      api.destroy?.();
    } catch (err) {
      console.warn(err);
    }
    // Hand the GPU contexts back now instead of waiting for garbage collection.
    contexts.forEach((gl) => gl.getExtension("WEBGL_lose_context")?.loseContext());
    cleanups.reverse().forEach((fn) => fn());
  };
}
// kinetix:kit:end

export { kitAlpha, kitClamp, kitGl, kitHex, kitLerp, kitMix, kitMount, kitRand, kitRgb, kitShade, kitSmooth };
export type { Kit, KitApi, KitPointer, KitQuad, KitView2D, KitViewGL };
