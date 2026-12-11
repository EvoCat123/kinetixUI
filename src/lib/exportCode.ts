import { gradientWavesSource as componentRaw } from "@/generated/gradientWavesSource";

export interface WaveConfig {
  bg: string;
  colors: [string, string, string];
  amplitude: number;
  swell: number;
  lightAngle: number;
  speed: number;
}

const START = "// kinetix:defaults:start";
const END = "// kinetix:defaults:end";

/** Values formatted the way they appear in copied code. */
function fmt(cfg: WaveConfig) {
  return {
    bg: JSON.stringify(cfg.bg),
    colors: `[${cfg.colors.map((c) => JSON.stringify(c)).join(", ")}]`,
    amplitude: cfg.amplitude.toFixed(1),
    swell: String(Math.round(cfg.swell)),
    lightAngle: String(Math.round(cfg.lightAngle)),
    speed: cfg.speed.toFixed(2),
  };
}

/** The full GradientWaves.tsx file, with the visitor's values baked in as defaults. */
export function buildComponentSource(cfg: WaveConfig): string {
  const start = componentRaw.indexOf(START);
  const end = componentRaw.indexOf(END);
  if (start === -1 || end === -1 || end < start) {
    throw new Error("GradientWaves.tsx is missing its kinetix:defaults markers");
  }
  const v = fmt(cfg);
  const defaults =
    `const DEFAULTS = { bg: ${v.bg}, colors: ${v.colors} as [string, string, string], ` +
    `amplitude: ${v.amplitude}, swell: ${v.swell}, lightAngle: ${v.lightAngle}, speed: ${v.speed} };`;
  return (
    componentRaw.slice(0, start + START.length) + "\n" + defaults + "\n" + componentRaw.slice(end)
  );
}

/** A Hero.tsx showing how to place the waves on a page. */
export function buildUsageSnippet(cfg: WaveConfig): string {
  const v = fmt(cfg);
  return `import { GradientWaves } from "./GradientWaves";

export default function Hero() {
  return (
    <section style={{ position: "relative", height: "100vh" }}>
      <GradientWaves
        bg=${v.bg}
        colors={${v.colors}}
        amplitude={${v.amplitude}}
        swell={${v.swell}}
        lightAngle={${v.lightAngle}}
        speed={${v.speed}}
      />
    </section>
  );
}
`;
}
