"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Check, Copy, Terminal } from "lucide-react";
import { copyText } from "@/lib/copyText";
import { Accent, EASE, Eyebrow, INLINE_CODE, SectionTitle, reveal } from "@/components/sectionKit";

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
    <div className={`mt-4 overflow-hidden rounded-xl border border-[color:var(--a-30)] bg-black/40 ${EASE}`}>
      <div className={`flex items-center justify-between border-b border-[color:var(--a-10)] bg-[color:var(--a-05)] px-4 py-2 ${EASE}`}>
        <span className="font-mono text-[12px] text-zinc-400">{label}</span>
        <button
          type="button"
          onClick={onCopy}
          aria-label={`Copy ${label}`}
          className={`flex h-7 items-center gap-1.5 rounded-md px-2 text-[12px] text-zinc-300 hover:bg-[color:var(--a-18)] hover:text-white active:scale-[0.97] ${EASE}`}
        >
          {copied ? <Check className="h-3.5 w-3.5 text-[color:var(--a)]" /> : <Copy className="h-3.5 w-3.5" />}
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
    create: `npx create-next-app@latest my-site --yes
cd my-site`,
    file: "app/page.tsx",
    folder: "components/",
    importPath: "@/components/LiquidChrome",
    url: "http://localhost:3000",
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
    create: `npm create vite@latest my-site -- --template react-ts
cd my-site
npm install`,
    file: "src/App.tsx",
    folder: "src/components/",
    importPath: "./components/LiquidChrome",
    url: "http://localhost:5173",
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
      {!last && (
        <span
          aria-hidden
          className={`absolute bottom-0 left-[15px] top-10 w-px bg-[color:var(--a-30)] sm:left-[19px] sm:top-12 ${EASE}`}
        />
      )}
      <span
        className={`flex h-8 w-8 items-center justify-center rounded-full border border-[color:var(--a-50)] bg-[color:var(--a-10)] font-mono text-[13px] text-[color:var(--a)] sm:h-10 sm:w-10 ${EASE}`}
      >
        {n}
      </span>
      <div className="min-w-0 pt-1 sm:pt-2">
        <h3 className="text-[18px] font-medium tracking-tight text-white">{title}</h3>
        <div className="mt-2 text-[14px] leading-relaxed text-zinc-400">{children}</div>
      </div>
    </li>
  );
}

/** The installation guide: five steps from a new React project to a playing piece, for Next.js or Vite. */
export function InstallGuide() {
  const [fw, setFw] = useState<FrameworkId>("next");
  const f = FRAMEWORKS[fw];

  return (
    <section id="install" className="mx-auto w-full max-w-[1220px] px-5 pb-32 pt-12 sm:px-8 sm:pt-20">
      <div className="grid gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20">
        <motion.div {...reveal} className="lg:sticky lg:top-12 lg:self-start">
          <Eyebrow>Installation guide</Eyebrow>
          <SectionTitle>
            Nothing to install. <Accent>Paste one file.</Accent>
          </SectionTitle>
          <p className="mt-4 text-[16px] leading-relaxed text-zinc-400">
            Each piece is a single React component with everything it needs inside. No package, no Tailwind, no
            config: if your project runs React 18 or newer, it works.
          </p>

          <div className="mt-8">
            <p className="text-[13px] text-zinc-500">Show steps for</p>
            <div
              role="radiogroup"
              aria-label="Framework"
              className={`mt-2 inline-flex rounded-full border border-[color:var(--a-18)] bg-[color:var(--a-05)] p-1 ${EASE}`}
            >
              {(Object.keys(FRAMEWORKS) as FrameworkId[]).map((id) => {
                const active = id === fw;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setFw(id)}
                    className={`relative h-8 rounded-full px-4 text-[13px] font-medium active:scale-[0.97] ${EASE} ${
                      active ? "text-[color:var(--a-on)]" : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="framework-pill"
                        className={`absolute inset-0 rounded-full bg-[color:var(--a)] ${EASE}`}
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
          <Step n={1} title="Create a React project">
            Already have one? Skip ahead. Otherwise run this in a terminal to make one with TypeScript and move into
            it:
            <Code label="Terminal" code={f.create} />
          </Step>

          <Step n={2} title="Pick a piece and make it yours">
            Open any animation or component from the{" "}
            <Link
              href="/components/"
              className={`text-[color:var(--a)] underline decoration-[color:var(--a-50)] underline-offset-4 hover:decoration-[color:var(--a)] ${EASE}`}
            >
              Components
            </Link>{" "}
            page. Change its colours and motion, then press <strong className="font-medium text-zinc-200">Copy component</strong>.
          </Step>

          <Step n={3} title="Paste it into one file">
            Make a <code className={INLINE_CODE}>{f.folder}</code> folder and create{" "}
            <code className={INLINE_CODE}>LiquidChrome.tsx</code> in it (named after your piece), then paste. Keep the{" "}
            <code className={INLINE_CODE}>&quot;use client&quot;</code> line at the top
            {fw === "next" ? ": the App Router needs it." : "; Vite simply ignores it."}
          </Step>

          <Step n={4} title="Render it inside a box with a height">
            It fills its parent, so give the parent a size. For a full-screen hero, replace everything in{" "}
            <code className={INLINE_CODE}>{f.file}</code> with:
            <Code label={f.file} code={f.usage} />
            <p className="mt-4">
              Every prop is optional and starts at the values you tuned. Interactive components look best at about
              600 × 460 px.
            </p>
          </Step>

          <Step n={5} last title="Run the app">
            Start the dev server from the project folder:
            <Code label="Terminal" code="npm run dev" />
            <p className="mt-4">
              Then open <code className={INLINE_CODE}>{f.url}</code> in your browser. The piece is playing, and it
              updates as you save. Press <code className={INLINE_CODE}>Ctrl + C</code> in the terminal to stop it.
            </p>
          </Step>
        </motion.ol>
      </div>

      <motion.div
        {...reveal}
        className={`mt-20 flex flex-col items-start justify-between gap-5 rounded-2xl border border-[color:var(--a-30)] bg-[color:var(--a-05)] p-6 sm:flex-row sm:items-center sm:p-8 ${EASE}`}
      >
        <div>
          <p className="text-[16px] font-medium text-white">Using an AI coding assistant?</p>
          <p className="mt-1 text-[14px] text-zinc-400">
            Press <strong className="font-medium text-zinc-200">Copy for AI</strong> instead and paste the prompt. It
            holds these steps, the props and the code.
          </p>
        </div>
        <Link
          href="/components/"
          className={`group inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-[color:var(--a)] px-5 text-[14px] font-medium text-[color:var(--a-on)] transition-[transform,background-color,color] duration-700 hover:-translate-y-px active:scale-[0.98]`}
        >
          <Terminal className="h-4 w-4" />
          Pick a piece
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </motion.div>
    </section>
  );
}
