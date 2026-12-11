"use client";

import type { RefObject } from "react";
import { Search, X } from "lucide-react";

interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  /** Enter: open the first match. */
  onSubmit?: () => void;
  inputRef: RefObject<HTMLInputElement | null>;
  placeholder: string;
  /** Height and text size of the box. */
  size?: "sm" | "md";
}

/**
 * The box for searching the animations. Escape clears it (a second Escape leaves it), the cross clears it too, and
 * while it's empty a "/" hint shows the key that jumps to it.
 */
export function SearchField({ value, onChange, onSubmit, inputRef, placeholder, size = "sm" }: SearchFieldProps) {
  return (
    <label className="relative block">
      <span className="sr-only">Search animations</span>
      <Search
        className={`pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500 ${size === "md" ? "left-3.5" : "left-3"}`}
      />
      <input
        ref={inputRef}
        type="text"
        inputMode="search"
        enterKeyHint="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            if (value) onChange("");
            else e.currentTarget.blur();
          } else if (e.key === "Enter") {
            onSubmit?.();
          }
        }}
        placeholder={placeholder}
        spellCheck={false}
        autoComplete="off"
        className={`w-full rounded-xl border border-[#a78bfa]/[0.1] bg-black/25 text-white outline-none transition-colors placeholder:text-zinc-500 hover:border-[#a78bfa]/[0.2] focus:border-[#a78bfa]/[0.38] focus:bg-black/40 ${
          size === "md" ? "h-11 pl-10 pr-10 text-[14px]" : "h-10 pl-9 pr-9 text-[13px]"
        }`}
      />
      {value ? (
        <button
          type="button"
          onClick={() => {
            onChange("");
            inputRef.current?.focus();
          }}
          aria-label="Clear search"
          className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-white active:scale-95"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : (
        <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden h-5 min-w-5 -translate-y-1/2 items-center justify-center rounded-[5px] border border-white/10 px-1 font-mono text-[10.5px] text-zinc-500 [@media(hover:hover)]:flex">
          /
        </kbd>
      )}
    </label>
  );
}
