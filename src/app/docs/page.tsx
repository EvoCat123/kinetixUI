import type { Metadata } from "next";
import { AuraOrb } from "@/components/AuraOrb";
import { InstallGuide } from "@/components/InstallGuide";
import { SiteHeader } from "@/components/SiteHeader";
import { accentVars } from "@/components/sectionKit";
import { HOME_SCENES } from "@/lib/homeScenes";

export const metadata: Metadata = {
  title: "Docs — kinetixUI",
  description:
    "How to put a kinetixUI piece in your project: copy one React file, paste it in, render it. Steps for Next.js and Vite.",
};

/** The Docs page wears Cherry Blossom's colours, the scene everyone sees first on the homepage. */
const SCENE = HOME_SCENES[0];

/** Bubbles glowing behind the top of the page, overlapping like the ones on the homepage. */
const BUBBLES = [
  { color: "var(--b1)", className: "-right-[8%] -top-[220px] w-[520px]", delay: 0 },
  { color: "var(--b2)", className: "right-[20%] -top-[90px] w-[250px]", delay: -6 },
  { color: "var(--b3)", className: "-right-[2%] top-[230px] w-[190px]", delay: -11 },
  { color: "var(--b2)", className: "right-[36%] top-[90px] w-[48px]", delay: -3, soft: true },
];

export default function DocsPage() {
  return (
    <div
      className="kx-aura relative isolate min-h-screen overflow-hidden bg-[#120F16] text-zinc-100"
      style={accentVars(SCENE.accent, SCENE.aura)}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[700px] bg-[color:var(--a)] opacity-[0.12] [mask-image:radial-gradient(ellipse_70%_60%_at_70%_0%,black,transparent)]"
      />
      <div aria-hidden className="pointer-events-none absolute inset-0 hidden opacity-70 md:block">
        {BUBBLES.map((b, i) => (
          <div key={i} className={`absolute aspect-square mix-blend-screen ${b.className}`}>
            <AuraOrb color={b.color} delay={b.delay} soft={b.soft} />
          </div>
        ))}
      </div>

      <div className="relative">
        <SiteHeader current="docs" accent={SCENE.accent} />
        <InstallGuide />
      </div>
    </div>
  );
}
