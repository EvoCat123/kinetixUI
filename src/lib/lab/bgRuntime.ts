/**
 * The drawing code every Lab background shares.
 *
 * Everything between the kinetix:bg-runtime markers is pasted, as-is, into each copied background, so the live
 * preview and the copied file run the same code. Keep that region self-contained: no imports, browser APIs only.
 */

// kinetix:bg-runtime:start
/** What a background reads each frame. Change the fields at any time: the canvas eases to the new values. */
interface BgConfig {
  /** Colours as 0–1 RGB triples, one after another (up to 8 colours). */
  colors: number[];
  /** The background's own controls, in the order its shader reads them (up to 20). */
  params: number[];
  /** Exposure, contrast, saturation, hue (degrees), vignette, grain. */
  finish: number[];
  speed: number;
  paused: boolean;
  /** Resolution, 0.25–1. Lower is lighter on the GPU. */
  scale: number;
}

interface BgHandle {
  stop(): void;
  /** The current picture as a PNG data URL. */
  snapshot(): string;
}

const BG_VERT = "#version 300 es\nin vec2 a_pos;\nvoid main() {\n  gl_Position = vec4(a_pos, 0.0, 1.0);\n}\n";
const BG_PARAMS = 20;
const BG_COLORS = 8;

function bgPad(src: number[], n: number): Float32Array {
  const out = new Float32Array(n);
  for (let i = 0; i < n && i < src.length; i++) out[i] = src[i];
  return out;
}

/**
 * Runs a background shader on a canvas: fills its box, eases every colour and value change, follows the pointer,
 * stands still for people who ask for reduced motion, and lowers its resolution when the device can't keep up.
 */
function startBackground(canvas: HTMLCanvasElement, frag: string, cfg: BgConfig): BgHandle {
  const none: BgHandle = { stop() {}, snapshot: () => "" };
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false });
  if (!gl) return none;

  const compile = (type: number, src: string) => {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      if (!gl.isContextLost()) console.error("[kinetixUI] background shader failed:\n" + gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  };
  const vs = compile(gl.VERTEX_SHADER, BG_VERT);
  const fs = compile(gl.FRAGMENT_SHADER, frag);
  const prog = gl.createProgram();
  if (!vs || !fs || !prog) return none;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.bindAttribLocation(prog, 0, "a_pos");
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.error("[kinetixUI] background shader failed to link:\n" + gl.getProgramInfoLog(prog));
    return none;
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
    v: u("u_v"),
    col: u("u_col"),
    fin: u("u_fin"),
  };

  const cur = {
    colors: bgPad(cfg.colors, BG_COLORS * 3),
    params: bgPad(cfg.params, BG_PARAMS),
    finish: bgPad(cfg.finish, 6),
    speed: cfg.speed,
  };
  const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
  const onMove = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return;
    pointer.tx = Math.min(1.2, Math.max(-0.2, (e.clientX - r.left) / r.width));
    pointer.ty = Math.min(1.2, Math.max(-0.2, 1 - (e.clientY - r.top) / r.height));
  };
  window.addEventListener("pointermove", onMove, { passive: true });
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

  let quality = 1;
  let time = 0;
  let clock = 0;
  let last = performance.now();
  let frames = 0;
  let slow = 0;
  let raf = 0;

  const size = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * Math.min(1, Math.max(0.25, cfg.scale)) * quality;
    let w = Math.max(1, canvas.clientWidth * dpr);
    let h = Math.max(1, canvas.clientHeight * dpr);
    const cap = Math.min(1, Math.sqrt(2200000 / (w * h)));
    w = Math.round(w * cap);
    h = Math.round(h * cap);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  };

  const draw = () => {
    size();
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(loc.res, canvas.width, canvas.height);
    gl.uniform1f(loc.time, time);
    gl.uniform1f(loc.clock, clock);
    gl.uniform2f(loc.mouse, pointer.x, pointer.y);
    gl.uniform1fv(loc.v, cur.params);
    gl.uniform3fv(loc.col, cur.colors);
    gl.uniform1fv(loc.fin, cur.finish);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    const k = 1 - Math.exp(-dt * 9);
    const ease = (into: Float32Array, src: number[]) => {
      for (let i = 0; i < into.length; i++) into[i] += ((src[i] ?? into[i]) - into[i]) * k;
    };
    ease(cur.colors, cfg.colors);
    ease(cur.params, cfg.params);
    ease(cur.finish, cfg.finish);
    cur.speed += (cfg.speed - cur.speed) * k;
    const still = cfg.paused || motion.matches;
    if (!still) {
      time += dt * cur.speed;
      clock = (clock + dt) % 1000;
    }
    const f = 1 - Math.exp(-dt * 2.5);
    pointer.x += (pointer.tx - pointer.x) * f;
    pointer.y += (pointer.ty - pointer.y) * f;

    // Drop resolution when frames run slow; raise it again when they don't.
    frames++;
    if (dt > 1 / 40) slow++;
    if (frames >= 50) {
      if (slow > 25 && quality > 0.5) quality = Math.max(0.5, quality - 0.15);
      else if (slow < 3 && quality < 1) quality = Math.min(1, quality + 0.1);
      frames = 0;
      slow = 0;
    }
    draw();
  };
  raf = requestAnimationFrame(frame);

  return {
    stop() {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteBuffer(buf);
    },
    snapshot() {
      draw();
      return canvas.toDataURL("image/png");
    },
  };
}
// kinetix:bg-runtime:end

export { BG_COLORS, BG_PARAMS, startBackground };
export type { BgConfig, BgHandle };
