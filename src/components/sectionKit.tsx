import type { CSSProperties, ReactNode } from "react";
import { textOn } from "@/lib/color";

/** Pieces shared by the sections under the homepage hero and the Docs page. */

export const reveal = {
  initial: { opacity: 0, y: 16 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-80px" },
  transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] as const },
};

/**
 * The scene's colour at a few strengths, as CSS variables, so every border, number and button takes the colour of
 * the scene on show and eases to the next one when it changes. `aura` sets --b1, --b2 and --b3, the colours of the
 * glowing bubbles (registered in globals.css, so they ease too).
 */
export function accentVars(accent: string, aura?: readonly [string, string, string]): CSSProperties {
  return {
    "--a": accent,
    "--a-on": textOn(accent),
    "--a-05": `${accent}0d`,
    "--a-10": `${accent}1a`,
    "--a-18": `${accent}2e`,
    "--a-30": `${accent}4d`,
    "--a-50": `${accent}80`,
    ...(aura ? { "--b1": aura[0], "--b2": aura[1], "--b3": aura[2] } : {}),
  } as CSSProperties;
}

/** Colour classes that follow the scene, eased so a scene change washes over them. */
export const EASE = "transition-colors duration-700";
export const INLINE_CODE = `rounded bg-[color:var(--a-10)] px-1.5 py-0.5 font-mono text-[12.5px] text-zinc-100 ${EASE}`;

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className={`text-[14px] font-medium text-[color:var(--a)] ${EASE}`}>{children}</p>;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="mt-3 text-[34px] font-semibold leading-[1.05] tracking-[-0.035em] text-white sm:text-[48px]">
      {children}
    </h2>
  );
}

/** Words in a heading that take the scene's colour. */
export function Accent({ children }: { children: ReactNode }) {
  return <span className={`text-[color:var(--a)] ${EASE}`}>{children}</span>;
}
