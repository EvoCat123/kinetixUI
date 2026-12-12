import type { KitDemo, KitSection } from "@/lib/kit";
import { kitColorsName, withKitColors } from "@/lib/kitColors";

const START = "// kinetix:kit:start";
const END = "// kinetix:kit:end";
const SITE_URL = "https://evocat123.github.io/kinetixUI/";
/** The one line every kit component uses to bring in the shared runtime. */
const RUNTIME_IMPORT = /^import \{[^}]*\} from "@\/lib\/kitRuntime";[ \t]*\n/m;

/** The shared runtime, exactly as it runs on the site. */
export function kitRuntimeCode(runtimeSource: string): string {
  const start = runtimeSource.indexOf(START);
  const end = runtimeSource.indexOf(END);
  if (start === -1 || end === -1 || end < start) {
    throw new Error("kitRuntime.ts is missing its kinetix:kit markers");
  }
  return runtimeSource.slice(start + START.length, end).trim();
}

/**
 * The component file as it is on the site, with the runtime pasted in where it was imported: React only. With
 * `colors` (from its name, e.g. GoldFoilTicket), those become its defaults, so it looks the way it was set up here.
 */
export function buildKitComponent(
  componentSource: string,
  runtimeSource: string,
  colors?: { componentName: string; values: Record<string, string> }
): string {
  if (!RUNTIME_IMPORT.test(componentSource)) {
    throw new Error('A kit component must import the runtime in one `import { … } from "@/lib/kitRuntime";` line');
  }
  const runtime = kitRuntimeCode(runtimeSource);
  if (colors) componentSource = withKitColors(componentSource, colors.componentName, colors.values);
  // A function replacement, so "$" in the runtime is never read as a pattern.
  return componentSource.replace(RUNTIME_IMPORT, () => `\n// ---- kinetixUI runtime (shared by every kit component) ----\n${runtime}\n// ---- end of runtime ----\n`);
}

/** A component's own page on the live site. */
export function kitPageUrl(demo: KitDemo): string {
  return `${SITE_URL}components/${demo.id}/`;
}

/** A prompt to paste into an AI coding assistant, with the component inside. */
export function buildKitAiPrompt(demo: KitDemo, section: KitSection, code: string): string {
  const name = demo.componentName;
  const sound = demo.sound ? " It plays sound with the Web Audio API, and only after someone presses play." : "";
  return `Add the "${demo.name}" component (${section.title}) from kinetixUI to my React project.

What it is: ${demo.description}${sound} It needs no packages besides React and works in Next.js, Vite or any React 18+ app. Everything is drawn in code, so there are no images to download; a font it uses beyond the system ones loads itself from Google Fonts.

Steps:
1. Create \`${name}.tsx\` in my components folder with exactly the code below. Keep the "use client" line; it makes it work in the Next.js App Router.
2. Render \`<${name} />\` inside an element that has a width and a height. It fills its parent and lays itself out to that size; about 600 × 460 px matches the kinetixUI site. For example:
   \`<div style={{ width: "100%", maxWidth: 640, height: 460 }}><${name} /></div>\`
3. Its props are described in \`${name}Props\` near the top of the file. Every one is optional.
4. Its colours are in \`${kitColorsName(name)}\` near the top; to change them, edit those or pass \`colors={{ … }}\` with any of them.
5. To start it over, change its React \`key\`.

See it live: ${kitPageUrl(demo)}

\`\`\`tsx
${code}\`\`\`
`;
}
