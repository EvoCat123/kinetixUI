"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Image as ImageIcon, Wand2 } from "lucide-react";

const TABS = [
  { id: "animation", label: "Animation", href: "/lab/", icon: Wand2 },
  { id: "background", label: "Background", href: "/lab/background/", icon: ImageIcon },
] as const;

export type LabMode = (typeof TABS)[number]["id"];

/** The Lab's two studios: animated scenes, and backgrounds. */
export function LabModeTabs({ current }: { current: LabMode }) {
  return (
    <nav aria-label="Lab studios" className="flex w-fit rounded-xl border border-white/[0.06] bg-[#18141d]/80 p-1 backdrop-blur">
      {TABS.map((t) => {
        const on = t.id === current;
        const Icon = t.icon;
        return (
          <Link
            key={t.id}
            href={t.href}
            aria-current={on ? "page" : undefined}
            className={`relative flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-[12.5px] font-medium transition-colors ${
              on ? "text-white" : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            {on && (
              <motion.span
                layoutId="lab-mode-tab"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
                className="absolute inset-0 rounded-lg bg-[#2e2d34]"
              />
            )}
            <span className="relative flex items-center gap-1.5">
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
