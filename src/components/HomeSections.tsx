"use client";

import { useRef, type CSSProperties, type PointerEvent } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { ANIMATIONS } from "@/lib/animations";
import { KIT_DEMOS, KIT_SECTIONS } from "@/lib/kit";
import { SHAPE_LIBRARY } from "@/lib/lab/scene";
import { LAB_TEMPLATES } from "@/lib/lab/templates";
import { Accent, EASE, Eyebrow, SectionTitle, accentVars, reveal } from "@/components/sectionKit";
import { AuraOrb } from "@/components/AuraOrb";

/** Each animation category once, in the order the gallery shows them. */
const CATEGORIES = Array.from(new Set(ANIMATIONS.map((a) => a.category)));

/**
 * One bubble per part of the site. x, y and size are in cqw (hundredths of the cluster's width) for screens from
 * md up, where the bubbles sit side by side and overlap; depth is how far one drifts with the pointer.
 */
const PARTS = [
  {
    count: ANIMATIONS.length,
    title: "Animations",
    body: "WebGL scenes with their own maths: liquid metal, aurora, a black hole, rain on glass",
    tags: CATEGORIES.slice(0, 3),
    href: "/components/",
    cta: "Browse",
    color: "var(--b1)",
    x: 6,
    y: 6,
    size: 38,
    depth: 10,
    delay: 0,
  },
  {
    count: KIT_DEMOS.length,
    title: "Interactive components",
    body: "Photos that develop, shutters that open, magnets you drag",
    tags: KIT_SECTIONS.slice(0, 3).map((s) => s.kind),
    href: `/components/#${KIT_SECTIONS[0].id}`,
    cta: "Try them",
    color: "var(--b2)",
    x: 35,
    y: 1,
    size: 31,
    depth: 22,
    delay: -5,
  },
  {
    count: LAB_TEMPLATES.length,
    title: "Lab templates",
    body: `Start from a template, add any of ${SHAPE_LIBRARY.length} shapes and copy it as an animated SVG`,
    tags: ["Shapes", "Colour mixer", "SVG"],
    href: "/lab/",
    cta: "Open the Lab",
    color: "var(--b3)",
    x: 57,
    y: 9,
    size: 36,
    depth: 14,
    delay: -10,
  },
];

/** Small bubbles drifting around and over the big ones, in cqw like PARTS. */
const SPECKS = [
  { x: 33, y: 33, size: 7, color: "var(--b1)", depth: 34, delay: -3 },
  { x: 57, y: 2, size: 4, color: "var(--b3)", depth: 40, delay: -8 },
  { x: 2, y: 2, size: 3, color: "var(--b2)", depth: 28, delay: -1 },
  { x: 90, y: 4, size: 5, color: "var(--b2)", depth: 30, delay: -12 },
  { x: 54, y: 40, size: 3.5, color: "var(--b2)", depth: 44, delay: -6 },
  { x: 25, y: 41, size: 2.5, color: "var(--b3)", depth: 50, delay: -9 },
];

const EXTRAS = [
  { title: "Copy component", body: "One .tsx file with your colours baked in. React only" },
  { title: "Copy for AI", body: "A ready prompt with setup steps, props and the code" },
  { title: "Every colour", body: "Pick each colour it draws with, or start from a preset" },
  { title: "Copy link", body: "A link that reopens your exact look" },
  { title: "Follows the cursor", body: "Every shader reacts to the pointer" },
  { title: "Reduce motion", body: "Holds still for people who ask their device to" },
];

/** Where a bubble sits: stacked and overlapping on phones, placed in the cluster from md up. */
function placeStyle(p: { x: number; y: number; size: number; depth: number }): CSSProperties {
  return { "--x": `${p.x}cqw`, "--y": `${p.y}cqw`, "--s": `${p.size}cqw`, "--d": p.depth } as CSSProperties;
}

/**
 * Moves with the pointer by its --d, from the cluster's --mx and --my (-1 to 1). Uses `translate`, not `transform`,
 * so it adds to any other offset. Written out in full twice because Tailwind only sees whole class names.
 */
const PARALLAX =
  "[transition:translate_900ms_cubic-bezier(0.22,1,0.36,1)] [translate:calc(var(--mx,0)*var(--d)*1px)_calc(var(--my,0)*var(--d)*1px)]";
const PARALLAX_MD =
  "md:[transition:translate_900ms_cubic-bezier(0.22,1,0.36,1)] md:[translate:calc(var(--mx,0)*var(--d)*1px)_calc(var(--my,0)*var(--d)*1px)]";

function WhatsInside() {
  const cluster = useRef<HTMLDivElement>(null);

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const el = cluster.current;
    if (!el || e.pointerType !== "mouse") return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
    el.style.setProperty("--my", (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
  };
  const onLeave = () => {
    cluster.current?.style.setProperty("--mx", "0");
    cluster.current?.style.setProperty("--my", "0");
  };

  return (
    <section id="whats-inside" className="mx-auto w-full max-w-[1220px] scroll-mt-6 px-5 pb-24 pt-24 sm:px-8 sm:pt-32">
      <motion.div {...reveal} className="max-w-[620px]">
        <Eyebrow>What&apos;s inside</Eyebrow>
        <SectionTitle>
          Live pieces you tune, <Accent>then copy</Accent>
        </SectionTitle>
        <p className="mt-4 text-[16px] leading-relaxed text-zinc-400">
          Every piece runs right in the page. Change its colours and motion until it fits your project, then take
          the code with you.
        </p>
      </motion.div>

      {/* The bubbles: screen-blended, so where two overlap their light adds up. */}
      <motion.div
        {...reveal}
        ref={cluster}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        className="relative isolate mt-10 flex flex-col items-center [container-type:inline-size] md:mt-6 md:block md:aspect-[100/47]"
      >
        {SPECKS.map((s, i) => (
          <div
            key={i}
            aria-hidden
            style={placeStyle(s)}
            className={`pointer-events-none absolute left-[var(--x)] top-[var(--y)] hidden aspect-square w-[var(--s)] mix-blend-screen md:block ${PARALLAX}`}
          >
            <AuraOrb color={s.color} delay={s.delay} soft />
          </div>
        ))}

        {PARTS.map((p, i) => (
          <div
            key={p.title}
            style={placeStyle(p)}
            className={`relative w-[min(88vw,340px)] mix-blend-screen md:absolute md:left-[var(--x)] md:top-[var(--y)] md:w-[var(--s)] ${
              i > 0 ? "-mt-14 md:mt-0" : ""
            } ${i === 1 ? "self-end sm:self-center sm:translate-x-16 md:translate-x-0" : i === 2 ? "self-start sm:self-center sm:-translate-x-12 md:translate-x-0" : ""} ${PARALLAX_MD}`}
          >
            <Link
              href={p.href}
              className="group relative block aspect-square rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-4 focus-visible:ring-offset-[#120F16]"
            >
              <AuraOrb color={p.color} delay={p.delay} />
              <span className="absolute inset-[15%] flex flex-col items-center justify-center text-center">
                <span className="font-sans text-[64px] font-medium leading-none tracking-[-0.05em] text-white tabular-nums md:text-[clamp(44px,7.6cqw,92px)]">
                  {p.count}
                </span>
                <span className="mt-2 text-[17px] font-medium tracking-tight text-white md:text-[clamp(14px,1.6cqw,19px)]">
                  {p.title}
                </span>
                <span className="mt-2 max-w-[26ch] text-[13px] leading-snug text-white/60 md:text-[clamp(12px,1.15cqw,14px)]">
                  {p.body}
                </span>
                <span className="mt-3 font-mono text-[11px] text-white/45 md:text-[clamp(10px,0.95cqw,12px)]">
                  {p.tags.join(" · ")}
                </span>
                <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.06] px-3 py-1.5 text-[12px] font-medium text-white transition-colors group-hover:border-white/40 group-hover:bg-white/[0.14]">
                  {p.cta}
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </span>
            </Link>
          </div>
        ))}
      </motion.div>

      <motion.div {...reveal} className="mt-16 md:mt-12">
        <p className="text-[14px] text-zinc-500">Every piece comes with</p>
        <ul className="mt-5 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
          {EXTRAS.map(({ title, body }) => (
            <li key={title} className={`border-t border-[color:var(--a-18)] pt-4 ${EASE}`}>
              <p className="text-[15px] font-medium text-white">{title}</p>
              <p className="mt-1 text-[14px] leading-relaxed text-zinc-500">{body}</p>
            </li>
          ))}
        </ul>
      </motion.div>
    </section>
  );
}

/**
 * Everything under the homepage hero, in the colours of the scene on show: `accent` for text and lines, `aura` for
 * the bubbles. Both are #rrggbb colours.
 */
export function HomeSections({ accent, aura }: { accent: string; aura: readonly [string, string, string] }) {
  return (
    <div className="kx-aura relative" style={accentVars(accent, aura)}>
      {/* A soft glow of the scene's colour where the hero ends, so the sections read as part of the same page. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[900px] bg-[color:var(--a)] opacity-[0.16] transition-colors duration-700 [mask-image:radial-gradient(ellipse_60%_55%_at_50%_0%,black,transparent)]"
      />
      <div className="relative">
        <WhatsInside />
      </div>
    </div>
  );
}
