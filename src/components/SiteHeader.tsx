"use client";

import Link from "next/link";
import { GitBranch, Snowflake, Sparkles } from "lucide-react";
import { useSnowOn } from "@/components/WinterLayer";
import { textOn } from "@/lib/color";
import { NAV_ITEMS, type NavId } from "@/lib/nav";
import { writeSnowOn } from "@/lib/winter";

const GITHUB_URL = "https://github.com/EvoCat123/kinetixUI";

/** Links to the sections under the homepage hero, shown in the header on the homepage only. */
const HOME_SECTIONS = [
  { label: "What's inside", href: "#whats-inside" },
  { label: "Install", href: "#install" },
];

/** Grows the tap area of small header items to at least 44px without changing how they look. */
const HIT = "relative after:absolute after:-inset-x-1 after:-inset-y-2 after:content-['']";

/** The homepage's left and right edges, shared by its header, headline and the cards over the waves. */
export const PAGE_EDGES = "mx-auto w-full max-w-[1800px] px-5 sm:px-8 lg:px-12";

interface SiteHeaderProps {
  current: "home" | NavId;
  /** Colour for the logo glow and the main button. */
  accent: string;
  /** Spread to the window's edges instead of the centred column, for pages with sidebars. */
  wide?: boolean;
  /** Spread out to PAGE_EDGES, in line with the page under it (the homepage). */
  full?: boolean;
  /** A frosted glass bar floating over the animation under it (the homepage hero). */
  glass?: boolean;
}

/** Switches the homepage's falling snow and snow piles on and off. */
function SnowToggle() {
  const on = useSnowOn();
  return (
    <button
      type="button"
      onClick={() => writeSnowOn(!on)}
      aria-pressed={on}
      aria-label={on ? "Turn the snow off" : "Turn the snow on"}
      title={on ? "Turn the snow off" : "Turn the snow on"}
      className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors active:scale-[0.97] ${
        on
          ? "border-white/20 bg-white/[0.09] text-white hover:bg-white/[0.14]"
          : "border-white/10 bg-white/[0.03] text-zinc-500 hover:text-zinc-200"
      }`}
    >
      <Snowflake className="h-4 w-4" />
    </button>
  );
}

export function SiteHeader({ current, accent, wide = false, full = false, glass = false }: SiteHeaderProps) {
  const primaryClass =
    "flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold shadow-[inset_0_0_0_1px_rgba(255,255,255,0.14)] transition-all hover:brightness-110 active:scale-[0.97] sm:px-3.5";
  // The accent can be any colour someone picks, black included: keep the label readable on it.
  const primaryStyle = { backgroundColor: accent, color: textOn(accent) };

  return (
    <header
      className={`relative z-20 mx-auto flex flex-wrap items-center gap-x-5 gap-y-4 md:flex-nowrap ${
        glass
          ? "w-full max-w-[1440px] rounded-2xl border border-white/10 bg-[#140A10]/40 px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-xl sm:px-5"
          : `px-5 py-5 sm:px-8 ${full ? PAGE_EDGES : wide ? "max-w-none lg:px-5" : "max-w-[1220px]"}`
      }`}
    >
      <div className="flex min-w-0 shrink-0 items-center gap-5">
        <Link href="/" className={`flex items-center gap-2.5 ${HIT}`} aria-label="kinetixUI home">
          <span
            className="flex h-6 w-6 items-center justify-center rounded-md border border-white/15 bg-white/[0.06] transition-colors duration-500"
            style={{ boxShadow: `0 0 18px ${accent}44` }}
          >
            <Sparkles className="h-3.5 w-3.5" style={{ color: accent }} />
          </span>
          <span className="text-[15px] font-semibold tracking-tight text-white">kinetixUI</span>
        </Link>

        <span className="hidden text-[13px] text-zinc-600 md:inline" aria-hidden>
          /
        </span>
      </div>

      {/* Phones: its own row under the logo. Wider: inline after the slash. */}
      <nav
        aria-label="Sections"
        className="order-last -mx-5 -my-2 w-[calc(100%+2.5rem)] overflow-x-auto px-5 py-2 [scrollbar-width:none] sm:-mx-8 sm:w-[calc(100%+4rem)] sm:px-8 md:order-none md:m-0 md:mr-auto md:w-auto md:overflow-visible md:p-0"
      >
        <ul className="flex items-center gap-5 whitespace-nowrap">
          {NAV_ITEMS.map((item) => {
            const active = current === item.id;
            return (
              <li key={item.id}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`text-[13px] transition-colors active:opacity-70 ${HIT} ${
                    active ? "text-white" : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
          {/* The homepage's own sections, further down the same page. */}
          {current === "home" &&
            HOME_SECTIONS.map((s) => (
              <li key={s.href}>
                <a
                  href={s.href}
                  className={`text-[13px] text-zinc-400 transition-colors hover:text-white active:opacity-70 ${HIT}`}
                >
                  {s.label}
                </a>
              </li>
            ))}
        </ul>
      </nav>

      <div className="ml-auto flex shrink-0 items-center gap-2">
        {current === "home" && <SnowToggle />}
        <a
          href={GITHUB_URL}
          target="_blank"
          rel="noreferrer"
          aria-label="kinetixUI on GitHub"
          className="flex h-9 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 font-mono text-xs text-zinc-300 transition-colors hover:border-white/20 hover:text-white active:scale-[0.97] sm:px-3.5"
        >
          <GitBranch className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">GitHub</span>
        </a>

        {current !== "home" && (
          <Link href="/" className={primaryClass} style={primaryStyle}>
            Home
          </Link>
        )}
      </div>
    </header>
  );
}
