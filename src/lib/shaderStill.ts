import { KX_TRAIL, kxCreateProgram, kxHexToRgb, type KxGL, type KxProgram, type KxValues } from "@/lib/shaderRuntime";

/**
 * Renders one still frame of a shader to an image, for the picker's thumbnails. Every thumbnail shares one small
 * offscreen canvas, so the page only ever runs two WebGL contexts: this one and the live stage.
 */
let canvas: HTMLCanvasElement | null = null;
let gl: KxGL | null = null;
const programs = new Map<string, KxProgram | null>();

function context(): KxGL | null {
  if (gl && !gl.isContextLost()) return gl;
  programs.clear();
  canvas = document.createElement("canvas");
  const attrs: WebGLContextAttributes = { alpha: false, antialias: false, preserveDrawingBuffer: true };
  gl = (canvas.getContext("webgl2", attrs) ?? canvas.getContext("webgl", attrs)) as KxGL | null;
  return gl;
}

/** A pointer that has just swept in from the left, so trails and ripples show in the still. */
function sweepTrail(x: number, y: number): Float32Array {
  const trail = new Float32Array(KX_TRAIL * 3);
  for (let i = 0; i < KX_TRAIL; i++) {
    const age = i / (KX_TRAIL - 1);
    trail[i * 3] = x - age * 0.32;
    trail[i * 3 + 1] = y - Math.sin(age * 2.6) * 0.12;
    trail[i * 3 + 2] = age;
  }
  return trail;
}

export function renderStill(frag: string, values: KxValues, width: number, height: number): string | null {
  if (typeof document === "undefined") return null;
  const g = context();
  if (!g || !canvas) return null;

  let program = programs.get(frag);
  if (program === undefined) {
    program = kxCreateProgram(g, frag);
    programs.set(frag, program);
  }
  if (!program) return null;

  canvas.width = width;
  canvas.height = height;
  const mouse: [number, number] = [0.66, 0.56];
  program.draw({
    width,
    height,
    time: 6 + values.speed * 2,
    clock: 3,
    mouse,
    mouseAmt: 0.85 * values.mouse,
    mouseVel: 0.3,
    trail: sweepTrail(mouse[0], mouse[1]),
    bg: kxHexToRgb(values.bg),
    c1: kxHexToRgb(values.colors[0]),
    c2: kxHexToRgb(values.colors[1]),
    c3: kxHexToRgb(values.colors[2]),
    params: values.params,
    grain: values.grain * 0.5,
    fade: 1,
  });
  return canvas.toDataURL("image/jpeg", 0.86);
}
