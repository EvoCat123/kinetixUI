"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Bot, Check, Copy, Heart, Layers, Link2, MousePointerClick, Palette, Sparkles } from "lucide-react";
import { ANIMATIONS } from "@/lib/animations";
import { copyText } from "@/lib/copyText";
import { KIT_DEMOS, KIT_SECTIONS } from "@/lib/kit";
import { SHAPE_LIBRARY } from "@/lib/lab/scene";
import { LAB_TEMPLATES } from "@/lib/lab/templates";

/** Each animation category once, in the order the gallery shows them. */
const CATEGORIES = Array.from(new Set(ANIMATIONS.map((a) => a.category)));

const reveal = {
  initial: { opacity: 0, y: 16 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-80px" },
  transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] as const },
};

function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="font-mono text-[12px] uppercase tracking-[0.18em] text-zinc-500">{children}</p>;
}

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="mt-3 text-[32px] font-bold leading-[1.08] tracking-[-0.03em] text-white sm:text-[44px]">{children}</h2>
  );
}

/** A card for one part of the site: a count, what it is, a few names from it and a link to it. */
function PartCard({
  count,
  title,
  body,
  tags,
  href,
  cta,
}: {
  count: string;
  title: string;
  body: string;
  tags: string[];
  href: string;
  cta: string;
}) {
  return (
    <Link
      href={href}
      className="group flex flex-col rounded-2xl border border-white/10 bg-white/[0.03] p-6 transition-colors hover:border-white/20 hover:bg-white/[0.05] sm:p-7"
    >
      <span className="font-mono text-[44px] font-semibold leading-none tracking-[-0.04em] text-white">{count}</span>
      <h3 className="mt-4 text-[19px] font-semibold tracking-tight text-white">{title}</h3>
      <p className="mt-2 text-[14px] leading-relaxed text-zinc-400">{body}</p>
      <ul className="mt-5 flex flex-wrap gap-1.5">
        {tags.map((t) => (
          <li key={t} className="rounded-full border border-white/10 px-2.5 py-1 text-[12px] text-zinc-300">
            {t}
          </li>
        ))}
      </ul>
      <span className="mt-auto inline-flex items-center gap-1.5 pt-6 text-[13px] font-medium text-white">
        {cta}
        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}

const EXTRAS = [
  { icon: Copy, title: "Copy component", body: "One .tsx file with your colours baked in. React only." },
  { icon: Bot, title: "Copy for AI", body: "A ready prompt with setup steps, props and the code." },
  { icon: Palette, title: "Every colour", body: "Pick each colour it draws with, or start from a preset." },
  { icon: Link2, title: "Copy link", body: "A link that reopens your exact look." },
  { icon: MousePointerClick, title: "Follows the cursor", body: "Every shader reacts to the pointer." },
  { icon: Heart, title: "Reduce motion", body: "Holds still for people who ask their device to." },
];

export function WhatsInside() {
  const kitKinds = KIT_SECTIONS.map((s) => s.kind);
  return (
    <section id="whats-inside" className="mx-auto w-full max-w-[1220px] scroll-mt-8 px-5 py-24 sm:px-8 sm:py-32">
      <motion.div {...reveal} className="max-w-[640px]">
        <Eyebrow>What&apos;s inside</Eyebrow>
        <SectionTitle>Live pieces you tune, then copy.</SectionTitle>
        <p className="mt-4 text-[16px] leading-relaxed text-zinc-400">
          Every piece runs right in the page. Change its colours and motion until it fits your project, then take
          the code with you.
        </p>
      </motion.div>

      <motion.div {...reveal} className="mt-12 grid gap-4 md:grid-cols-3">
        <PartCard
          count={String(ANIMATIONS.length)}
          title="Animations"
          body="WebGL backgrounds and scenes, each with its own maths: liquid metal, aurora, a black hole, rain on glass."
          tags={CATEGORIES}
          href="/components/"
          cta="Browse animations"
        />
        <PartCard
          count={String(KIT_DEMOS.length)}
          title="Interactive components"
          body="Cards that do something when you touch them: photos that develop, shutters that open, magnets you drag."
          tags={kitKinds}
          href={`/components/#${KIT_SECTIONS[0].id}`}
          cta="Try the components"
        />
        <PartCard
          count={String(LAB_TEMPLATES.length)}
          title="Lab templates"
          body={`Build your own animated scene from a template and ${SHAPE_LIBRARY.length} shapes, mix its colours, and copy it as an animated SVG.`}
          tags={["Templates", "Shapes", "Colour mixer", "Animated SVG"]}
          href="/lab/"
          cta="Open the Lab"
        />
      </motion.div>

      <motion.ul {...reveal} className="mt-4 grid gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 sm:grid-cols-2 lg:grid-cols-3">
        {EXTRAS.map(({ icon: Icon, title, body }) => (
          <li key={title} className="flex gap-3.5 bg-[#120F16] p-5">
            <Icon className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
            <div>
              <p className="text-[14px] font-medium text-white">{title}</p>
              <p className="mt-1 text-[13px] leading-relaxed text-zinc-500">{body}</p>
            </div>
          </li>
        ))}
      </motion.ul>
    </section>
  );
}

/** A code block with a copy button. */
function Code({ code, label }: { code: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const onCopy = async () => {
    if (await copyText(code)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    }
  };
  return (
    <div className="mt-4 overflow-hidden rounded-xl border border-white/10 bg-black/40">
      <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-2">
        <span className="font-mono text-[12px] text-zinc-500">{label}</span>
        <button
          type="button"
          onClick={onCopy}
          aria-label={`Copy ${label}`}
          className="flex h-7 items-center gap-1.5 rounded-md px-2 text-[12px] text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-white active:scale-[0.97]"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto px-4 py-3.5 font-mono text-[13px] leading-relaxed text-zinc-200">
        <code>{code}</code>
      </pre>
    </div>
  );
}

const FRAMEWORKS = {
  next: {
    label: "Next.js",
    create: "npx create-next-app@latest my-site",
    file: "app/page.tsx",
    usage: `import { LiquidChrome } from "@/components/LiquidChrome";

export default function Home() {
  return (
    <section style={{ position: "relative", height: "100vh" }}>
      <LiquidChrome />
    </section>
  );
}`,
  },
  vite: {
    label: "Vite",
    create: "npm create vite@latest my-site -- --template react-ts",
    file: "src/App.tsx",
    usage: `import { LiquidChrome } from "./components/LiquidChrome";

export default function App() {
  return (
    <section style={{ position: "relative", height: "100vh" }}>
      <LiquidChrome />
    </section>
  );
}`,
  },
} as const;

type FrameworkId = keyof typeof FRAMEWORKS;

function Step({ n, title, last = false, children }: { n: number; title: string; last?: boolean; children: ReactNode }) {
  return (
    <li className="relative grid grid-cols-[32px_1fr] gap-x-5 pb-12 last:pb-0 sm:grid-cols-[40px_1fr]">
      {/* The line joining each step to the next. */}
      {!last && <span aria-hidden className="absolute bottom-0 left-[15px] top-10 w-px bg-white/10 sm:left-[19px] sm:top-12" />}
      <span className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] font-mono text-[13px] text-white sm:h-10 sm:w-10">
        {n}
      </span>
      <div className="min-w-0 pt-1 sm:pt-2">
        <h3 className="text-[18px] font-semibold tracking-tight text-white">{title}</h3>
        <div className="mt-2 text-[14px] leading-relaxed text-zinc-400">{children}</div>
      </div>
    </li>
  );
}

export function InstallGuide() {
  const [fw, setFw] = useState<FrameworkId>("next");
  const f = FRAMEWORKS[fw];

  return (
    <section id="install" className="mx-auto w-full max-w-[1220px] scroll-mt-8 px-5 pb-32 pt-8 sm:px-8">
      <div className="grid gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20">
        <motion.div {...reveal} className="lg:sticky lg:top-12 lg:self-start">
          <Eyebrow>Installation</Eyebrow>
          <SectionTitle>Nothing to install. Paste one file.</SectionTitle>
          <p className="mt-4 text-[16px] leading-relaxed text-zinc-400">
            Each piece is a single React component with everything it needs inside. No package, no Tailwind, no
            config: if your project runs React 18 or newer, it works.
          </p>

          <div className="mt-8">
            <p className="text-[13px] text-zinc-500">Show steps for</p>
            <div role="radiogroup" aria-label="Framework" className="mt-2 inline-flex rounded-full border border-white/10 bg-white/[0.03] p-1">
              {(Object.keys(FRAMEWORKS) as FrameworkId[]).map((id) => {
                const active = id === fw;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setFw(id)}
                    className={`relative h-8 rounded-full px-4 text-[13px] font-medium transition-colors active:scale-[0.97] ${
                      active ? "text-black" : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="framework-pill"
                        className="absolute inset-0 rounded-full bg-white"
                        transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      />
                    )}
                    <span className="relative">{FRAMEWORKS[id].label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </motion.div>

        <motion.ol {...reveal}>
          <Step n={1} title="Start a React project">
            Already have one? Skip ahead. Otherwise create one with TypeScript:
            <Code label="Terminal" code={f.create} />
          </Step>

          <Step n={2} title="Pick a piece and make it yours">
            Open any animation or component from the{" "}
            <Link href="/components/" className="text-white underline decoration-white/30 underline-offset-4 hover:decoration-white">
              Components
            </Link>{" "}
            page. Change its colours and motion, then press <strong className="font-medium text-zinc-200">Copy component</strong>.
          </Step>

          <Step n={3} title="Paste it into one file">
            Create <code className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[12.5px] text-zinc-200">components/LiquidChrome.tsx</code>{" "}
            (named after your piece) and paste. Keep the <code className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[12.5px] text-zinc-200">&quot;use client&quot;</code>{" "}
            line at the top{fw === "next" ? ": the App Router needs it" : "; Vite simply ignores it"}.
          </Step>

          <Step n={4} last title="Render it inside a box with a height">
            It fills its parent, so give the parent a size. For a full-screen hero in{" "}
            <code className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[12.5px] text-zinc-200">{f.file}</code>:
            <Code label={f.file} code={f.usage} />
            <p className="mt-4">
              Every prop is optional and starts at the values you tuned. Interactive components look best at about
              600 × 460 px.
            </p>
          </Step>
        </motion.ol>
      </div>

      <motion.div
        {...reveal}
        className="mt-20 flex flex-col items-start justify-between gap-5 rounded-2xl border border-white/10 bg-white/[0.03] p-6 sm:flex-row sm:items-center sm:p-8"
      >
        <div className="flex items-start gap-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]">
            <Sparkles className="h-4 w-4 text-zinc-300" />
          </span>
          <div>
            <p className="text-[16px] font-semibold text-white">Using an AI coding assistant?</p>
            <p className="mt-1 text-[14px] text-zinc-400">
              Press <strong className="font-medium text-zinc-200">Copy for AI</strong> instead and paste the prompt. It
              holds these steps, the props and the code.
            </p>
          </div>
        </div>
        <Link
          href="/components/"
          className="group inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-white px-5 text-[14px] font-medium text-black transition-transform hover:-translate-y-px active:scale-[0.98]"
        >
          <Layers className="h-4 w-4" />
          Pick a piece
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </motion.div>
    </section>
  );
}
