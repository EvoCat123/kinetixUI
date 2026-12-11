import { shaderRuntimeSource } from "@/generated/shaderRuntimeSource";
import {
  COMMON_PARAMS,
  formatValue,
  type AnimationDef,
  type ShaderConfig,
  type ShaderParam,
} from "@/lib/animations";

const START = "// kinetix:runtime:start";
const END = "// kinetix:runtime:end";
const SITE_URL = "https://evocat123.github.io/kinetixUI/animations/";

/** The shared drawing code, exactly as it runs on the site. */
function runtimeCode(): string {
  const start = shaderRuntimeSource.indexOf(START);
  const end = shaderRuntimeSource.indexOf(END);
  if (start === -1 || end === -1 || end < start) {
    throw new Error("shaderRuntime.ts is missing its kinetix:runtime markers");
  }
  return shaderRuntimeSource.slice(start + START.length, end).trim();
}

function paramValue(p: ShaderParam, cfg: ShaderConfig): string {
  return formatValue(cfg.params[p.key] ?? p.default, p.step);
}

/** The animation's four controls in shader order: the one for speed, then u_p.x, u_p.y, u_p.z. */
function slotKeys(anim: AnimationDef) {
  const bySlot = (slot: ShaderParam["slot"]) => anim.params.find((p) => p.slot === slot)?.key ?? "0";
  return { speed: bySlot("speed"), params: [bySlot(0), bySlot(1), bySlot(2)] };
}

/** `[string, string, string]`, one `string` per colour. */
function colorsType(cfg: ShaderConfig): string {
  return `[${cfg.colors.map(() => "string").join(", ")}]`;
}

/** "shadow, body, shine, glint": what each entry of `colors` paints. */
function colorNames(anim: AnimationDef): string {
  return anim.colorLabels
    .slice(1)
    .map((l) => l.toLowerCase())
    .join(", ");
}

/** The full component file, with the visitor's values baked in as defaults. */
export function buildShaderComponent(anim: AnimationDef, cfg: ShaderConfig): string {
  const name = anim.componentName;
  const colors = `[${cfg.colors.map((c) => JSON.stringify(c)).join(", ")}]`;
  const { mouse, grain } = COMMON_PARAMS;
  const slots = slotKeys(anim);

  const defaults = [
    `  bg: ${JSON.stringify(cfg.bg)},`,
    `  colors: ${colors} as ${colorsType(cfg)},`,
    ...anim.params.map((p) => `  ${p.key}: ${paramValue(p, cfg)},`),
    `  mouse: ${formatValue(cfg.mouse, mouse.step)},`,
    `  grain: ${formatValue(cfg.grain, grain.step)},`,
    `  autopilot: ${cfg.autopilot},`,
    `  paused: ${cfg.paused},`,
  ].join("\n");

  const props = [
    `  /** Background colour. */`,
    `  bg?: string;`,
    `  /** [${colorNames(anim)}] */`,
    `  colors?: ${colorsType(cfg)};`,
    ...anim.params.flatMap((p) => [`  /** ${p.doc}, ${p.min} – ${p.max} */`, `  ${p.key}?: number;`]),
    `  /** ${mouse.doc}, ${mouse.min} – ${mouse.max} */`,
    `  mouse?: number;`,
    `  /** ${grain.doc}, ${grain.min} – ${grain.max} */`,
    `  grain?: number;`,
    `  /** Drift on its own while the pointer is away */`,
    `  autopilot?: boolean;`,
    `  /** Hold the motion still */`,
    `  paused?: boolean;`,
    `  className?: string;`,
    `  style?: CSSProperties;`,
  ].join("\n");

  const propNames = ["bg", "colors", ...anim.params.map((p) => p.key), "mouse", "grain", "autopilot", "paused"];
  const destructure = propNames.map((k) => `  ${k} = DEFAULTS.${k},`).join("\n");

  return `"use client";

/**
 * ${name} — ${anim.description}
 * By kinetixUI. Needs only React. It fills its parent, so give the parent a height.
 * ${SITE_URL}
 */

import { useEffect, useRef, type CSSProperties } from "react";

const DEFAULTS = {
${defaults}
};

export interface ${name}Props {
${props}
}

const FRAG = \`${anim.frag}\`;

${runtimeCode()}

export function ${name}({
${destructure}
  className,
  style,
}: ${name}Props) {
  const canvasRef = useKinetixShader(FRAG, {
    bg,
    colors,
    speed: ${slots.speed},
    params: [${slots.params.join(", ")}],
    mouse,
    grain,
    autopilot,
    paused,
  });

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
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

export default ${name};
`;
}

/** A Hero.tsx showing how to place the component on a page. */
export function buildShaderUsage(anim: AnimationDef, cfg: ShaderConfig): string {
  const name = anim.componentName;
  const colors = `[${cfg.colors.map((c) => JSON.stringify(c)).join(", ")}]`;
  const lines = [
    `bg=${JSON.stringify(cfg.bg)}`,
    `colors={${colors}}`,
    ...anim.params.map((p) => `${p.key}={${paramValue(p, cfg)}}`),
    `mouse={${formatValue(cfg.mouse, COMMON_PARAMS.mouse.step)}}`,
    `grain={${formatValue(cfg.grain, COMMON_PARAMS.grain.step)}}`,
  ];
  if (!cfg.autopilot) lines.push(`autopilot={false}`);
  if (cfg.paused) lines.push(`paused`);
  return `import { ${name} } from "./${name}";

export default function Hero() {
  return (
    <section style={{ position: "relative", height: "100vh" }}>
      <${name}
${lines.map((l) => `        ${l}`).join("\n")}
      />
    </section>
  );
}
`;
}

/** A prompt to paste into an AI coding assistant, with the component inside. */
export function buildAiPrompt(anim: AnimationDef, cfg: ShaderConfig): string {
  const name = anim.componentName;
  const { mouse, grain } = COMMON_PARAMS;
  const propLines = [
    `- \`bg\` (string): background colour. Now ${cfg.bg}.`,
    `- \`colors\` (${colorsType(cfg)}): ${colorNames(anim)}. Now ${cfg.colors.join(", ")}.`,
    ...anim.params.map((p) => `- \`${p.key}\` (${p.min} – ${p.max}): ${p.doc}. Now ${paramValue(p, cfg)}.`),
    `- \`mouse\` (${mouse.min} – ${mouse.max}): ${mouse.doc}. Now ${formatValue(cfg.mouse, mouse.step)}.`,
    `- \`grain\` (${grain.min} – ${grain.max}): ${grain.doc}. Now ${formatValue(cfg.grain, grain.step)}.`,
    `- \`autopilot\` (boolean): drift on its own while the pointer is away. Now ${cfg.autopilot}.`,
    `- \`paused\` (boolean): hold the motion still. Now ${cfg.paused}.`,
    "- `className`, `style`: passed to the canvas.",
  ];

  return `Add the "${anim.name}" animated background from kinetixUI to my React project.

What it is: ${anim.description} It is a single WebGL canvas (WebGL1 and WebGL2), runs at 60fps, holds still when the device asks for reduced motion, and needs no packages besides React.

Steps:
1. Create \`${name}.tsx\` in my components folder with exactly the code below. Keep the "use client" line; it makes it work in the Next.js App Router.
2. Render \`<${name} />\` inside an element that has a height. It fills its parent. For a full-screen hero:
   \`<section style={{ position: "relative", height: "100vh" }}><${name} /></section>\`
3. To put content on top, give it \`style={{ position: "absolute", inset: 0 }}\` and place the content in a sibling with \`position: relative\` and a higher \`z-index\`.

Every prop is optional; the defaults are already set to the look I tuned:
${propLines.join("\n")}

\`\`\`tsx
${buildShaderComponent(anim, cfg)}\`\`\`
`;
}
