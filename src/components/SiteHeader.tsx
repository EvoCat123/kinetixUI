"use client";

import Link from "next/link";
import { ArrowRight, GitBranch, SlidersHorizontal, Sparkles } from "lucide-react";
import { textOn } from "@/lib/color";
import { NAV_ITEMS, type NavId } from "@/lib/nav";

const GITHUB_URL = "https://github.com/EvoCat123/kinetixUI";

/** Grows the tap area of small header items to at least 44px without changing how they look. */
const HIT = "relative after:absolute after:-inset-x-1 after:-inset-y-2 after:content-['']";

/** The homepage's left and right edges, shared by its header, headline and the cards over the waves. */
export const PAGE_EDGES = "mx-auto w-full max-w-[1800px] px-5 sm:px-8 lg:px-12";

interface SiteHeaderProps {
  current: "home" | NavId;
  /** Colour for the logo glow and the main button. */
  accent: string;
  /** Homepage only: scrolls to the tuner. */
  onTune?: () => void;
  /** Spread to the window's edges instead of the centred column, for pages with sidebars. */
  wide?: boolean;
  /** Spread out to PAGE_EDGES, in line with the page under it (the homepage). */
  full?: boolean;
}

export function SiteHeader({ current, accent, onTune, wide = false, full = false }: SiteHeaderProps) {
  const primaryClass =
    "flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold shadow-[inset_0_0_0_1px_rgba(255,255,255,0.14)] transition-all hover:brightness-110 active:scale-[0.97] sm:px-3.5";
  // The accent can be any colour someone picks, black included: keep the label readable on it.
  const primaryStyle = { backgroundColor: accent, color: textOn(accent) };

  return (
    <header
      className={`relative z-20 mx-auto flex flex-wrap items-center gap-x-5 gap-y-4 px-5 py-5 sm:px-8 min-[1440px]:flex-nowrap ${
        full ? PAGE_EDGES : wide ? "max-w-none lg:px-5" : "max-w-[1220px]"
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

        <span className="hidden text-[13px] text-zinc-600 min-[1440px]:inline" aria-hidden>
          /
        </span>
      </div>

      {/*
        Under 1440px: its own row under the logo, scrolling sideways when it doesn't fit, edge to edge of the header.
        Wider: inline after the slash.
      */}
      <nav
        aria-label="Sections"
        className={`order-last -mx-5 -my-2 w-[calc(100%+2.5rem)] overflow-x-auto px-5 py-2 [scrollbar-width:none] sm:-mx-8 sm:w-[calc(100%+4rem)] sm:px-8 min-[1440px]:order-none min-[1440px]:m-0 min-[1440px]:mr-auto min-[1440px]:w-auto min-[1440px]:overflow-visible min-[1440px]:p-0 ${
          full ? "lg:-mx-12 lg:w-[calc(100%+6rem)] lg:px-12" : wide ? "lg:-mx-5 lg:w-[calc(100%+2.5rem)] lg:px-5" : ""
        }`}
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
        </ul>
      </nav>

      <div className="ml-auto flex shrink-0 items-center gap-2">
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

        {current === "home" ? (
          <button
            type="button"
            onClick={onTune}
            aria-label="Tune colors"
            className={primaryClass}
            style={primaryStyle}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span className="hidden min-[400px]:inline">Tune Colors</span>
          </button>
        ) : (
          <Link href="/" className={primaryClass} style={primaryStyle}>
            <span className="hidden min-[400px]:inline">Open studio</span>
            <span className="min-[400px]:hidden">Studio</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
    </header>
  );
}
